"""Indoor climate runs only against simulated entities, scripts and notify services."""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from homeassistant.components.fan import FanEntityFeature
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


@pytest.mark.parametrize("visible", [True, False])
async def test_cycle(hass, indoor, visible):
    climate, rule, calls, sensor = indoor
    assert climate.snapshot()["sensors"][0]["value"] == 800
    await climate.save(sensor.id, rule, 0, True)
    await climate.set_home_visibility(sensor.id, visible)
    assert not calls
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


def equipment(hass, rule, calls, domain="fan", behavior="echo", initial="off"):
    reg = er.async_get(hass)
    kind = "dehumidifier" if domain == "humidifier" else None
    e = reg.async_get_or_create(domain, "simulated", "air", original_device_class=kind)
    attrs = {"friendly_name": "Studio"}
    if domain == "fan":
        attrs["supported_features"] = int(
            FanEntityFeature.TURN_ON | FanEntityFeature.TURN_OFF
        )
    if kind:
        attrs["device_class"] = kind
    if domain == "climate":
        attrs["hvac_modes"] = ["off", "cool", "fan_only"]
    hass.states.async_set(e.entity_id, initial, attrs)

    async def control(call):
        calls.append(call)
        if behavior == "fail":
            raise ValueError
        if behavior == "timeout":
            raise TimeoutError
        if behavior == "silent":
            return
        value = call.data.get("hvac_mode") or call.service.removeprefix("turn_")
        hass.states.async_set(
            e.entity_id,
            value,
            attrs,
            context=call.context if behavior == "echo" else None,
        )

    for service in (
        ("set_hvac_mode",) if domain == "climate" else ("turn_on", "turn_off")
    ):
        hass.services.async_register(domain, service, control)
    target = dict(
        id=e.entity_id,
        identity=e.id,
        device=e.id,
        action="cool" if domain == "climate" else "on",
        after="restore",
    )
    rule.update(start=None, recovery=None, phones=[], device=target)
    return e, attrs


async def clear_reading(hass, sensor):
    hass.states.async_set(sensor.entity_id, "900", ATTR)
    await hass.async_block_till_done()


@pytest.mark.parametrize(
    ("domain", "initial"),
    [("fan", "off"), ("humidifier", "off"), ("climate", "fan_only")],
)
async def test_direct_cycle(hass, indoor, domain, initial):
    c, r, calls, s = indoor
    device, _ = equipment(hass, r, calls, domain, initial=initial)
    c.watch()
    assert c.snapshot()["equipment"][0]["id"] == device.entity_id
    with pytest.raises(AutomationError, match="climate_confirm"):
        await c.save(s.id, r, 0, False)
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    assert c.devices.owns(s.id)
    assert c.devices.last[s.id]["result"] == "confirmed"
    assert hass.states.get(device.entity_id).state == r["device"]["action"]
    await clear_reading(hass, s)
    assert hass.states.get(device.entity_id).state == initial
    assert len(calls) == 2 and not c.devices.requests
    assert [
        row["result"]
        for row in c.panel.activity.rows
        if row["target"] == device.entity_id
    ] == ["climate_sent", "climate_confirmed"] * 2
    assert c.devices.last[s.id]["recovery"]


@pytest.mark.parametrize(
    ("behavior", "result"),
    [
        ("fail", "failed"),
        ("timeout", "unconfirmed"),
        ("silent", "sent"),
        ("foreign", "unconfirmed"),
    ],
)
async def test_no_blind_restore(hass, indoor, behavior, result):
    c, r, calls, s = indoor
    equipment(hass, r, calls, behavior=behavior)
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    assert c.devices.last[s.id]["result"] == result
    assert not c.devices.owns(s.id)
    await clear_reading(hass, s)
    assert len(calls) == 1 and not c.devices.requests


