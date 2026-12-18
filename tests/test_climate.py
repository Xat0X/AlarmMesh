"""Indoor climate runs only against simulated entities, scripts and notify services."""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.util import dt as dt_util

from custom_components.alarmmesh.automation import (
    AutomationError,
    recipients,
    script_target,
)
from custom_components.alarmmesh.climate import in_window, reading
from custom_components.alarmmesh.const import DOMAIN
from custom_components.alarmmesh.notification_profiles import receiver_metadata

ATTR = {
    "device_class": "carbon_dioxide",
    "unit_of_measurement": "ppm",
    "friendly_name": "Bedroom",
}
PHONE = "mobile_app_simulated"


@pytest.fixture
async def indoor(hass):
    calls = []

    async def accept(call):
        calls.append(call)

    hass.services.async_register("notify", PHONE, accept)
    hass.services.async_register("script", "turn_on", accept)
    registry = er.async_get(hass)
    sensor = registry.async_get_or_create(
        "sensor",
        "simulated",
        "bedroom",
        original_device_class="carbon_dioxide",
        unit_of_measurement="ppm",
    )
    hass.states.async_set(sensor.entity_id, "800", ATTR)
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={},
        options={"source_entity_ids": [], "private_alerts": True},
    )
    entry.add_to_hass(hass)

    def script(name):
        ent = registry.async_get_or_create(
            "script", "script", name, suggested_object_id=name
        )
        hass.states.async_set(ent.entity_id, "off")
        return {
            "id": ent.entity_id,
            "identity": script_target(hass, ent.entity_id)["identity"],
        }

    rule = {
        "source": sensor.id,
        "metric": "co2",
        "high": 1200,
        "low": 900,
        "minutes": 5,
        "from": "00:00",
        "until": "00:00",
        "enabled": True,
        "phones": [
            {"id": PHONE, "identity": receiver_metadata(hass, PHONE)["identity"]}
        ],
        "start": script("vent"),
        "recovery": script("restore"),
    }
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry.runtime_data.panel.climate, rule, calls, sensor


def test_overnight():
    rule = {"from": "22:00", "until": "07:00"}
    for hour, expected in [(21, False), (22, True), (0, True), (6, True), (7, False)]:
        assert in_window(rule, datetime(2026, 1, 1, hour)) is expected
    assert in_window({"from": "08:00", "until": "15:00"}, datetime(2026, 1, 1, 12))


async def rise(hass, climate, sensor):
    hass.states.async_set(sensor.entity_id, "1320", ATTR)
    await hass.async_block_till_done()
    assert sensor.id in climate.pending
    climate.pending[sensor.id] -= timedelta(minutes=6)
    climate.changed()
    await hass.async_block_till_done()


async def test_cycle(hass, indoor):
    climate, rule, calls, sensor = indoor
    assert climate.snapshot()["sensors"][0]["value"] == 800
    await climate.save(sensor.id, rule, 0, True)
    await rise(hass, climate, sensor)
    assert [c.domain for c in calls] == ["script", "notify"]
    assert calls[0].data["entity_id"] == "script.vent"
    assert "Bedroom" not in calls[1].data["message"]
    assert "critical" not in str(calls[1].data)
    assert not climate.panel.co.snapshot()["incidents"]
    entry = climate.panel.entry
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    climate = entry.runtime_data.panel.climate
    assert climate.active == {sensor.id: True}
    for v in ("1350", "unavailable", "1000", "1250"):
        hass.states.async_set(sensor.entity_id, v, ATTR)
        await hass.async_block_till_done()
        assert len(calls) == 2
    hass.states.async_set(sensor.entity_id, "900", ATTR)
    await hass.async_block_till_done()
    assert len(calls) == 3
    assert calls[-1].data["entity_id"] == "script.restore"
    assert not climate.active
    await rise(hass, climate, sensor)
    assert len(calls) == 5
    await climate.save(sensor.id, None, 1, True)
    assert not climate.rules
    await climate.pause()
    assert not climate.listeners


async def test_no_actions_by_default(hass, indoor):
    climate, rule, calls, sensor = indoor
    assert not climate.rules
    await climate.save(sensor.id, {**rule, "enabled": False}, 0, False)
    await rise(hass, climate, sensor)
    assert climate.snapshot()["rules"][0]["active"]
    assert not calls
    assert not climate.panel.groups.groups


