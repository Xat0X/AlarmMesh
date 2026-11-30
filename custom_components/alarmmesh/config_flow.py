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
from .const import (
    CONF_SOURCE_ENTITY_IDS,
    DOMAIN,
    NAME,
)
from .hazards import (
    KINDS,
    SOURCES,
    mqtt_profile,
    native_water,
)
from .runtime import (
    incompatible_smoke_source,
    is_local_co_alarm,
    is_reviewed_mqtt_source,
    is_water_leak_source,
    source_device_class,
)


def _source_schema(hass: HomeAssistant, previous=None, groups=()) -> vol.Schema:
    """Offer reviewed MQTT sources alongside the existing smoke binary sensors."""
    registry = er.async_get(hass)
    previous = previous or {}
    legacy = previous.get(CONF_SOURCE_ENTITY_IDS, [])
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
                if not _validate_sources(hass, [entity_id], legacy)
            )
        )
    else:
        config["filter"] = selector.EntityFilterSelectorConfig(
            domain=Platform.BINARY_SENSOR, device_class=BinarySensorDeviceClass.SMOKE
        )
    excluded = [
        e.entity_id
        for e in registry.entities.values()
        if incompatible_smoke_source(hass, e, hass.states.get(e.entity_id))
        or (e.entity_id not in legacy and mqtt_profile(hass, e, "heat"))
    ]
    if excluded:
        config["exclude_entities"] = excluded

    def source_choices(kind):
        choices = []
        for entity in registry.entities.values():
            if _matches(hass, entity, kind):
                state = hass.states.get(entity.entity_id)
                label = state.name if state else entity.entity_id
                if kind == "heat" and entity.entity_id in legacy:
                    group_names = [
                        g["name"] for g in groups if entity.entity_id in g["members"]
                    ]
                    if group_names:
                        label += " · " + ", ".join(group_names)
                choices.append(
                    {
                        "value": entity.entity_id,
                        "label": label,
                    }
                )
        return sorted(choices, key=lambda row: row["value"])

    def multiple(choices):
        return selector.SelectSelector(
            selector.SelectSelectorConfig(multiple=True, options=choices)
        )

    choices = {kind: source_choices(kind) for kind in KINDS}
    fields = {
        (vol.Optional if any(choices.values()) else vol.Required)(
            CONF_SOURCE_ENTITY_IDS
        ): selector.EntitySelector(config)
    }
    for kind, options in choices.items():
        if options or previous.get(SOURCES[kind]):
            fields[vol.Optional(SOURCES[kind])] = multiple(options)
    if any(native_water(hass, e) for e in registry.entities.values()):
        fields[vol.Optional("confirm_water")] = selector.BooleanSelector()
    if any(mqtt_profile(hass, registry.async_get(ref), "heat") for ref in legacy):
        fields[vol.Optional("confirm_heat_move")] = selector.BooleanSelector()
    return vol.Schema(fields)


def _matches(hass, entity, kind):
    if kind == "co":
        return is_local_co_alarm(hass, entity)
    if kind == "water":
        return is_water_leak_source(hass, entity)
    return bool(mqtt_profile(hass, entity, kind))


def _selection(hass, data, previous=None):
    previous = previous or {}
    legacy = previous.get(CONF_SOURCE_ENTITY_IDS, ())
    smoke = data.get(CONF_SOURCE_ENTITY_IDS, [])
    if smoke != [] or not any(data.get(key) for key in SOURCES.values()):
        if error := _validate_sources(hass, smoke, legacy):
            return {}, {CONF_SOURCE_ENTITY_IDS: error}
    options = {k: v for k, v in previous.items() if k not in SOURCES.values()}
    options[CONF_SOURCE_ENTITY_IDS] = list(smoke)
    registry = er.async_get(hass)
    for kind in KINDS:
        sources_key = SOURCES[kind]
        sources = data.get(sources_key, [])
        if (
            not isinstance(sources, list)
            or any(
                not isinstance(s, str)
                or not valid_entity_id(s)
                or not _matches(hass, registry.async_get(s), kind)
                for s in sources
            )
            or len(set(sources)) != len(sources)
        ):
            return {}, {sources_key: "invalid_sources"}
        if kind == "heat" and set(sources).intersection(smoke):
            return {}, {sources_key: "heat_overlap"}
        if (
            kind == "heat"
            and set(sources).intersection(legacy)
            and not data.get("confirm_heat_move")
        ):
            return {}, {sources_key: "heat_move"}
        if (
            kind == "water"
            and not data.get("confirm_water")
            and any(
                native_water(hass, registry.async_get(ref))
                and registry.async_get(ref).id not in previous.get(sources_key, ())
                for ref in sources
            )
        ):
            return {}, {sources_key: "confirm_water"}
        if sources:
            options[sources_key] = [registry.async_get(s).id for s in sources]
    revision = previous.get("routing_revision", 0)
    if previous and any(
        set(options.get(k, ())) != set(previous.get(k, ())) for k in SOURCES.values()
    ):
        revision += 1
    if revision:
        options["routing_revision"] = revision
    return options, {}


def _validate_sources(hass: HomeAssistant, sources: Any, legacy=()) -> str | None:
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
        if (
            entity_id not in legacy and mqtt_profile(hass, registered, "heat")
        ) or incompatible_smoke_source(hass, registered, hass.states.get(entity_id)):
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
            options, errors = _selection(
                self.hass, user_input, self.config_entry.options
            )
            if not errors:
                return self.async_create_entry(title="", data=options)

        runtime = getattr(self.config_entry, "runtime_data", None)
        panel = getattr(runtime, "panel", None)
        groups = panel.groups.groups if panel else ()
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                _source_schema(self.hass, self.config_entry.options, groups),
                {
                    CONF_SOURCE_ENTITY_IDS: self.config_entry.options.get(
                        CONF_SOURCE_ENTITY_IDS, []
                    ),
                    **{
                        SOURCES[kind]: [
                            e.entity_id
                            for key in self.config_entry.options.get(SOURCES[kind], ())
                            if (e := er.async_get(self.hass).async_get(key))
                            and _matches(self.hass, e, kind)
                        ]
                        for kind in KINDS
                    },
                },
            ),
            errors=errors,
        )