async def test_direct_expiry(hass, indoor, freezer):
    c, r, calls, s = indoor
    e, attrs = equipment(hass, r, calls, behavior="silent")
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    freezer.tick(timedelta(seconds=21))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert c.devices.last[s.id]["result"] == "unconfirmed"
    hass.states.async_set(e.entity_id, "on", attrs, context=calls[0].context)
    await clear_reading(hass, s)
    assert len(calls) == 1


@pytest.mark.parametrize(
    "reason",
    [
        "manual",
        "gap",
        "already",
        "disable",
        "restart",
        "alarm",
        "leave",
        "delayed",
        "delete",
    ],
)
async def test_direct_preserves_interventions(hass, indoor, reason):
    c, r, calls, s = indoor
    e, attrs = equipment(
        hass,
        r,
        calls,
        initial="on" if reason == "already" else "off",
        behavior="silent" if reason == "delayed" else "echo",
    )
    if reason == "leave":
        r["device"]["after"] = "leave"
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    if reason == "delayed":
        hass.states.async_set(e.entity_id, "on", attrs, context=calls[0].context)
        await hass.async_block_till_done()
        assert c.devices.owns(s.id)
    if reason in ("manual", "gap", "delayed"):
        if reason == "gap":
            hass.states.async_set(e.entity_id, "unavailable")
        else:
            hass.states.async_set(e.entity_id, "on", {**attrs, "percentage": 55})
        hass.states.async_set(e.entity_id, "on", attrs)
        await hass.async_block_till_done()
        assert c.devices.last[s.id]["result"] == "override"
    if reason == "disable":
        await c.save(s.id, {**r, "enabled": False}, 1, False)
    if reason == "delete":
        await c.save(s.id, None, 1, True)
    if reason == "restart":
        entry = c.panel.entry
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        c = entry.runtime_data.panel.climate
        assert not c.error and not c.devices.owns(s.id)
    with patch.object(c, "_alarm_active", return_value=reason == "alarm"):
        await clear_reading(hass, s)
    assert len(calls) == (0 if reason == "already" else 1)
    assert not c.devices.requests


async def test_direct_guards(hass, indoor):
    c, r, calls, s = indoor
    e, attrs = equipment(hass, r, calls)
    for diff in (
        {"action": "turn_on"},
        {"device": "other"},
        {"id": "switch.kettle"},
        {"identity": "forged"},
        {"after": "toggle"},
        {"service": "lock.unlock"},
    ):
        with pytest.raises(AutomationError):
            await c.save(s.id, {**r, "device": {**r["device"], **diff}}, 0, True)
    with pytest.raises(AutomationError):
        await c.save(
            s.id, {**r, "start": {"id": "script.vent", "identity": "bad"}}, 0, True
        )
    await c.save(s.id, r, 0, True)
    other = er.async_get(hass).async_get_or_create(
        "sensor",
        "simulated",
        "other",
        original_device_class="carbon_dioxide",
        unit_of_measurement="ppm",
    )
    hass.states.async_set(other.entity_id, "710", ATTR)
    with pytest.raises(AutomationError, match="climate_busy"):
        await c.save(other.id, {**r, "source": other.id}, 1, True)
    await c.save(other.id, {**r, "source": other.id, "enabled": False}, 1, False)
    with patch.object(c, "_alarm_active", return_value=True):
        await rise(hass, c, s)
    assert not calls
    assert c.devices.last[s.id]["result"] == "paused"
    await clear_reading(hass, s)
    hass.states.async_set(e.entity_id, "unavailable", attrs)
    await rise(hass, c, s)
    assert not calls and c._missing(r) == [e.entity_id]


@pytest.mark.parametrize("domain", ["fan", "climate", "humidifier", "switch"])
async def test_no_unknown_load_or_missing_features(hass, indoor, domain):
    c, r, calls, s = indoor
    e, attrs = equipment(hass, r, calls, domain)
    attrs.update(
        supported_features=int(FanEntityFeature.TURN_OFF),
        hvac_modes=["heat", "off"],
        device_class="humidifier",
    )
    hass.states.async_set(e.entity_id, "off", attrs)
    c.watch()
    assert c.snapshot()["equipment"] == []
    with pytest.raises(AutomationError, match="climate_unavailable"):
        await c.save(s.id, r, 0, True)
    await hass.async_block_till_done()
    assert not calls


