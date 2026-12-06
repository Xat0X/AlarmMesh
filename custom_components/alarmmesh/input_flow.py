"""Guide the user through defining an alarm and its explicit recovery reading."""

import voluptuous as vol

from homeassistant.config_entries import ConfigSubentryFlow
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import selector

from .custom_inputs import (
    CLASSES,
    INVALID,
    NON_ALARM_REPORTS,
    SUBENTRY,
    allowed_input,
    bacchus_fault_input,
    level_number,
)
from .hazards import paired_input
from .runtime import can_map_reading


class InputWizard:
    """Shared by the first detector setup and later config subentries."""

    async def async_step_input_source(self, user_input=None):
        registry = er.async_get(self.hass)
        errors = {}
        if user_input is not None:
            entity = registry.async_get(user_input["entity"])
            kind = user_input["kind"]
            mode = "threshold" if allowed_input(entity, kind, "threshold") else "states"
            fault = bacchus_fault_input(self.hass, entity)
            if any(paired_input(self.hass, entity, k) for k in ("water", "co")):
                errors["entity"] = "paired_input"
            elif fault is not None and (
                not fault or kind != "level" or mode != "threshold"
            ):
                errors["entity"] = "level_fault_required"
            elif not can_map_reading(self.hass, entity, kind, mode):
                errors["entity"] = "input_type"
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
        schema = {
            vol.Required("kind"): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=list(CLASSES), translation_key="input_kind"
                )
            ),
            vol.Required("entity"): selector.EntitySelector(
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
            vol.Optional("name"): selector.TextSelector(),
        }
        return self.async_show_form(
            step_id="input_source", data_schema=vol.Schema(schema), errors=errors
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
            suggested = rule.get(key, defaults.get(key))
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
