"""CO2 runs only against simulated entities, scripts and notify services."""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.alarmmesh.automation import AutomationError, script_target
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
    assert climate.rules[sensor.id] == rule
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
