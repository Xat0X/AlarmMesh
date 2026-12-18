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
from .climate import eligible as climate_sensor
from .const import (
    CONF_SOURCE_ENTITY_IDS,
    DOMAIN,
    NAME,
)
from .custom_inputs import SUBENTRY, custom_definition
from .hazards import (
    KINDS,
    SOURCES,
    is_configurable_level_contact,
    is_profile_source,
    native_water,
    paired_input,
    paired_members,
    paired_name,
)
from .input_flow import AlarmInputFlow, InputWizard
from .runtime import (
    incompatible_smoke_source,
    is_local_co_alarm,
    is_reviewed_mqtt_source,
    is_water_leak_source,
    source_device_class,
)


def _source_schema(
    hass: HomeAssistant, previous=None, groups=(), *, first=False
) -> vol.Schema:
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
        or (e.entity_id not in legacy and is_profile_source(hass, e, "heat"))
    ]
    if excluded:
        config["exclude_entities"] = excluded

    def source_choices(kind):
        choices = {}
        for entity in registry.entities.values():
            if _matches(hass, entity, kind):
                state = hass.states.get(entity.entity_id)
                value = entity.entity_id
                label = state.name if state else entity.entity_id
                if pair := paired_input(hass, entity, kind):
                    value = pair[0]
                    label = (paired_name(hass, value) or label) + " · Alarm 1 + 2"
                if kind == "heat" and entity.entity_id in legacy:
                    group_names = [
                        g["name"] for g in groups if entity.entity_id in g["members"]
                    ]
                    if group_names:
                        label += " · " + ", ".join(group_names)
                choices[value] = label
        for key in previous.get(SOURCES[kind], ()):
            if key.startswith("pair:") and key not in choices:
                choices[key] = paired_name(hass, key) or (
                    "Onbeschikbare melder"
                    if hass.config.language.startswith("nl")
                    else "Unavailable detector"
                )
        return [{"value": value, "label": choices[value]} for value in sorted(choices)]

    def multiple(choices):
        return selector.SelectSelector(
            selector.SelectSelectorConfig(multiple=True, options=choices)
        )

    choices = {kind: source_choices(kind) for kind in KINDS}
    offer_custom = first and any(
        e.domain in ("sensor", "binary_sensor")
        and e.platform != DOMAIN
        and not e.disabled_by
        and e.entity_category is None
        for e in registry.entities.values()
    )
    fields = {
        (vol.Optional if any(choices.values()) or offer_custom else vol.Required)(
            CONF_SOURCE_ENTITY_IDS
        ): selector.EntitySelector(config)
    }
    for kind, options in choices.items():
        if options or previous.get(SOURCES[kind]):
            fields[vol.Optional(SOURCES[kind])] = multiple(options)
    if any(native_water(hass, e) for e in registry.entities.values()):
        fields[vol.Optional("confirm_water")] = selector.BooleanSelector()
    if any(is_configurable_level_contact(hass, e) for e in registry.entities.values()):
        fields[vol.Optional("confirm_level_contact")] = selector.BooleanSelector()
    if any(is_profile_source(hass, registry.async_get(ref), "heat") for ref in legacy):
        fields[vol.Optional("confirm_heat_move")] = selector.BooleanSelector()
    if first and any(climate_sensor(e) for e in registry.entities.values()):
        fields[vol.Optional("climate_only")] = selector.BooleanSelector()
    if offer_custom:
        fields[vol.Optional("add_input")] = selector.BooleanSelector()
    return vol.Schema(fields)


def _matches(hass, entity, kind):
    if kind == "co":
        return is_local_co_alarm(hass, entity)
    if kind == "water":
        return is_water_leak_source(hass, entity)
    return is_profile_source(hass, entity, kind)


def listed_kinds(hass, entity, options):
    """Return (kind, already selected) for each regular list that offers entity.

    Uses the same checks as the lists themselves: a recognized model alone does
    not offer its battery, test or measurement entities.
    """
    if not entity or entity.disabled_by:
        return []
    legacy = options.get(CONF_SOURCE_ENTITY_IDS, ())
    found = []
    if not _validate_sources(hass, [entity.entity_id], legacy):
        found.append(("smoke", entity.entity_id in legacy))
    for kind in KINDS:
        if _matches(hass, entity, kind):
            pair = paired_input(hass, entity, kind)
            key = pair[0] if pair else entity.id
            found.append((kind, key in options.get(SOURCES[kind], ())))
    return found