async def test_input_guards(hass, indoor):
    climate, rule, calls, sensor = indoor
    for changes in (
        {"metric": "co"},
        {"high": 900},
        {"minutes": 0},
        {"low": True},
        {"from": "24:00"},
        {"phones": rule["phones"] * 2},
        {"source": sensor.entity_id},
        {"start": {"id": "switch.bad", "identity": "test"}},
        {"service": "script.turn_on"},
    ):
        with pytest.raises(AutomationError):
            await climate.save(sensor.id, {**rule, **changes}, 0, True)
    with pytest.raises(AutomationError, match="confirm"):
        await climate.save(sensor.id, rule, 0, False)
    assert reading(hass, sensor, dt_util.utcnow() + timedelta(hours=1)) is None
    for bad in (
        {"restored": True},
        {"device_class": "carbon_monoxide"},
        {"unit_of_measurement": "%"},
    ):
        hass.states.async_set(sensor.entity_id, "1300", {**ATTR, **bad})
        assert reading(hass, sensor, dt_util.utcnow()) is None
    assert not calls and not climate.rules


async def test_interrupted_wait_and_missing_targets(hass, indoor):
    climate, rule, calls, sensor = indoor
    await climate.save(sensor.id, rule, 0, True)
    with pytest.raises(AutomationError, match="changed"):
        await climate.save(sensor.id, None, 0, True)
    for value in ("1350", "unavailable", "1300", "1200", "NaN", "unknown"):
        hass.states.async_set(sensor.entity_id, value, ATTR)
        await hass.async_block_till_done()
        assert bool(climate.pending) == (value in ("1350", "1300"))
    hass.services.async_remove("notify", PHONE)
    hass.states.async_set("script.vent", "unavailable")
    await rise(hass, climate, sensor)
    assert len(climate.snapshot()["rules"][0]["missing"]) == 2
    hass.states.async_set(sensor.entity_id, "800", ATTR)
    await hass.async_block_till_done()
    assert not calls


async def test_no_effect_if_write_fails(hass, indoor):
    climate, rule, calls, sensor = indoor
    await climate.save(sensor.id, rule, 0, True)
    with patch.object(climate.store, "async_save", side_effect=OSError):
        await rise(hass, climate, sensor)
    assert climate.error and not calls


async def test_climate_only_setup(hass):
    er.async_get(hass).async_get_or_create(
        "sensor",
        "simulated",
        "air",
        original_device_class="carbon_dioxide",
        unit_of_measurement="ppm",
    )
    manager = hass.config_entries.flow
    flow = await manager.async_init(DOMAIN, context={"source": "user"})
    assert "climate_only" in flow["data_schema"].schema
    result = await manager.async_configure(flow["flow_id"], {"climate_only": True})
    await hass.async_block_till_done()
    entry = result["result"]
    assert entry.options == {"source_entity_ids": []}
    panel = entry.runtime_data.panel
    assert len(panel.snapshot()["climate"]["sensors"]) == 1
    assert not panel.climate.rules
    assert not panel.groups.groups


async def test_admin_write_only(hass, indoor, hass_ws_client):
    climate, rule, calls, sensor = indoor
    user = await hass.auth.async_create_user("Observer", group_ids=["system-users"])
    refresh = await hass.auth.async_create_refresh_token(
        user, client_id="https://example.com"
    )
    reader = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    message = {
        "id": 1,
        "type": "alarmmesh/climate",
        "rule": rule,
        "confirmed": True,
        "revision": 0,
        "source": sensor.id,
    }
    await reader.send_json(message)
    assert not (await reader.receive_json())["success"]
    assert not climate.rules
    admin = await hass_ws_client(hass)
    await admin.send_json(message)
    assert (await admin.receive_json())["success"]
    assert climate.rules[sensor.id] == {**rule, "direction": "above"}
    assert not calls


async def test_real_timer_and_data_loss(hass, indoor, freezer):
    climate, rule, calls, sensor = indoor
    await climate.save(sensor.id, rule, 0, True)
    hass.states.async_set(sensor.entity_id, "1400", ATTR)
    await hass.async_block_till_done()
    for seconds in (240, 65):
        freezer.tick(timedelta(seconds=seconds))
        async_fire_time_changed(hass, dt_util.utcnow())
        await hass.async_block_till_done()
        assert len(calls) == (0 if seconds == 240 else 2)
    freezer.tick(timedelta(minutes=31))
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done()
    assert climate.snapshot()["sensors"][0]["value"] is None
    assert climate.snapshot()["sensors"][0]["status"] == "stale"
    hass.states.async_set(sensor.entity_id, "unavailable", ATTR)
    await hass.async_block_till_done()
    assert climate.snapshot()["sensors"][0]["status"] == "unavailable"
    assert sensor.id in climate.active and len(calls) == 2