async def test_direct_monitor_only_and_draft_preservation(hass, indoor):
    c, r, calls, s = indoor
    equipment(hass, r, calls)
    await c.save(s.id, {**r, "enabled": False}, 0, False)
    await rise(hass, c, s)
    await clear_reading(hass, s)
    assert c.rules[s.id]["device"] == r["device"]
    assert not c.devices.requests and not calls
    assert not c.panel.groups.groups


async def test_direct_preserves_phone_notifications(hass, indoor):
    c, r, calls, s = indoor
    phone = r["phones"]
    equipment(hass, r, calls, behavior="fail")
    r["phones"] = phone
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    assert [call.domain for call in calls] == ["fan", "notify"]
    await clear_reading(hass, s)
    assert len(calls) == 2


class TestRecorder:
    @pytest.fixture(autouse=True)
    def auto_enable_custom_integrations(
        self, recorder_mock, enable_custom_integrations
    ):
        """Configure the in-memory database before creating the HA fixture."""

    async def test_history_in_memory_recorder(self, hass, indoor, hass_ws_client):
        from homeassistant.components.recorder import get_instance

        climate, _, calls, sensor = indoor
        for value in ("1000", "unavailable", "1200"):
            hass.states.async_set(sensor.entity_id, value, ATTR)
            await hass.async_block_till_done()
        await get_instance(hass).async_block_till_done()
        client = await hass_ws_client(hass)
        for i, hours in enumerate((24, 168, 720), 1):
            await client.send_json(
                dict(
                    id=i,
                    type="alarmmesh/climate_history",
                    source=sensor.id,
                    hours=hours,
                )
            )
            response = await client.receive_json()
            assert response["success"], response
            result = response["result"]
            assert result["status"] == "ok", result
            assert result["maximum"] == 1200
            assert result["daily"][-1]["maximum"] == 1200
            assert all(
                day["minimum"] <= day["average"] <= day["maximum"] and day["count"] >= 1
                for day in result["daily"]
            )
            assert result["points"][-1][2]
            assert result["end"] - result["start"] == hours * 3600000
        assert not calls and not climate.rules


async def test_history_access(hass, indoor, hass_ws_client):
    _, _, calls, sensor = indoor
    user = await hass.auth.async_create_user("Reader", group_ids=["system-users"])
    refresh = await hass.auth.async_create_refresh_token(
        user, client_id="https://example.com"
    )
    reader = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    admin = await hass_ws_client(hass)
    for i, (client, key, hours) in enumerate(
        (
            (reader, sensor.id, 24),
            (admin, sensor.entity_id, 24),
            (admin, sensor.id, 365),
        ),
        1,
    ):
        await client.send_json(
            dict(id=i, type="alarmmesh/climate_history", source=key, hours=hours)
        )
        assert not (await client.receive_json())["success"]
    assert not calls


async def test_history_requests_without_recorder(hass, indoor):
    from custom_components.alarmmesh.climate_history import history_for

    climate, _, calls, sensor = indoor
    record = climate.panel.activity.record
    for result in ("climate_sent", "climate_confirmed", "climate_skipped"):
        record("climate", "co2_device", result, source=sensor.entity_id)
    record("climate", "co2_phone", "accepted", source="sensor.other")
    record(
        "climate",
        "co2_phone",
        "accepted",
        source=sensor.entity_id,
        observed_at=(dt_util.utcnow() - timedelta(days=2)).isoformat(),
    )
    day = await history_for(climate, sensor.id, 24)
    assert day["status"] == "disabled"
    assert [r["result"] for r in day["events"]] == ["climate_sent"]
    week = await history_for(climate, sensor.id, 168)
    assert len(week["events"]) == 2 and not calls
    for _ in range(110):
        record("climate", "co2_phone", "accepted", source=sensor.entity_id)
    limited = await history_for(climate, sensor.id, 24)
    assert limited["limited"] and len(limited["events"]) == 100
    assert all(event["kind"] == "co2_phone" for event in limited["events"])


