"""Guide the user through defining an alarm and its explicit recovery reading."""

import voluptuous as vol

from homeassistant.config_entries import ConfigSubentryFlow
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import selector

from .climate import eligible as climate_sensor
from .custom_inputs import (
    CLASSES,
    INVALID,
    NON_ALARM_CLASSES,
    NON_ALARM_REPORTS,
    SUBENTRY,
    allowed_input,
    bacchus_fault_input,
    level_number,
)
from .hazards import paired_input
from .runtime import can_map_reading


def _incompatible_source(entity, kind):
    """Explain a rejected reading without changing which sources are accepted."""
    original = entity.original_device_class
    if original in ("motion", "occupancy", "presence", "moving"):
        return "input_motion"
    if original in ("door", "window", "garage_door", "lock"):
        return "input_contact"
    if original in ("battery", "battery_charging"):
        return "input_battery"
    if entity.entity_category is not None or original in ("problem", "tamper"):
        return "input_diagnostic"
    if entity.domain == "sensor" and original == "carbon_monoxide":
        return "input_co_reading"
    if original in NON_ALARM_CLASSES:
        return "not_alarm_input"
    if entity.domain == "sensor" and entity.unit_of_measurement:
        if allowed_input(entity, "level", "threshold"):
            return "input_level_only"
        return "input_measurement"
    if kind == "water" and entity.domain == "binary_sensor":
        if original != "moisture":
            return "input_water_class"
        if entity.platform == "xiaomi_aqara":
            return "input_initial_dry"
        return "input_water_channel"
    if entity.domain == "binary_sensor" and original == "moisture":
        return "input_moisture"
    if entity.domain == "binary_sensor" and original in CLASSES.values():
        if original != CLASSES[kind]:
            return f"input_kind_{original}"
    return "input_type"


def _listed(hass, entity, options):
    # The regular lists live in the config flow, which imports this module.
    from .config_flow import listed_kinds

    return listed_kinds(hass, entity, options)


