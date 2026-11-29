"""Select existing smoke detector entities without monitoring their reports."""

from typing import Any

import voluptuous as vol

from homeassistant.components.binary_sensor import BinarySensorDeviceClass
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback, split_entity_id, valid_entity_id
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import selector

from . import matter, zwave
from .automation import MAX_RECIPIENTS, recipients
from .const import CONF_CO_PHONES, CONF_CO_SOURCES, CONF_SOURCE_ENTITY_IDS, DOMAIN, NAME
from .runtime import (
    incompatible_gas_source,
    is_local_co_alarm,
    is_reviewed_mqtt_source,
    source_device_class,
)


def _source_schema(hass: HomeAssistant) -> vol.Schema:
    """Offer reviewed MQTT sources alongside the existing smoke binary sensors."""
    registry = er.async_get(hass)
    reviewed_ids = [
        e.entity_id
        for e in registry.entities.values()
        if is_reviewed_mqtt_source(hass, e)
    ]
    config = selector.EntitySelectorConfig(multiple=True)
    if reviewed_ids:
        binary_ids = set(hass.states.async_entity_ids(Platform.BINARY_SENSOR))
        binary_ids.update(
            e.entity_id
            for e in registry.entities.values()
            if e.domain == Platform.BINARY_SENSOR and not e.disabled_by
        )
        config["include_entities"] = sorted(
            set(reviewed_ids).union(
                entity_id
                for entity_id in binary_ids
                if not _validate_sources(hass, [entity_id])
            )
        )
    else:
        config["filter"] = selector.EntityFilterSelectorConfig(
            domain=Platform.BINARY_SENSOR, device_class=BinarySensorDeviceClass.SMOKE
        )
    excluded = [
        e.entity_id
        for e in registry.entities.values()
        if incompatible_gas_source(hass, e, hass.states.get(e.entity_id))
    ]
    if excluded:
        config["exclude_entities"] = excluded
    co_ids = sorted(
        e.entity_id for e in registry.entities.values() if is_local_co_alarm(hass, e)
    )
    co_choices = []
    for entity_id in co_ids:
        state = hass.states.get(entity_id)
        name = state.name if state else entity_id
        co_choices.append({"value": entity_id, "label": name})
    return vol.Schema(
        {
            (vol.Optional if co_ids else vol.Required)(
                CONF_SOURCE_ENTITY_IDS
            ): selector.EntitySelector(config),
            vol.Optional(CONF_CO_SOURCES): selector.SelectSelector(
                selector.SelectSelectorConfig(multiple=True, options=co_choices)
            ),
            vol.Optional(CONF_CO_PHONES): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    multiple=True,
                    options=[
                        {"value": row["service"], "label": row["name"]}
                        for row in recipients(hass)
                    ],
                )
            ),
        }
    )


def _selection(hass, data):
    smoke = data.get(CONF_SOURCE_ENTITY_IDS, [])
    co = data.get(CONF_CO_SOURCES, [])
    phones = data.get(CONF_CO_PHONES, [])
    if smoke != [] or not co:
        if error := _validate_sources(hass, smoke):
            return {}, {CONF_SOURCE_ENTITY_IDS: error}
    registry = er.async_get(hass)
    if (
        not isinstance(co, list)
        or any(
            not isinstance(s, str)
            or not valid_entity_id(s)
            or not is_local_co_alarm(hass, registry.async_get(s))
            for s in co
        )
        or len(set(co)) != len(co)
    ):
        return {}, {CONF_CO_SOURCES: "invalid_sources"}
    available = {r["service"] for r in recipients(hass)}
    if (
        not isinstance(phones, list)
        or len(phones) > MAX_RECIPIENTS
        or any(not isinstance(p, str) or p not in available for p in phones)
        or len(set(phones)) != len(phones)
        or (phones and not co)
    ):
        return {}, {CONF_CO_PHONES: "invalid_co_phones"}
    options = {CONF_SOURCE_ENTITY_IDS: list(smoke)}
    if co:
        options[CONF_CO_SOURCES] = [registry.async_get(s).id for s in co]
    if phones:
        options[CONF_CO_PHONES] = list(phones)
    return options, {}


def _validate_sources(hass: HomeAssistant, sources: Any) -> str | None:
    """Validate selection shape, identity and ownership, never state values.

    A registry user override takes precedence over current state attributes,
    with original registry device class as fallback. A registry entry alone is
    enough to identify a temporarily absent entity. No source is queried.
    """
    if not isinstance(sources, list) or any(
        not isinstance(entity_id, str) or not valid_entity_id(entity_id)
        for entity_id in sources
    ):
        return "invalid_sources"
    if not sources:
        return "no_sources"
    if len(set(sources)) != len(sources):
        return "duplicate_sources"

    registry = er.async_get(hass)
    for entity_id in sources:
        registered = registry.async_get(entity_id)
        if incompatible_gas_source(hass, registered, hass.states.get(entity_id)):
            return "wrong_device_class"
        if split_entity_id(entity_id)[0] != Platform.BINARY_SENSOR:
            if is_reviewed_mqtt_source(hass, registered):
                continue
            return "wrong_domain"
        if (
            registered
            and registered.platform == "matter"
            and (
                matter.is_contract(registered, "co")
                or matter.is_contract(registered, "interconnect_co")
            )
        ):
            return "wrong_device_class"
        if zwave.invalid_source(hass, entity_id):
            return "wrong_device_class"
        state = hass.states.get(entity_id)
        if registered is None and state is None:
            return "unknown_entity"
        if registered is not None:
            owner = (
                hass.config_entries.async_get_entry(registered.config_entry_id)
                if registered.config_entry_id
                else None
            )
            if registered.platform == DOMAIN or (owner and owner.domain == DOMAIN):
                return "own_source"

        device_class = source_device_class(registered, state)
        if (
            device_class != BinarySensorDeviceClass.SMOKE
            and not is_reviewed_mqtt_source(hass, registered)
        ):
            return "wrong_device_class"
    return None


class AlarmMeshConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create one configuration with source selection stored only in options."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> AlarmMeshOptionsFlow:
        """Return an options flow; Home Assistant supplies its config entry."""
        return AlarmMeshOptionsFlow()

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Require at least one valid smoke detector before creating the entry."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        errors: dict[str, str] = {}
        if user_input is not None:
            options, errors = _selection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(
                    title=NAME,
                    data={},
                    options=options,
                )

        return self.async_show_form(
            step_id="user", data_schema=_source_schema(self.hass), errors=errors
        )


class AlarmMeshOptionsFlow(OptionsFlowWithReload):
    """Save validated sources and let Home Assistant reload changed options."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Show existing sources, including an empty foundation configuration."""
        errors: dict[str, str] = {}
        if user_input is not None:
            options, errors = _selection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title="", data=options)

        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                _source_schema(self.hass),
                {
                    CONF_SOURCE_ENTITY_IDS: self.config_entry.options.get(
                        CONF_SOURCE_ENTITY_IDS, []
                    ),
                    CONF_CO_SOURCES: [
                        e.entity_id
                        for key in self.config_entry.options.get(CONF_CO_SOURCES, ())
                        if (e := er.async_get(self.hass).async_get(key))
                        and is_local_co_alarm(self.hass, e)
                    ],
                    CONF_CO_PHONES: self.config_entry.options.get(CONF_CO_PHONES, []),
                },
            ),
            errors=errors,
        )
