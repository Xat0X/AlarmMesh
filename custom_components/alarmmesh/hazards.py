"""Read-only model and endpoint contracts for household alarm sources."""

import hashlib
import re
from urllib.parse import urlencode

from homeassistant.components.valve import ValveDeviceClass, ValveEntityFeature
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .custom_inputs import custom_definition, device_has_owner
from .hazard_profiles import PROFILES

KINDS = ("co", "water", "heat", "gas", "level", "manual")
SOURCES = {k: f"{k}_sources" for k in KINDS}
PHONES = {k: f"{k}_phones" for k in KINDS}
DEFAULT_URGENT = ("co", "water", "heat", "gas")
NATIVE_LEAK_PROVIDERS = frozenset(
    {
        "bthome",
        "deconz",
        "ecowitt",
        "esphome",
        "homekit_controller",
        "homematicip_cloud",
        "matter",
        "shelly",
        "smartthings",
        "switchbot",
        "tplink",
        "tuya",
        "yolink",
        "zha",
        "zwave_js",
    }
)
SNAPSHOT_KEYS = {
    "co": "carbon_monoxide",
    "water": "water_leak",
    **{k: k for k in KINDS[2:]},
}
# Suffixes used by integrations that also expose rain or meter-derived leak alerts.
_LEAK_CHANNELS = {
    "ecowitt": ("-leak_ch1", "-leak_ch2", "-leak_ch3", "-leak_ch4"),
    "homematicip_cloud": ("_1_water",),
    "yolink": (" leak_state",),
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
        and device_has_owner(device, owner.entry_id)
    ):
        return device
    return None


def mqtt_model_profile(device):
    return _BY_MODEL.get(
        (
            (device.manufacturer or "").casefold(),
            (device.model_id or device.model or "").casefold(),
        )
    )


def _mqtt_input(hass, entity, kind):
    """Match the model, registered device and documented discovery property."""
    if not entity or entity.platform != "mqtt":
        return None
    device = source_device(hass, entity)
    if not device:
        return None
    profile = mqtt_model_profile(device)
    if not profile or not (properties := profile[4].get(kind)):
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
        "alarm_status": {None, "enum"},
        "carbon_monoxide": {"carbon_monoxide"},
        "liquid_state": {None, "enum"},
    }
    devices = [
        v.removeprefix("zigbee2mqtt_")
        for d, v in device.identifiers
        if d == "mqtt" and v.startswith("zigbee2mqtt_")
    ]
    if len(devices) != 1 or not devices[0]:
        return None
    pair = isinstance(properties, list)
    for prop in properties if pair else (properties,):
        domain = (
            "sensor"
            if prop in {"liquid_state", "co_state", "alarm_status"}
            else "binary_sensor"
        )
        allowed = (
            {None, "carbon_monoxide" if kind == "co" else "moisture"}
            if pair
            else classes[prop]
        )
        prefix = f"{devices[0]}_{prop}_"
        if (
            entity.domain == domain
            and entity.original_device_class in allowed
            and entity.unique_id.startswith(prefix)
        ):
            topic = entity.unique_id[len(prefix) :]
            if topic:
                return profile, prop, topic
    return None


def mqtt_profile(hass, entity, kind):
    match = _mqtt_input(hass, entity, kind)
    return match[0] if match else None


def paired_input(hass, entity, kind):
    """Identify a numbered input by device, MQTT connection and discovery topic."""
    match = _mqtt_input(hass, entity, kind)
    if not match or not isinstance(match[0][4][kind], list):
        return None
    _, prop, topic = match
    bridge = hashlib.sha256(f"{entity.config_entry_id}\0{topic}".encode()).hexdigest()
    return f"pair:{entity.device_id}:{bridge}", prop