class InputWizard:
    """Shared by the first detector setup and later config subentries."""

    def _guidance(self, entity, kind):
        """Send a detector the regular list already offers there, never by model."""
        if not entity:
            return None
        options = self._listed_options()
        listed = sorted(
            _listed(self.hass, entity, options), key=lambda item: item[0] != kind
        )
        if listed:
            found, followed = listed[0]
            return f"{'followed' if followed else 'supported'}_{found}", found
        return None

    def _device_listed(self, entity):
        """The device's own alarm input is listed; this entity is another reading."""
        if not entity or not entity.device_id:
            return False
        registry = er.async_get(self.hass)
        options = self._listed_options()
        return any(
            sibling.id != entity.id and _listed(self.hass, sibling, options)
            for sibling in er.async_entries_for_device(registry, entity.device_id)
        )

    async def _offer_water(self, entity):
        return await self._return_to_list(entity, "water")

    def _supported_fields(self):
        return {}

    async def _return_to_list(self, entity, found):
        return None

    async def async_step_input_supported(self, user_input=None):
        return await self.async_step_input_source(user_input)

    async def async_step_input_source(self, user_input=None):
        registry = er.async_get(self.hass)
        errors = {}
        step_id = "input_source"
        if user_input is not None:
            entity = registry.async_get(user_input["entity"])
            kind = user_input["kind"]
            mode = "threshold" if allowed_input(entity, kind, "threshold") else "states"
            fault = bacchus_fault_input(self.hass, entity)
            guidance = self._guidance(entity, kind)
            if user_input.get("use_list") and (guidance or self._device_listed(entity)):
                result = await self._return_to_list(
                    entity, guidance[1] if guidance else None
                )
                if result is not None:
                    return result
            if guidance and guidance[0] == "supported_water" and kind == "water":
                return await self._offer_water(entity)
            if guidance:
                step_id, errors["entity"] = "input_supported", guidance[0]
            elif any(paired_input(self.hass, entity, k) for k in ("water", "co")):
                errors["entity"] = "paired_input"
            elif fault is not None and (
                not fault or kind != "level" or mode != "threshold"
            ):
                errors["entity"] = "level_fault_required"
            elif not entity:
                errors["entity"] = "input_unregistered"
            elif entity.disabled_by:
                errors["entity"] = "input_disabled"
            elif climate_sensor(entity):
                errors["entity"] = "input_climate"
            elif not can_map_reading(self.hass, entity, kind, mode):
                if self._device_listed(entity):
                    step_id, errors["entity"] = "input_supported", "device_supported"
                else:
                    errors["entity"] = _incompatible_source(entity, kind)
            elif self._existing_rule(entity.id, fault):
                errors["entity"] = "already_mapped"
            else:
                self._input = {"source": entity.id, "kind": kind, "mode": mode}
                if fault:
                    self._input["fault"] = fault
                state = self.hass.states.get(entity.entity_id)
                self._title = (user_input.get("name") or "").strip() or (
                    state.name if state else entity.original_name or entity.entity_id
                )
                return await self.async_step_input_values()

        # HA clients can rebuild the form on errors and select the first
        # option (smoke) if they ignore suggested values. Supply defaults
        # for the returned form as well. Never default a confirmation.
        def choice(key, field=vol.Required):
            if user_input and key in user_input:
                return field(key, default=user_input[key])
            return field(key)

        schema = {
            choice("kind"): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=list(CLASSES), translation_key="input_kind"
                )
            ),
            choice("entity"): selector.EntitySelector(
                selector.EntitySelectorConfig(
                    filter=selector.EntityFilterSelectorConfig(
                        domain=["sensor", "binary_sensor"]
                    ),
                    exclude_entities=[
                        e.entity_id
                        for e in registry.entities.values()
                        if e.platform == "alarmmesh"
                    ],
                )
            ),
            choice("name", vol.Optional): selector.TextSelector(),
        }
        if step_id == "input_supported":
            schema.update(self._supported_fields())
        data_schema = vol.Schema(schema)
        if user_input is not None:
            # Keep the chosen alarm type and entity after any error.
            data_schema = self.add_suggested_values_to_schema(
                data_schema,
                {k: v for k, v in user_input.items() if k != "use_list"},
            )
        return self.async_show_form(
            step_id=step_id, data_schema=data_schema, errors=errors
        )

    async def async_step_input_values(self, user_input=None):
        rule = self._input
        entity = er.async_get(self.hass).async_get(rule["source"])
        if not can_map_reading(self.hass, entity, rule["kind"], rule["mode"]) or (
            rule.get("fault") != bacchus_fault_input(self.hass, entity)
        ):
            return self.async_abort(reason="input_missing")
        state = self.hass.states.get(entity.entity_id)
        is_level = rule["mode"] == "threshold"
        errors = {}
        if user_input is not None:
            if is_level:
                active = level_number(user_input["active"])
                clear = level_number(user_input["clear"])
                valid = active is not None and clear is not None and active != clear
                unit = entity.unit_of_measurement
                if unit == "%":
                    valid = valid and 0 <= active <= 100 and 0 <= clear <= 100
            else:
                active = user_input["active"].strip()
                clear = user_input["clear"].strip()
                valid = active != clear and all(
                    v.casefold() not in INVALID
                    and v.casefold() not in NON_ALARM_REPORTS
                    and len(v) <= 255
                    for v in (active, clear)
                )
                if entity.domain == "binary_sensor":
                    valid = {active, clear} == {"on", "off"}
                    if entity.original_device_class == CLASSES[rule["kind"]]:
                        valid = valid and active == "on"
                if options := (entity.capabilities or {}).get("options"):
                    valid = valid and active in options and clear in options
            if not valid:
                errors["active"] = "input_values"
            elif is_level and entity.unit_of_measurement != self._display_unit:
                errors["confirm"] = "input_unit_changed"
            elif not user_input.get("confirm"):
                errors["confirm"] = "input_confirm"
            elif self._existing_rule(rule["source"], rule.get("fault")):
                errors["base"] = "already_mapped"
            else:
                data = {**rule, "active": active, "clear": clear}
                if is_level:
                    data["unit"] = unit
                return self._finish_rule(data)

        if is_level:
            self._display_unit = entity.unit_of_measurement
            field = selector.NumberSelector(
                selector.NumberSelectorConfig(
                    mode=selector.NumberSelectorMode.BOX,
                    step="any",
                    unit_of_measurement=entity.unit_of_measurement,
                )
            )
            defaults = {}
        elif entity.domain == "binary_sensor":
            field = selector.SelectSelector(
                selector.SelectSelectorConfig(options=["on", "off"])
            )
            defaults = {"active": "on", "clear": "off"}
        elif options := (entity.capabilities or {}).get("options"):
            field = selector.SelectSelector(
                selector.SelectSelectorConfig(options=list(options))
            )
            defaults = {}
        else:
            field = selector.TextSelector()
            defaults = {}
        schema = {}
        for key in ("active", "clear"):
            suggested = (user_input or {}).get(key, rule.get(key, defaults.get(key)))
            schema[
                vol.Required(
                    key,
                    description={"suggested_value": suggested}
                    if suggested is not None
                    else {},
                )
            ] = field
        schema[vol.Required("confirm", default=False)] = selector.BooleanSelector()
        return self.async_show_form(
            step_id="input_level" if is_level else "input_values",
            data_schema=vol.Schema(schema),
            description_placeholders={
                "entity": entity.entity_id,
                "value": state.state if state else "—",
                "unit": entity.unit_of_measurement or "",
            },
            errors=errors,
        )

    async def async_step_input_level(self, user_input=None):
        return await self.async_step_input_values(user_input)


