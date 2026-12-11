"""Local read-only input definitions for detectors without a catalog profile."""

from math import isfinite

from homeassistant.const import PERCENTAGE, UnitOfLength, UnitOfVolume
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN

SUBENTRY = "alarm_input"
CLASSES = {
    "smoke": "smoke",
    "co": "carbon_monoxide",
    "water": "moisture",
    "heat": "heat",
    "gas": "gas",
    "level": "moisture",
    "manual": "safety",
}
LEVEL_UNITS = {PERCENTAGE, *UnitOfLength, *UnitOfVolume}
INVALID = {"", "unknown", "unavailable", "none", "null"}
# Diagnostic reports cannot establish either side of a local alarm.
NON_ALARM_REPORTS = {
    "test",
    "self_test",
    "selftest",
    "self_check",
    "testing",
    "check_success",
    "fault",
    "error",
    "out_of_service",
}
# Readings about the device itself, such as its battery or a concentration.
NON_ALARM_CLASSES = {
    "battery",
    "battery_charging",
    "carbon_dioxide",
    "humidity",
    "signal_strength",
    "temperature",
    "voltage",
}


def allowed_input(entity, kind, mode):
    """Offer read-only source entities. Never consume our own derived outputs."""
    if (
        not entity
        or entity.disabled_by
        or entity.entity_category is not None
        or entity.platform == DOMAIN
        or entity.domain not in ("binary_sensor", "sensor")
        or kind not in CLASSES
    ):
        return False
    original = entity.original_device_class
    if mode == "threshold":
        return (
            kind == "level"
            and entity.domain == "sensor"
            and original in (None, "distance", "volume", "volume_storage")
            and (entity.capabilities or {}).get("state_class")
            not in ("total", "total_increasing")
            and entity.unit_of_measurement in LEVEL_UNITS
        )
    if mode != "states":
        return False
    if entity.domain == "sensor":
        return original in (None, "enum") and not entity.unit_of_measurement
    return original in (None, "opening", CLASSES[kind])


def custom_definition(hass, entity):
    """Only our specific subentry output can be selected as an alarm source."""
    if (
        not entity
        or entity.platform != DOMAIN
        or entity.domain != "binary_sensor"
        or entity.disabled_by
    ):
        return None
    entry = hass.config_entries.async_get_entry(entity.config_entry_id)
    sub = (
        entry.subentries.get(entity.config_subentry_id)
        if entry and entry.domain == DOMAIN
        else None
    )
    if sub and sub.subentry_type == SUBENTRY and entity.unique_id == sub.subentry_id:
        return sub.data
    return None


def device_has_owner(device, entry_id):
    """Check registry ownership on both single- and multi-entry HA versions."""
    if hasattr(device, "config_entry_id"):
        return entry_id is not None and device.config_entry_id == entry_id
    return entry_id in device.config_entries


def bacchus_fault_input(hass, entity):
    """Return the fault ID, an empty ID if missing, or None for other models."""
    if not entity or entity.platform != "mqtt" or not entity.device_id:
        return None
    device = dr.async_get(hass).async_get(entity.device_id)
    if (
        not device
        or (device.manufacturer or "").casefold() != "bacchus"
        or (device.model_id or device.model or "").casefold()
        not in {
            "bacchus water level meter",
            "bacchus tank water level sensor (bacchus water level meter)",
        }
    ):
        return None
    nodes = [
        value.removeprefix("zigbee2mqtt_")
        for platform, value in device.identifiers
        if platform == "mqtt" and value.startswith("zigbee2mqtt_")
    ]
    if (
        len(nodes) != 1
        or not nodes[0]
        or not device_has_owner(device, entity.config_entry_id)
    ):
        return ""
    registry = er.async_get(hass)
    for prop in ("water_level", "filling"):
        prefix = f"{nodes[0]}_{prop}_"
        if (
            entity.domain == "sensor"
            and entity.unique_id.startswith(prefix)
            and (topic := entity.unique_id[len(prefix) :])
        ):
            fault_id = registry.async_get_entity_id(
                "binary_sensor", "mqtt", f"{nodes[0]}_out_of_service_{topic}"
            )
            fault = registry.async_get(fault_id) if fault_id else None
            if (
                fault
                and not fault.disabled_by
                and fault.config_entry_id == entity.config_entry_id
                and fault.device_id == entity.device_id
            ):
                return fault.id
    return ""


def level_number(value):
    try:
        result = float(value)
    except ValueError, TypeError, OverflowError:
        return None
    return result if isfinite(result) else None


def evaluate_input(rule, state, last):
    """Keep the previous decision inside the band. Only exact evidence clears."""
    if (
        state is None
        or state.attributes.get("restored")
        or state.state.casefold() in INVALID
    ):
        return None
    if rule["mode"] == "states":
        if state.state == rule["active"]:
            return True
        if state.state == rule["clear"]:
            return False
        return None
    value = level_number(state.state)
    if value is None or state.attributes.get("unit_of_measurement") != rule["unit"]:
        return None
    if rule["unit"] == PERCENTAGE and not 0 <= value <= 100:
        return None
    alarm, clear = rule["active"], rule["clear"]
    if alarm > clear:
        if value >= alarm:
            return True
        if value <= clear:
            return False
    else:
        if value <= alarm:
            return True
        if value >= clear:
            return False
    return last