async def test_combustion_blocks_scripts(hass, indoor):
    climate, rule, calls, sensor = indoor
    await climate.save(sensor.id, rule, 0, True)
    climate.panel.co.status["simulated"] = "on"
    await rise(hass, climate, sensor)
    assert [c.domain for c in calls] == ["notify"]
    assert climate.snapshot()["rules"][0]["scripts_paused"]
    climate.panel.co.status.clear()
    hass.states.async_set(sensor.entity_id, "850", ATTR)
    await hass.async_block_till_done()
    assert len(calls) == 1


def simulated_reading(hass, key, kind, unit, name="Workshop", device_id=None):
    item = er.async_get(hass).async_get_or_create(
        "sensor",
        "esphome",
        key,
        suggested_object_id=key,
        original_device_class=kind,
        unit_of_measurement=unit,
        original_name=name,
        device_id=device_id,
    )
    attributes = {"friendly_name": name}
    if kind:
        attributes["device_class"] = kind
    if unit:
        attributes["unit_of_measurement"] = unit
    hass.states.async_set(item.entity_id, "20", attributes)
    return item, attributes


@pytest.mark.parametrize(
    ("key", "kind", "unit", "name"),
    [
        ("temperature", "temperature", "°C", "Room"),
        ("temperature_f", "temperature", "°F", "Room"),
        ("humidity", "humidity", "%", "Room"),
        ("pm1", "pm1", "µg/m³", "PM1"),
        ("pm25", "pm25", "μg/m³", "PM2.5"),
        ("pm10", "pm10", "µg/m³", "PM10"),
        ("voc", "volatile_organic_compounds", "µg/m³", "TVOC"),
        ("voc_mg", "volatile_organic_compounds", "mg/m³", "TVOC"),
        ("voc_ppb", "volatile_organic_compounds_parts", "ppb", "VOC"),
        ("voc_ppm", "volatile_organic_compounds_parts", "ppm", "VOC"),
        ("voc_index", None, None, "SEN55 VOC Index"),
        ("nox_index", None, None, "SEN55 NOx Index"),
    ],
)
async def test_metric_cycle(hass, indoor, key, kind, unit, name):
    climate, rule, calls, _ = indoor
    sensor, attributes = simulated_reading(hass, key, kind, unit, name)
    await hass.async_block_till_done()
    updated = {**rule, "source": sensor.id, "metric": key, "high": 25.5, "low": 18.5}
    with pytest.raises(AutomationError, match="unavailable"):
        await climate.save(
            sensor.id, {**updated, "metric": "co2", "low": 500, "high": 900}, 0, True
        )
    await climate.save(sensor.id, updated, 0, True)
    await hass.async_block_till_done()
    snapshot = next(
        s for s in climate.snapshot()["sensors"] if s["source"] == sensor.id
    )
    assert snapshot["metric"] == key
    assert snapshot["value"] == 20
    assert not calls
    hass.states.async_set(sensor.entity_id, "25.6", attributes)
    await hass.async_block_till_done()
    climate.pending[sensor.id] -= timedelta(minutes=6)
    climate.changed()
    await hass.async_block_till_done()
    assert [c.domain for c in calls] == ["script", "notify"]
    assert "CO₂" not in calls[1].data["message"]
    assert " · " not in calls[1].data["message"]
    assert "critical" not in str(calls[1].data)
    for value in ("24", "unknown", "19"):
        hass.states.async_set(sensor.entity_id, value, attributes)
        await hass.async_block_till_done()
        assert len(calls) == 2
    hass.states.async_set(sensor.entity_id, "18.5", attributes)
    await hass.async_block_till_done()
    assert len(calls) == 3 and calls[-1].data["entity_id"] == "script.restore"
    assert not climate.active