def test_history_preserves_extrema_and_rejects_bad_units():
    from homeassistant.core import State

    from custom_components.alarmmesh.climate_history import _series

    start = dt_util.utcnow() - timedelta(days=1)
    key = "sensor.sim"
    data = [
        State(key, str(500 + i % 100), ATTR, last_updated=start + timedelta(seconds=i))
        for i in range(6000)
    ]
    data.extend(
        State(key, "4000", attrs, last_updated=start + timedelta(hours=3))
        for attrs in (
            {**ATTR, "restored": True},
            {**ATTR, "unit_of_measurement": "ppb"},
            {**ATTR, "device_class": "temperature"},
        )
    )
    with patch(
        "homeassistant.components.recorder.history.get_significant_states",
        return_value={key: data},
    ):
        result = _series(None, key, "co2", start, start + timedelta(days=1))
    assert result["count"] == 6000
    assert sum(day["count"] for day in result["daily"]) == 6000
    assert result["daily"][0]["minimum"] == 500
    assert len(result["points"]) <= 40
    assert (result["minimum"], result["maximum"], result["average"]) == (
        500,
        599,
        549.5,
    )


async def test_visibility_only_changes_alarmmesh_display(hass, indoor, hass_ws_client):
    climate, rule, calls, sensor = indoor
    await climate.save(sensor.id, rule, 0, True)
    await hass.async_block_till_done()
    original = climate.snapshot()
    assert original["sensors"][0]["home_visible"] is True
    reading = hass.states.get(sensor.entity_id)
    admin = await hass_ws_client(hass)
    message = {
        "type": "alarmmesh/climate_visibility",
        "source": sensor.id,
        "visible": False,
    }
    await admin.send_json(dict(message, id=1))
    assert (await admin.receive_json())["success"]
    await hass.async_block_till_done()
    original["sensors"][0]["home_visible"] = False
    assert climate.snapshot() == original
    assert hass.states.get(sensor.entity_id) is reading
    assert er.async_get(hass).async_get(sensor.entity_id) == sensor
    assert not calls
    entry = climate.panel.entry
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    fresh = entry.runtime_data.panel.climate
    assert fresh.snapshot()["sensors"][0]["home_visible"] is False
    assert fresh.rules == climate.rules
    await admin.send_json(dict(message, id=2, visible=True))
    assert (await admin.receive_json())["success"]
    assert fresh.snapshot()["sensors"][0]["home_visible"] is True
    assert not calls


async def test_visibility_rejects_non_admin_invalid_and_failed_writes(
    hass, indoor, hass_ws_client
):
    climate, _, calls, sensor = indoor
    user = await hass.auth.async_create_user("Observer", group_ids=["system-users"])
    refresh = await hass.auth.async_create_refresh_token(
        user, client_id="https://example.com"
    )
    reader = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    admin = await hass_ws_client(hass)
    msg = {
        "type": "alarmmesh/climate_visibility",
        "source": sensor.id,
        "visible": False,
    }
    for i, (client, overrides) in enumerate(
        [
            (reader, {}),
            (admin, {"source": sensor.entity_id}),
            (admin, {"visible": "false"}),
        ],
        1,
    ):
        await client.send_json(dict(msg, id=i, **overrides))
        assert not (await client.receive_json())["success"]
    with patch.object(climate.visibility_store, "async_save", side_effect=OSError):
        with pytest.raises(AutomationError, match="climate_visibility_storage"):
            await climate.set_home_visibility(sensor.id, False)
    assert not climate.hidden_on_home and not climate.error and not calls
    assert climate.snapshot()["sensors"][0]["home_visible"] is True
    with patch.object(
        climate.visibility_store, "async_load", return_value={"bad": "invalid"}
    ):
        await climate.load_visibility()
    assert climate.visibility_error and not climate.error
    assert climate.snapshot()["sensors"][0]["value"] == 800


