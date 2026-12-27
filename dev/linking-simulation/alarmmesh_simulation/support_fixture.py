"""Registry-only detectors for the supported-detector guidance and per-detector text.

An ignored MQTT owner holds a Nous E12 CO alarm (issue #1) and an Aqara leak sensor,
as Zigbee2MQTT registers them; there is no broker or Zigbee2MQTT. A float switch
and a diagnostic problem entity belong to the simulation itself: one real custom
input candidate and one unsuitable entity. Only the set_detector service changes
their states, and only for these fixture entities.
"""

from unittest.mock import patch

import voluptuous as vol

from homeassistant.config_entries import SOURCE_IGNORE, ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

OWNER_ID = "alarmmesh_simulation_registry_only_mqtt"

# (ieee, manufacturer, model, device name, [(domain, property, extra, state, attrs)])
MQTT_DEVICES = (
    (
        "0x00158d0009a1b2c4",
        "Develco",
        "HESZB-120",
        "Wasruimte",
        (
            (
                "binary_sensor",
                "smoke",
                {"original_device_class": "smoke"},
                "off",
                {"device_class": "smoke"},
            ),
            (
                "siren",
                "sounder",
                {},
                "off",
                {"supported_features": 21, "available_tones": ["burglar"]},
            ),
        ),
    ),
    (
        "0xa4c138e12c0516a1",
        "Nous",
        "E12",
        "CO melder",
        (
            (
                "binary_sensor",
                "carbon_monoxide",
                {"original_device_class": "carbon_monoxide"},
                "off",
                {"device_class": "carbon_monoxide"},
            ),
            (
                "sensor",
                "battery",
                {
                    "original_device_class": "battery",
                    "unit_of_measurement": "%",
                    "entity_category": EntityCategory.DIAGNOSTIC,
                },
                "92",
                {"device_class": "battery", "unit_of_measurement": "%"},
            ),
            (
                "sensor",
                "co",
                {
                    "original_device_class": "carbon_monoxide",
                    "unit_of_measurement": "ppm",
                },
                "0",
                {"device_class": "carbon_monoxide", "unit_of_measurement": "ppm"},
            ),
            ("binary_sensor", "self_test", {}, "off", {}),
        ),
    ),
    (
        "0x00158d0009a1b2c3",
        "Aqara",
        "SJCGQ11LM",
        "Wasmachine",
        (
            (
                "binary_sensor",
                "water_leak",
                {"original_device_class": "moisture"},
                "off",
                {"device_class": "moisture"},
            ),
        ),
    ),
)


async def _owner(hass):
    owner = next(
        (
            e
            for e in hass.config_entries.async_entries("mqtt")
            if e.unique_id == OWNER_ID
        ),
        None,
    )
    if owner is None:
        owner = ConfigEntry(
            domain="mqtt",
            title="SIMULATED registry-only MQTT (ignored, no broker)",
            data={},
            options={},
            version=1,
            minor_version=1,
            source=SOURCE_IGNORE,
            unique_id=OWNER_ID,
            discovery_keys={},
            subentries_data=[],
        )
        manager_type = type(hass.config_entries)
        original = manager_type.async_setup

        async def inert_setup(manager, entry_id, *args, **kwargs):
            if entry_id == owner.entry_id:
                return False  # Never load MQTT for this ignored fixture.
            return await original(manager, entry_id, *args, **kwargs)

        with patch.object(manager_type, "async_setup", inert_setup):
            await hass.config_entries.async_add(owner)
    assert owner.source == SOURCE_IGNORE and owner.data == {}
    return owner