async def test_low_rule_negative_temperatures_and_unit_lock(hass, indoor):
    climate, rule, calls, _ = indoor
    sensor, attrs = simulated_reading(hass, "cold", "temperature", "°C")
    await hass.async_block_till_done()
    r = {
        **rule,
        "source": sensor.id,
        "metric": "temperature",
        "direction": "below",
        "low": -1.5,
        "high": 0,
    }
    await climate.save(sensor.id, r, 0, True)
    for v, pending in [
        ("-1.5", False),
        ("-2", True),
        ("unavailable", False),
        ("-3", True),
    ]:
        hass.states.async_set(sensor.entity_id, v, attrs)
        await hass.async_block_till_done()
        assert (sensor.id in climate.pending) == pending
    climate.pending[sensor.id] -= timedelta(minutes=6)
    hass.states.async_set(
        sensor.entity_id, "-4", {**attrs, "unit_of_measurement": "°F"}
    )
    await hass.async_block_till_done()
    assert not climate.pending and not calls
    hass.states.async_set(sensor.entity_id, "-4", attrs)
    await hass.async_block_till_done()
    climate.pending[sensor.id] -= timedelta(minutes=6)
    climate.changed()
    await hass.async_block_till_done()
    assert len(calls) == 2
    hass.states.async_set(sensor.entity_id, "0", {**attrs, "unit_of_measurement": "°F"})
    await hass.async_block_till_done()
    assert sensor.id in climate.active and len(calls) == 2
    hass.states.async_set(sensor.entity_id, "0", attrs)
    await hass.async_block_till_done()
    assert not climate.active and len(calls) == 3


async def test_unrelated_or_invalid_measurements(hass, indoor):
    climate, rule, calls, _ = indoor
    for i, (kind, unit, name) in enumerate(
        [
            ("carbon_monoxide", "ppm", "CO₂"),
            ("nitrogen_dioxide", "ppb", "NOx index"),
            (None, None, "NOx"),
            (None, None, "AQI"),
            (None, "ppm", "VOC Index"),
            ("battery", "%", "Humidity"),
            ("humidity", "°C", "Room"),
            ("temperature", "K", "Room"),
            ("volatile_organic_compounds", "ppb", "VOC"),
        ]
    ):
        s, _ = simulated_reading(hass, str(i), kind, unit, name)
        assert reading(hass, s, dt_util.utcnow(), "nox_index") is None
    h, attrs = simulated_reading(hass, "h", "humidity", "%")
    await hass.async_block_till_done()
    climate.watch()
    assert {s["metric"] for s in climate.snapshot()["sensors"]} == {"humidity", "co2"}
    for value in ("101", "NaN", "-1", "inf"):
        hass.states.async_set(h.entity_id, value, attrs)
        assert reading(hass, h, dt_util.utcnow(), "humidity") is None
    hass.states.async_set(h.entity_id, "0", attrs)
    assert reading(hass, h, dt_util.utcnow(), "humidity") == 0
    for patch_data in (
        {"low": False},
        {"high": 101},
        {"low": float("nan")},
        {"direction": "wrong"},
        {"high": 20},
        {"low": -1},
    ):
        with pytest.raises(AutomationError, match="invalid"):
            await climate.save(
                h.id,
                {
                    **rule,
                    "source": h.id,
                    "metric": "humidity",
                    "low": 20,
                    "high": 75,
                    **patch_data,
                },
                0,
                True,
            )
    assert not calls


async def test_climate_location_battery_and_friendly_names(hass, indoor):
    climate, _, calls, _ = indoor
    floor = fr.async_get(hass).async_create("Upstairs", level=1)
    room = ar.async_get(hass).async_create("Office", floor_id=floor.floor_id)
    owner = MockConfigEntry(domain="esphome")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("esphome", "environment")},
        name="SEN55",
    )
    dr.async_get(hass).async_update_device(
        device.id, area_id=room.id, name_by_user="Workshop monitor"
    )
    s, _ = simulated_reading(hass, "office", "temperature", "°C", device_id=device.id)
    simulated_reading(hass, "power", "battery", "%", device_id=device.id)
    await hass.async_block_till_done()
    climate.watch()
    snapshot = next(i for i in climate.snapshot()["sensors"] if i["source"] == s.id)
    assert (
        snapshot["name"],
        snapshot["area"],
        snapshot["floor"]["name"],
        snapshot["battery"],
    ) == ("Workshop monitor", "Office", "Upstairs", 20)
    MockConfigEntry(domain="mobile_app", data={"device_name": "Simulated"}).add_to_hass(
        hass
    )
    assert {"service": PHONE, "name": "Simulated"} in recipients(hass)
    assert not calls


async def test_read_legacy_beta1_without_activating_actions(hass, indoor):
    climate, rule, calls, sensor = indoor
    old = {**rule, "enabled": False}
    await climate.store.async_save(
        {"revision": 3, "rules": {sensor.id: old}, "active": {}}
    )
    entry = climate.panel.entry
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    climate = entry.runtime_data.panel.climate
    assert not climate.error and climate.rules[sensor.id]["direction"] == "above"
    await rise(hass, climate, sensor)
    assert not calls and not climate.panel.groups.groups