@pytest.mark.parametrize("initial", ["off", "cool", "heat", "fan_only"])
@pytest.mark.parametrize(
    "scenario", ["cycle", "manual", "alarm", "silent", "stay_off", "delayed"]
)
async def test_ac_fan_modes(hass, indoor, initial, scenario):
    from homeassistant.components.climate import ClimateEntityFeature

    c, r, calls, s = indoor
    e, attrs = equipment(hass, r, calls, "climate", initial=initial)
    attrs.update(
        hvac_modes=["cool", "heat", "fan_only", "off"],
        fan_modes=["low", "medium", "high"],
        fan_mode="medium",
        supported_features=int(ClimateEntityFeature.FAN_MODE),
    )
    hass.states.async_set(e.entity_id, initial, attrs)

    async def ac(call):
        calls.append(call)
        if scenario == "silent":
            return
        state = hass.states.get(e.entity_id)
        if scenario == "delayed" and call.data.get("hvac_mode") == "fan_only":
            hass.loop.call_later(
                0.05,
                lambda: hass.states.async_set(
                    e.entity_id, "fan_only", attrs, context=call.context
                ),
            )
            return
        if call.service == "set_fan_mode":
            attrs.update(fan_mode=call.data["fan_mode"])
        hass.states.async_set(
            e.entity_id,
            call.data.get("hvac_mode", state.state),
            attrs,
            context=call.context,
        )
        if scenario == "alarm":
            c.panel.co.status["simulated"] = "on"

    for service in ("set_hvac_mode", "set_fan_mode"):
        hass.services.async_register("climate", service, ac)
    c.watch()
    assert c.snapshot()["equipment"][0]["fan_only"]
    target = r["device"]
    target.update(action="fan_mode", speed="high")
    if scenario != "stay_off":
        target.update(start_speed="low")
    for bad in [
        {"speed": "turbo"},
        {"start_speed": "invalid"},
        {"action": "cool"},
        {"speed": 20},
    ]:
        with pytest.raises(AutomationError):
            await c.save(s.id, {**r, "device": {**target, **bad}}, 0, True)
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    if initial == "off" and scenario == "stay_off":
        assert not calls
        return
    if scenario in ("silent", "alarm"):
        assert len(calls) == 1
        await clear_reading(hass, s)
        assert len(calls) == 1
        return
    assert [call.service for call in calls] == (
        ["set_hvac_mode", "set_fan_mode"] if initial == "off" else ["set_fan_mode"]
    )
    assert hass.states.get(e.entity_id).state == (
        "fan_only" if initial == "off" else initial
    )
    assert attrs["fan_mode"] == ("low" if initial == "off" else "high")
    assert c.devices.owns(s.id)
    before = len(calls)
    if scenario == "manual":
        hass.states.async_set(
            e.entity_id,
            hass.states.get(e.entity_id).state,
            {**attrs, "temperature": 26},
        )
        await hass.async_block_till_done()
    await clear_reading(hass, s)
    if scenario == "manual":
        assert len(calls) == before
    else:
        assert len(calls) == before + 1
        assert hass.states.get(e.entity_id).state == initial
        if initial != "off":
            assert attrs["fan_mode"] == "medium"


@pytest.mark.parametrize("initial", ["off", "on"])
async def test_fan_speed_percentage(hass, indoor, initial):
    c, r, calls, s = indoor
    e, attrs = equipment(hass, r, calls, initial=initial)
    attrs.update(percentage=25 if initial == "on" else 0)
    attrs["supported_features"] |= int(FanEntityFeature.SET_SPEED)
    hass.states.async_set(e.entity_id, initial, attrs)

    async def fan(call):
        calls.append(call)
        attrs["percentage"] = call.data.get("percentage", 0)
        hass.states.async_set(
            e.entity_id,
            "off" if call.service == "turn_off" else "on",
            attrs,
            context=call.context,
        )

    for service in ("turn_off", "turn_on", "set_percentage"):
        hass.services.async_register("fan", service, fan)
    r["device"].update(action="percentage", speed=75)
    for value in (0, 101, "75", True):
        with pytest.raises(AutomationError):
            await c.save(
                s.id, {**r, "device": {**r["device"], "speed": value}}, 0, True
            )
    await c.save(s.id, r, 0, True)
    await rise(hass, c, s)
    assert c.devices.owns(s.id)
    assert attrs["percentage"] == 75
    await clear_reading(hass, s)
    assert hass.states.get(e.entity_id).state == initial
    assert attrs["percentage"] == (25 if initial == "on" else 0)
    assert len(calls) == 2