async def async_setup_support_fixture(hass, entry):
    owner = await _owner(hass)
    devices, entities = dr.async_get(hass), er.async_get(hass)
    friendly = {}
    for ieee, vendor, model, name, rows in MQTT_DEVICES:
        device = devices.async_get_or_create(
            config_entry_id=owner.entry_id,
            identifiers={("mqtt", f"zigbee2mqtt_{ieee}")},
            manufacturer=vendor,
            model=model,
            model_id=model,
            name=name,
        )
        for domain, prop, extra, state, attrs in rows:
            # Zigbee2MQTT names each entity after its exposed property.
            original = prop.replace("_", " ").capitalize()
            row = entities.async_get_or_create(
                domain,
                "mqtt",
                f"{ieee}_{prop}_zigbee2mqtt",
                config_entry=owner,
                device_id=device.id,
                suggested_object_id=f"{name}_{prop}".lower().replace(" ", "_"),
                original_name=original,
                **extra,
            )
            label = "Wasruimte (hitte)" if prop == "smoke" else f"{name} {original}"
            friendly[row.entity_id] = label
            hass.states.async_set(
                row.entity_id, state, {**attrs, "friendly_name": label}
            )
    bridge = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={("alarmmesh_simulation", "basement_float")},
        manufacturer="SIMULATION",
        model="Float switch on a dry contact",
        name="Kelder vlotter",
    )
    for key, extra, original in (
        ("basement_float", {"original_device_class": "moisture"}, "Water"),
        (
            "basement_float_problem",
            {
                "original_device_class": "problem",
                "entity_category": EntityCategory.DIAGNOSTIC,
            },
            "Storing",
        ),
    ):
        label = "Kelder vlotter" + (" storing" if original == "Storing" else "")
        row = entities.async_get_or_create(
            "binary_sensor",
            "alarmmesh_simulation",
            key,
            config_entry=entry,
            device_id=bridge.id,
            suggested_object_id=label.lower().replace(" ", "_"),
            original_name=original,
            **extra,
        )
        friendly[row.entity_id] = label
        hass.states.async_set(
            row.entity_id,
            "off",
            {"device_class": extra["original_device_class"], "friendly_name": label},
        )

    # Issue #10: picker examples only. No actions, alarm groups or hardware.
    for source in ("motion", "window", "safety"):
        item = entities.async_get_or_create(
            "binary_sensor",
            "alarmmesh_simulation",
            f"wizard_{source}",
            config_entry=entry,
            original_device_class=source,
            suggested_object_id=f"wizard_{source}",
            original_name=f"SIM {source}",
        )
        hass.states.async_set(
            item.entity_id,
            "off",
            {"device_class": source, "friendly_name": f"SIM {source}"},
        )

    async def set_detector(call):
        """Explicit simulated state change for one of these fixture entities only."""
        target = call.data["entity_id"]
        if target not in friendly:
            raise HomeAssistantError("Only the simulated guidance detectors")
        current = hass.states.get(target)
        attrs = dict(current.attributes) if current else {}
        hass.states.async_set(target, call.data["state"], attrs)

    hass.services.async_register(
        "alarmmesh_simulation",
        "set_detector",
        set_detector,
        schema=vol.Schema(
            {
                vol.Required("entity_id"): str,
                vol.Required("state"): vol.In(["on", "off", "unavailable"]),
            }
        ),
    )
    valve = entities.async_get_or_create(
        "valve",
        "alarmmesh_simulation",
        "sim_main_valve",
        config_entry=entry,
        suggested_object_id="sim_main_valve",
        original_device_class="water",
    ).entity_id
    if valve_entry := entities.async_get(valve):
        if valve_entry.original_device_class != "water":
            entities.async_update_entity(valve, original_device_class="water")
    attrs = {
        "friendly_name": "Hoofdkraan (sim)",
        "supported_features": 2,
        "device_class": "water",
    }
    hass.states.async_set(valve, "open", attrs)

    async def close_valve(call):
        if call.data["entity_id"] != valve:
            raise HomeAssistantError("Only the simulated main valve")
        hass.states.async_set(valve, "closed", attrs, context=call.context)

    hass.services.async_register("valve", "close_valve", close_valve)
    return friendly