def paired_members(hass, key, kind):
    """Discover the enrolled detector's inputs again after registry changes."""
    registry = er.async_get(hass)
    device_id = key.split(":", 2)[1]
    members = {}
    for entity in er.async_entries_for_device(registry, device_id):
        match = paired_input(hass, entity, kind)
        if match and match[0] == key:
            members[match[1]] = entity
    return members


def paired_name(hass, key):
    device = dr.async_get(hass).async_get(key.split(":", 2)[1])
    return (device.name_by_user or device.name or device.model) if device else None


def migrate_pair_selections(hass, entry):
    """Keep routes when an earlier version selected a numbered entity on its own."""

    def migrate(keys, replacements):
        return list(dict.fromkeys(replacements.get(key, key) for key in keys))

    registry = er.async_get(hass)
    options = dict(entry.options)
    changed = False
    for kind in ("co", "water"):
        field = SOURCES[kind]
        groups = [g for g in options.get("hazard_groups", ()) if g["kind"] == kind]
        old_keys = set(options.get(field, ())).union(*(g["members"] for g in groups))
        replacements = {
            key: match[0]
            for key in old_keys
            if not key.startswith("pair:")
            and (match := paired_input(hass, registry.async_get(key), kind))
        }
        if not replacements:
            continue
        changed = True
        if field in options:
            options[field] = migrate(options[field], replacements)
        if groups:
            options["hazard_groups"] = [
                {**g, "members": migrate(g["members"], replacements)}
                if g["kind"] == kind
                else g
                for g in options["hazard_groups"]
            ]
    if changed:
        options["routing_revision"] = options.get("routing_revision", 0) + 1
        hass.config_entries.async_update_entry(entry, options=options)


def native_water(hass, entity):
    """An admin must confirm that wet means a leak for a native moisture source."""
    if (
        not entity
        or entity.platform not in NATIVE_LEAK_PROVIDERS
        or entity.domain != "binary_sensor"
        or entity.original_device_class != "moisture"
        or not (device := source_device(hass, entity))
    ):
        return False
    if entity.platform == "yolink" and device.model != "LeakSensor":
        # MultiCaps uses the same key with a configurable detection mode.
        return False
    if channels := _LEAK_CHANNELS.get(entity.platform):
        return any(
            entity.unique_id == identifier + channel
            for domain, identifier in device.identifiers
            if domain == entity.platform
            for channel in channels
        )
    return True


def is_water_leak_source(hass, entity):
    if definition := custom_definition(hass, entity):
        return definition["kind"] == "water"
    return bool(mqtt_profile(hass, entity, "water") or native_water(hass, entity))


def is_configurable_level_contact(hass, entity):
    """Firmware supplies wet/dry. Enrollment assigns the installed contact's role."""
    return bool(entity and entity.platform == "esphome" and native_water(hass, entity))


def is_profile_source(hass, entity, kind):
    """Match a catalog input or a provider's dedicated, registered alarm."""
    if definition := custom_definition(hass, entity):
        return definition["kind"] == kind
    if mqtt_profile(hass, entity, kind):
        return True
    if not entity or entity.domain != "binary_sensor":
        return False
    if kind == "level":
        return is_configurable_level_contact(hass, entity)
    if kind == "gas" and entity.platform == "bthome":
        return entity.original_device_class == "gas" and bool(
            source_device(hass, entity)
        )
    if kind == "heat" and entity.platform == "zha":
        device = source_device(hass, entity)
        # This heat detector reports IAS Fire on endpoint 35. Other IAS
        # sensors, the siren, and a similarly named device have separate roles.
        return bool(
            device
            and device.manufacturer in {"frient A/S", "Develco Products A/S"}
            and device.model == "HESZB-120"
            and entity.original_device_class in {"smoke", "heat"}
            and any(
                domain == "zha" and entity.unique_id == f"{ieee}-35-1280"
                for domain, ieee in device.identifiers
            )
        )
    return False


