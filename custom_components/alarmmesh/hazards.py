"""Read-only model and endpoint contracts for household alarm sources."""

import re

from homeassistant.helpers import device_registry as dr

from .hazard_profiles import PROFILES

KINDS = ("co", "water", "heat", "gas", "level", "manual")
SOURCES = {k: f"{k}_sources" for k in KINDS}
PHONES = {k: f"{k}_phones" for k in KINDS}
DEFAULT_URGENT = ("co", "water", "heat", "gas")
SNAPSHOT_KEYS = {
    "co": "carbon_monoxide",
    "water": "water_leak",
    **{k: k for k in KINDS[2:]},
}
_BY_MODEL = {
    (vendor.casefold(), label.casefold()): row
    for row in PROFILES
    for vendor, model, description, _, _ in [row]
    for label in (model, f"{description} ({model})")
}


def source_device(hass, entity):
    if (
        not entity
        or entity.disabled_by
        or entity.entity_category is not None
        or not entity.config_entry_id
        or not entity.device_id
    ):
        return None
    device = dr.async_get(hass).async_get(entity.device_id)
    owner = hass.config_entries.async_get_entry(entity.config_entry_id)
    if (
        device
        and owner
        and owner.domain == entity.platform
        and owner.entry_id in device.config_entries
    ):
        return device
    return None


def mqtt_profile(hass, entity, kind):
    """Match the model, registered device and documented discovery property."""
    if not entity or entity.platform != "mqtt":
        return None
    device = source_device(hass, entity)
    if not device:
        return None
    profile = _BY_MODEL.get(
        (
            (device.manufacturer or "").casefold(),
            (device.model_id or device.model or "").casefold(),
        )
    )
    if not profile or not (prop := profile[4].get(kind)):
        return None
    classes = {
        "smoke": {"smoke"},
        "heat": {None, "heat"},
        "sos": {"safety"},
        "gas": {"gas"},
        "water_leak": {"moisture"},
        # Discovery leaves the electrode input unclassified. The separate
        # water_leak buzzer has class moisture and shares its ID prefix.
        "water": {None},
        "alarm": {None},
        "full": {None},
        "co_state": {None, "enum"},
        "carbon_monoxide": {"carbon_monoxide"},
        "liquid_state": {None, "enum"},
    }
    if (
        entity.domain
        != ("sensor" if prop in {"liquid_state", "co_state"} else "binary_sensor")
        or entity.original_device_class not in classes[prop]
    ):
        return None
    devices = [
        v.removeprefix("zigbee2mqtt_")
        for d, v in device.identifiers
        if d == "mqtt" and v.startswith("zigbee2mqtt_")
    ]
    if len(devices) != 1 or not devices[0]:
        return None
    prefix = f"{devices[0]}_{prop}_"
    if entity.unique_id.startswith(prefix) and entity.unique_id[len(prefix) :]:
        return profile
    return None


def native_water(hass, entity):
    """An admin must confirm that wet means a leak for a native moisture source."""
    return bool(
        entity
        and entity.platform
        in {"zha", "zwave_js", "matter", "shelly", "homekit_controller"}
        and entity.domain == "binary_sensor"
        and entity.original_device_class == "moisture"
        and source_device(hass, entity)
    )


def is_water_leak_source(hass, entity):
    return bool(mqtt_profile(hass, entity, "water") or native_water(hass, entity))


def observed_state(kind, state):
    if state is None or state.attributes.get("restored"):
        return "unavailable"
    if state.state in {"unknown", "unavailable"}:
        return state.state
    if kind == "level" and state.domain == "sensor":
        return {"high": "on", "normal": "off", "low": "off"}.get(state.state, "unknown")
    if kind == "co" and state.domain == "sensor":
        return {"alarm": "on", "normal": "off"}.get(state.state, "unknown")
    return state.state if state.state in {"on", "off"} else "unknown"


def dashboard_path(value):
    """Allow a dashboard and optional view path on the local HA instance."""
    return bool(
        isinstance(value, str)
        and len(value) <= 160
        and re.fullmatch(
            r"/(?:lovelace|[a-z0-9]+(?:-[a-z0-9]+)+)(?:/[a-z0-9_-]+)?", value
        )
    )


def alert_destination(options, incident):
    dashboard = options.get("phone_dashboard")
    if dashboard_path(dashboard):
        return dashboard
    return (
        f"/alarmmesh?incident={incident}" if incident else "/alarmmesh?view=incidents"
    )


def groups_for_source(options, kind, key):
    return [
        g
        for g in options.get("hazard_groups", ())
        if g["kind"] == kind and key in g["members"]
    ]


def routed_phones(options, kind, key):
    groups = groups_for_source(options, kind, key)
    if groups:
        return list(
            dict.fromkeys(target for group in groups for target in group["phones"])
        )
    return list(options.get(PHONES[kind], ()))