class AlarmInputFlow(InputWizard, ConfigSubentryFlow):
    async def async_step_user(self, user_input=None):
        return await self.async_step_input_source(user_input)

    def _listed_options(self):
        return self._get_entry().options

    async def _offer_water(self, entity):
        self._water_id = entity.id
        self._water_entity = entity.entity_id
        self._water_pair = paired_input(self.hass, entity, "water")
        return await self.async_step_water_list()

    async def async_step_water_list(self, user_input=None):
        """Append to the regular list only after reviewing the exact source."""
        from .config_flow import add_water_source

        entry = self._get_entry()
        entity = er.async_get(self.hass).async_get(self._water_entity)
        if (
            not entity
            or entity.id != self._water_id
            or self._guidance(entity, "water") != ("supported_water", "water")
            or paired_input(self.hass, entity, "water") != self._water_pair
        ):
            return self.async_abort(reason="water_changed")
        if user_input and user_input.get("confirm_water"):
            options = add_water_source(self.hass, entry.options, entity)
            if options is None:
                return self.async_abort(reason="water_changed")
            self.hass.config_entries.async_update_entry(entry, options=options)
            self.hass.config_entries.async_schedule_reload(entry.entry_id)
            return self.async_abort(reason="water_added")
        state = self.hass.states.get(entity.entity_id)
        return self.async_show_form(
            step_id="water_list",
            data_schema=vol.Schema(
                {
                    vol.Required(
                        "confirm_water", default=False
                    ): selector.BooleanSelector()
                }
            ),
            description_placeholders={
                "name": state.name if state else entity.entity_id,
                "entity": entity.entity_id,
            },
            errors={"confirm_water": "confirm_water"} if user_input is not None else {},
        )

    async def async_step_reconfigure(self, user_input=None):
        sub = self._get_reconfigure_subentry()
        self._input = dict(sub.data)
        self._title = sub.title
        return await self.async_step_input_values(user_input)

    def _existing_rule(self, source, fault=None):
        return any(
            (
                sub.unique_id == source
                or (fault is not None and sub.data.get("fault") == fault)
            )
            and (
                self.source != "reconfigure"
                or sub.subentry_id != self._reconfigure_subentry_id
            )
            for sub in self._get_entry().subentries.values()
            if sub.subentry_type == SUBENTRY
        )

    def _finish_rule(self, data):
        if self.source == "reconfigure":
            return self.async_update_reload_and_abort(
                self._get_entry(), self._get_reconfigure_subentry(), data=data
            )
        return self.async_create_entry(
            title=self._title, data=data, unique_id=data["source"]
        )