def observed_state(kind, state):
    if state is None or state.attributes.get("restored"):
        return "unavailable"
    if state.state in {"unknown", "unavailable"}:
        return state.state
    if kind == "level" and state.domain == "sensor":
        return {"high": "on", "normal": "off", "low": "off"}.get(state.state, "unknown")
    if kind in {"co", "water"} and state.domain == "sensor":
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
    if incident:
        return "/alarmmesh-incident?" + urlencode({"incident": incident})
    dashboard = options.get("phone_dashboard")
    if dashboard_path(dashboard):
        return dashboard
    return "/alarmmesh?view=incidents"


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


def fk_addresses(hass):
    """Index recognised Z2M devices even if the primary switch is absent."""
    for device in dr.async_get(hass).devices.values():
        if (device.model_id or device.model) != "FK-BV05" or (
            device.manufacturer or ""
        ).casefold() != "frankever":
            continue
        for platform, identifier in device.identifiers:
            if platform == "mqtt" and re.fullmatch(
                "zigbee2mqtt_0x[0-9a-f]{16}", identifier
            ):
                yield device.id, identifier.removeprefix("zigbee2mqtt_")


def fk_diagnostics(hass, devices):
    """Read-only observations. Never supply control bindings to the caller."""
    registry = er.async_get(hass)
    result = []
    for device_id, address in devices:

        def lookup(domain, prop, addr=address, owner=device_id):
            eid = registry.async_get_entity_id(
                domain, "mqtt", f"{addr}_{prop}_zigbee2mqtt"
            )
            ent = registry.async_get(eid) if eid else None
            if not ent or ent.device_id != owner:
                return None, None
            state = hass.states.get(eid)
            if (
                ent.disabled
                or not state
                or state.attributes.get("restored")
                or state.attributes.get("assumed_state")
            ):
                return ent, None
            return ent, state

        switch, state = lookup("switch", "switch")
        position, reading = lookup("sensor", "position")
        percent = None
        if reading and reading.attributes.get("unit_of_measurement") == "%":
            try:
                if 0 <= float(reading.state) <= 100:
                    percent = float(reading.state)
            except ValueError:
                pass
        paired = bool(
            switch
            and position
            and switch.config_entry_id
            and switch.config_entry_id == position.config_entry_id
        )
        result.append(
            {
                "target": switch.entity_id if switch else None,
                "switch": "missing"
                if not switch
                else "available"
                if state and state.state in ("on", "off")
                else "unavailable",
                "position": "missing"
                if not position
                else "unavailable"
                if percent is None
                else "available"
                if paired
                else "unpaired",
                "percent": percent if paired else None,
                "eligible": bool(switch and fk_binding(hass, switch, address)),
            }
        )
    return result


def fk_device(hass, entity):
    """Recognise only the main Z2M output, never auxiliary device switches."""
    if (
        not entity
        or entity.domain != "switch"
        or entity.platform != "mqtt"
        or not entity.device_id
    ):
        return None
    device = dr.async_get(hass).async_get(entity.device_id)
    if (
        not device
        or (device.model_id or device.model) != "FK-BV05"
        or (device.manufacturer or "").casefold() != "frankever"
    ):
        return None
    for platform, identifier in device.identifiers:
        if platform == "mqtt" and re.fullmatch(
            "zigbee2mqtt_0x[0-9a-f]{16}", identifier
        ):
            addr = identifier.removeprefix("zigbee2mqtt_")
            if entity.unique_id == f"{addr}_switch_zigbee2mqtt":
                return addr
    return None