async def test_batch_visibility_atomic(hass, indoor):
    climate, _, calls, sensor = indoor
    original = hass.states.get(sensor.entity_id)
    with pytest.raises(AutomationError, match="climate_missing"):
        await climate.set_home_visibility([sensor.id, "gone"], False)
    assert not climate.hidden_on_home
    await climate.set_home_visibility([sensor.id, sensor.id], False)
    assert climate.hidden_on_home == {sensor.id}
    await climate.set_home_visibility([sensor.id], True)
    assert (
        not climate.hidden_on_home
        and not calls
        and hass.states.get(sensor.entity_id) == original
    )


async def test_private_layout_conflict_and_reset(hass, indoor):
    climate, _, calls, sensor = indoor
    initial = hass.states.get(sensor.entity_id)
    layout = {
        "names": {sensor.id: "Desk"},
        "order": [sensor.id],
        "favorites": [sensor.id],
        "first": "humidity",
    }
    assert (await climate.display_layout("a", layout, 0))["revision"] == 1
    assert (await climate.display_layout("b")) == {"revision": 0, "layout": {}}
    with pytest.raises(AutomationError, match="display_changed"):
        await climate.display_layout("a", {}, 0)
    assert (await climate.display_layout("a"))["layout"] == layout
    assert (await climate.display_layout("a", {}, 1))["layout"] == {}
    assert (
        not calls
        and not climate.hidden_on_home
        and hass.states.get(sensor.entity_id) == initial
    )


async def test_theme_opt_in_is_private_and_revision_checked(
    hass, indoor, hass_ws_client
):
    climate, _, calls, _ = indoor
    client = await hass_ws_client(hass)
    for i, payload in enumerate(
        [{}, {"theme": "dune", "revision": 0}, {}, {"theme": "classic", "revision": 0}],
        1,
    ):
        await client.send_json(dict(id=i, type="alarmmesh/appearance", **payload))
        answer = await client.receive_json()
        if i == 4:
            assert not answer["success"]
        else:
            assert answer["result"] == (
                {"revision": 0, "theme": None}
                if i == 1
                else {"revision": 1, "theme": "dune"}
            )
    assert not calls and not climate.rules
    assert (await climate.display_layout("theme:another"))["layout"] == {}


def test_alarm_start_plan_ignores_disabled_and_freezes_targets():
    from types import SimpleNamespace

    from custom_components.alarmmesh.effects import IncidentEffects

    group = dict(
        id="g",
        members=["a", "b"],
        linking=dict(enabled=True, bindings=[dict(source="b", target="siren.b")]),
        actions=dict(enabled=True, start=[dict(entity_id="script.start")]),
    )
    value = dict(
        enabled=True,
        recipients=[
            dict(enabled=True, service="phone_a"),
            dict(enabled=False, service="phone_b"),
        ],
    )
    obj = SimpleNamespace(
        settings=SimpleNamespace(value=value), groups=SimpleNamespace(groups=[group])
    )
    plan = IncidentEffects.expected_route(obj, "a")
    group["linking"]["enabled"] = False
    value["enabled"] = False
    assert plan == [
        ["phone", "phone_a", ""],
        ["script", "script.start", "g"],
        ["siren", "siren.b", ""],
    ]
    assert IncidentEffects.expected_route(obj, "a") == [["script", "script.start", "g"]]