def add_water_source(hass, previous, entity):
    """Reuse options validation without dropping unavailable or changed inputs."""
    registry = er.async_get(hass)
    data = {
        CONF_SOURCE_ENTITY_IDS: list(previous.get(CONF_SOURCE_ENTITY_IDS, ())),
        "confirm_water": True,
    }
    for field in SOURCES.values():
        data[field] = []
        for key in previous.get(field, ()):
            if key.startswith("pair:"):
                data[field].append(key)
            elif item := registry.async_get(key):
                data[field].append(item.entity_id)
            else:
                return None
    data[SOURCES["water"]].append(entity.entity_id)
    options, errors = _selection(hass, data, previous)
    if errors:
        return None
    for field in SOURCES.values():
        before = list(previous.get(field, ()))
        after = options.get(field, [])
        if field == SOURCES["water"]:
            if len(after) != len(before) + 1 or after[:-1] != before:
                return None
        elif after != before:
            return None
    return options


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
            or not all(isinstance(s, str) for s in sources)
            or len(set(sources)) != len(sources)
        ):
            return {}, {sources_key: "invalid_sources"}
        keys = []
        for ref in sources:
            if ref.startswith("pair:"):
                if ref not in previous.get(sources_key, ()) and not paired_members(
                    hass, ref, kind
                ):
                    return {}, {sources_key: "invalid_sources"}
                key = ref
            else:
                entity = registry.async_get(ref) if valid_entity_id(ref) else None
                if not _matches(hass, entity, kind):
                    return {}, {sources_key: "invalid_sources"}
                pair = paired_input(hass, entity, kind)
                key = pair[0] if pair else entity.id
            if key not in keys:
                keys.append(key)
        if kind == "heat" and set(sources).intersection(smoke):
            return {}, {sources_key: "heat_overlap"}
        if kind == "level":
            if set(keys).intersection(options.get(SOURCES["water"], ())):
                return {}, {sources_key: "water_level_overlap"}
            if not data.get("confirm_level_contact") and any(
                is_configurable_level_contact(hass, registry.async_get(ref))
                and registry.async_get(ref).id not in previous.get(sources_key, ())
                for ref in sources
            ):
                return {}, {sources_key: "confirm_level_contact"}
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
            options[sources_key] = keys
    revision = previous.get("routing_revision", 0)
    if previous and any(
        set(options.get(k, ())) != set(previous.get(k, ())) for k in SOURCES.values()
    ):
        revision += 1
    if revision:
        options["routing_revision"] = revision
    selected = list(smoke)
    for kind in KINDS:
        selected.extend(data.get(SOURCES[kind], ()))
    raw_ids = set()
    mapped_ids = set()
    for ref in selected:
        if ref.startswith("pair:"):
            for kind in ("water", "co"):
                raw_ids.update(e.id for e in paired_members(hass, ref, kind).values())
        elif entity := registry.async_get(ref):
            if definition := custom_definition(hass, entity):
                mapped_ids.add(definition["source"])
            else:
                raw_ids.add(entity.id)
    if raw_ids & mapped_ids:
        return {}, {"base": "duplicate_input"}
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
            entity_id not in legacy and is_profile_source(hass, registered, "heat")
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
                if (custom_definition(hass, registered) or {}).get("kind") != "smoke":
                    return "own_source"

        device_class = source_device_class(registered, state)
        if (
            device_class != BinarySensorDeviceClass.SMOKE
            and not is_reviewed_mqtt_source(hass, registered)
        ):
            return "wrong_device_class"
    return None


class AlarmMeshConfigFlow(InputWizard, ConfigFlow, domain=DOMAIN):
    """Create one configuration with source selection stored only in options."""

    VERSION = 1

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry):
        return {SUBENTRY: AlarmInputFlow}

    def _existing_rule(self, source, fault=None):
        return False

    def _listed_options(self):
        return getattr(self, "_initial_options", {})

    def _supported_fields(self):
        return {vol.Optional("use_list", default=False): selector.BooleanSelector()}

    async def _return_to_list(self, entity, found):
        """Reopen the detector lists with this detector selected in its own list."""
        values = dict(getattr(self, "_user_values", {}))
        if found:
            field = CONF_SOURCE_ENTITY_IDS if found == "smoke" else SOURCES[found]
            pair = paired_input(self.hass, entity, found) if found != "smoke" else None
            values[field] = list(
                dict.fromkeys(
                    [*values.get(field, ()), pair[0] if pair else entity.entity_id]
                )
            )
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(
                _source_schema(self.hass, first=True), values
            ),
        )

    def _finish_rule(self, data):
        return self.async_create_entry(
            title=NAME,
            data={},
            options=self._initial_options,
            subentries=[
                {
                    "subentry_type": SUBENTRY,
                    "title": self._title,
                    "unique_id": data["source"],
                    "data": data,
                }
            ],
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> AlarmMeshOptionsFlow:
        """Return an options flow; Home Assistant supplies its config entry."""
        return AlarmMeshOptionsFlow()

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Start with alarm inputs or an explicitly chosen climate-only setup."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        errors: dict[str, str] = {}
        if user_input is not None:
            if user_input.get("add_input"):
                self._user_values = {
                    k: v for k, v in user_input.items() if k != "add_input"
                }
                self._initial_options = {CONF_SOURCE_ENTITY_IDS: []}
                if any(
                    user_input.get(k)
                    for k in (CONF_SOURCE_ENTITY_IDS, *SOURCES.values())
                ):
                    self._initial_options, errors = _selection(self.hass, user_input)
                if not errors:
                    return await self.async_step_input_source()
            if (
                user_input.get("climate_only")
                and not any(
                    user_input.get(k)
                    for k in (CONF_SOURCE_ENTITY_IDS, *SOURCES.values())
                )
                and any(
                    climate_sensor(e) for e in er.async_get(self.hass).entities.values()
                )
            ):
                return self.async_create_entry(
                    title=NAME, data={}, options={CONF_SOURCE_ENTITY_IDS: []}
                )
            options, errors = _selection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(
                    title=NAME,
                    data={},
                    options=options,
                )

        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(
                _source_schema(self.hass, first=True), user_input or {}
            ),
            errors=errors,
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
                            key if key.startswith("pair:") else e.entity_id
                            for key in self.config_entry.options.get(SOURCES[kind], ())
                            if key.startswith("pair:")
                            or (
                                (e := er.async_get(self.hass).async_get(key))
                                and _matches(self.hass, e, kind)
                            )
                        ]
                        for kind in KINDS
                    },
                    **(
                        user_input
                        if errors.get("water_sources") == "confirm_water"
                        or errors.get("level_sources") == "confirm_level_contact"
                        else {}
                    ),
                },
            ),
            errors=errors,
        )