def fk_binding(hass, entity, addr):
    registry = er.async_get(hass)
    pos = registry.async_get_entity_id("sensor", "mqtt", f"{addr}_position_zigbee2mqtt")
    sensor = registry.async_get(pos) if pos else None
    state = hass.states.get(entity.entity_id)
    reading = hass.states.get(pos) if pos else None
    if (
        not sensor
        or sensor.device_id != entity.device_id
        or not entity.config_entry_id
        or entity.config_entry_id != sensor.config_entry_id
        or sensor.disabled
        or entity.disabled
        or not state
        or state.state not in ("on", "off")
        or not reading
        or any(
            s.attributes.get("restored") or s.attributes.get("assumed_state")
            for s in (state, reading)
        )
        or reading.attributes.get("unit_of_measurement") != "%"
        or not hass.services.has_service("switch", "turn_off")
    ):
        return None
    try:
        if not 0 <= float(reading.state) <= 100:
            return None
    except ValueError:
        return None
    identity = [
        (e.id, e.device_id, e.config_entry_id, e.unique_id, e.entity_id)
        for e in (entity, sensor)
    ]
    return {
        "target": entity.entity_id,
        "position": pos,
        "identity": hashlib.sha256(repr(identity).encode()).hexdigest(),
    }


def valve_target(hass, entity_id):
    """Revalidate both device identity and capability, including before dispatch."""
    if entity_id.startswith("switch."):
        entity = er.async_get(hass).async_get(entity_id)
        addr = fk_device(hass, entity)
        return fk_binding(hass, entity, addr) if addr else None
    entity = er.async_get(hass).async_get(entity_id)
    state = hass.states.get(entity_id)
    if (
        not entity
        or entity.domain != "valve"
        or entity.disabled
        or not state
        or state.state not in {"open", "closed", "closing", "opening"}
        # A name, a user override or the CLOSE feature alone cannot establish
        # what the valve controls. Reject generic and conflicting metadata.
        or entity.original_device_class != ValveDeviceClass.WATER
        or entity.device_class not in (None, ValveDeviceClass.WATER)
        or state.attributes.get("device_class") != ValveDeviceClass.WATER
        or state.attributes.get("restored")
        or not hass.services.has_service("valve", "close_valve")
    ):
        return None
    features = state.attributes.get("supported_features")
    if not isinstance(features, int) or not features & ValveEntityFeature.CLOSE:
        return None
    identity = (entity.id, entity.device_id, entity.platform, entity.unique_id)
    return {
        "target": entity_id,
        "identity": hashlib.sha256(repr(identity).encode()).hexdigest(),
    }


def valve_choices(hass, issues=None, candidates=None):
    """Reuse the panel's registry index. Writes always perform a fresh lookup."""
    choices = []
    registry = er.async_get(hass)
    entities = (
        registry.entities.values()
        if candidates is None
        else (registry.async_get(eid) for eid in candidates)
    )
    for entity in entities:
        if not entity or (entity.domain != "valve" and not fk_device(hass, entity)):
            continue
        state = hass.states.get(entity.entity_id)
        if not (binding := valve_target(hass, entity.entity_id)):
            if issues is not None and (
                entity.domain == "switch"
                or entity.original_device_class == ValveDeviceClass.WATER
            ):
                issues.append(
                    {
                        "target": entity.entity_id,
                        "reason": "offline"
                        if not state or state.state in ("unknown", "unavailable")
                        else "position"
                        if entity.domain == "switch"
                        else "close",
                    }
                )
            continue
        device = (
            dr.async_get(hass).async_get(entity.device_id) if entity.device_id else None
        )
        area = ar.async_get(hass).async_get_area(
            entity.area_id or (device.area_id if device else "")
        )
        choices.append(
            {
                "name": entity.name or state.name,
                "area": area.name if area else None,
                "binding": binding,
                "reported_state": state.state,
                "assumed": bool(state.attributes.get("assumed_state")),
                "reported_at": (
                    hass.states.get(binding["position"])
                    if "position" in binding
                    else state
                ).last_updated.isoformat(),
                "position": float(hass.states.get(binding["position"]).state)
                if "position" in binding
                else state.attributes.get("current_position"),
            }
        )
    return choices


def routed_valves(options, key):
    """Deduplicate before dispatch, including overlapping groups."""
    return {
        binding["target"]: binding
        for group in groups_for_source(options, "water", key)
        for binding in group.get("valves", ())
    }
