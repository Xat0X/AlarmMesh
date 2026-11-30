"""Indoor leak incidents using only synthetic Home Assistant devices and phones."""

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.config_entries import SOURCE_USER
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.config_flow import _selection
from custom_components.alarmmesh.device_reports import report_context
from custom_components.alarmmesh.runtime import is_water_leak_source

DOMAIN = "alarmmesh"
SMOKE = "binary_sensor.simulated_smoke"


@pytest.fixture
def devices(hass):
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)

    def make(key, model, prop, cls, vendor="Aqara"):
        device = dr.async_get(hass).async_get_or_create(
            config_entry_id=owner.entry_id,
            identifiers={("mqtt", "zigbee2mqtt_" + key)},
            manufacturer=vendor,
            model=model,
            name=key,
        )
        return er.async_get(hass).async_get_or_create(
            "binary_sensor",
            "mqtt",
            f"{key}_{prop}_simulation",
            config_entry=owner,
            device_id=device.id,
            original_device_class=cls,
            suggested_object_id=key + "_" + prop,
        )

    return make


async def setup_entry(hass, options):
    form = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(form["flow_id"], options)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    return result["result"]


@pytest.mark.parametrize("notify", [True, False])
async def test_water_only_offline_reload_recurrence(hass, devices, notify):
    leak = devices("leak01", "Water leak sensor (SJCGQ11LM)", "water_leak", "moisture")
    hass.states.async_set(leak.entity_id, "off", {"friendly_name": "Laundry sensor"})
    calls = []

    async def receive(call):
        calls.append(call.data)

    target = "mobile_app_simulated_water"
    hass.services.async_register("notify", target, receive)
    entry = await setup_entry(
        hass,
        {"water_sources": [leak.entity_id], "water_phones": [target] if notify else []},
    )
    panel = entry.runtime_data.panel
    assert panel.water.snapshot()["sources"][0]["state"] == "off"
    assert (
        not panel.water.rows
        and not panel.groups.groups
        and not panel.effects.settings.value["enabled"]
    )
    _, profile, features = report_context(panel, "water", leak.id)
    assert (profile["model"], profile["provider"], features) == (
        "SJCGQ11LM",
        "zigbee2mqtt",
        ["water_alarm", "water_clear"],
    )
    for state in ("on", "unknown", "unavailable"):
        hass.states.async_set(
            leak.entity_id, state, {"friendly_name": "Laundry sensor"}
        )
        await hass.async_block_till_done()
        assert panel.water.rows[0]["status"] == "active"
    ident = panel.water.rows[0]["id"]
    assert ident.startswith("water-")
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel
    for state in ("off", "on"):
        hass.states.async_set(leak.entity_id, state, {"restored": True})
        await hass.async_block_till_done()
        assert panel.water.rows[0]["status"] == "active"
    hass.states.async_set(leak.entity_id, "on", {"friendly_name": "Laundry sensor"})
    await hass.async_block_till_done()
    assert [row["id"] for row in panel.water.rows] == [ident]
    assert len(calls) == int(notify)
    if notify:
        assert "Water leak reported" in calls[0]["title"]
        assert "Laundry sensor" in calls[0]["message"]
        assert calls[0]["data"] == {
            "url": "/alarmmesh?incident=" + ident,
            "clickAction": "/alarmmesh?incident=" + ident,
        }
    hass.states.async_set(leak.entity_id, "off")
    await hass.async_block_till_done()
    assert panel.water.rows[0]["status"] == "cleared"
    hass.states.async_set(leak.entity_id, "on")
    await hass.async_block_till_done()
    assert len(panel.water.rows) == 2 and panel.water.rows[0]["id"] != ident
    assert (
        len(calls) == 2 * int(notify) and not panel.co.rows and not panel.linking.active
    )


async def test_concurrent_leaks_smoke_and_co_have_independent_recipients_and_clearance(
    hass, devices
):
    leaks = [
        devices(key, "SJCGQ11LM", "water_leak", "moisture")
        for key in ("sink", "washer")
    ]
    co = devices("garage", "E12", "carbon_monoxide", "carbon_monoxide", "Nous")
    hass.states.async_set(SMOKE, "off", {"device_class": "smoke"})
    calls = []

    async def receive(call):
        calls.append((call.service, call.data["title"]))

    for kind in ("co", "water"):
        hass.services.async_register("notify", "mobile_app_sim_" + kind, receive)
    entry = await setup_entry(
        hass,
        {
            "source_entity_ids": [SMOKE],
            "co_sources": [co.entity_id],
            "water_sources": [e.entity_id for e in leaks],
            "co_phones": ["mobile_app_sim_co"],
            "water_phones": ["mobile_app_sim_water"],
        },
    )
    panel = entry.runtime_data.panel
    hass.states.async_set(SMOKE, "on", {"device_class": "smoke"})
    for e in [co, *leaks]:
        hass.states.async_set(e.entity_id, "on")
    await hass.async_block_till_done()
    assert len(calls) == 3
    assert (
        sorted(service for service, title in calls if "Water leak" in title)
        == ["mobile_app_sim_water"] * 2
    )
    assert any(
        service == "mobile_app_sim_co" and "Carbon monoxide" in title
        for service, title in calls
    )
    hass.states.async_set(leaks[0].entity_id, "off")
    await hass.async_block_till_done()
    assert {r["source"]: r["status"] for r in panel.water.rows} == {
        leaks[0].id: "cleared",
        leaks[1].id: "active",
    }
    assert panel.co.rows[0]["status"] == "active" and panel.linking.active == {SMOKE}
    assert not panel.effects.settings.value["enabled"] and not panel.groups.groups


async def test_water_picker_rejects_auxiliary_entities_and_overrides(hass, devices):
    wet = devices("real", "SJCGQ11LM", "water_leak", "moisture")
    for e in (
        devices("battery", "SJCGQ11LM", "battery_low", "moisture"),
        devices("unknown", "Unknown", "water_leak", "moisture"),
        devices("lookalike", "SJCGQ11LM", "water_leak", "moisture", "Other"),
        devices("wrongclass", "SJCGQ11LM", "water_leak", "problem"),
    ):
        assert not is_water_leak_source(hass, e)
        assert _selection(hass, {"water_sources": [e.entity_id]})[1]
    er.async_get(hass).async_update_entity(wet.entity_id, device_class="smoke")
    hass.states.async_set(wet.entity_id, "on", {"device_class": "smoke"})
    assert _selection(hass, {"source_entity_ids": [wet.entity_id]})[1]
    assert _selection(hass, {"co_sources": [wet.entity_id]})[1]
    assert not _selection(hass, {"water_sources": [wet.entity_id]})[1]


@pytest.mark.parametrize("platform", ["ios", "android"])
@pytest.mark.parametrize("household", [True, False], ids=["household", "incident"])
async def test_two_phone_alarms(hass, devices, tmp_path, platform, household):
    """Export the actual local phone links and HA readings for phone-width replay."""
    from test_incident_features import settle
    from test_phone_profiles import phone

    from homeassistant.helpers import area_registry as ar
    from homeassistant.helpers.json import json_bytes

    smoke = devices("landing", "HS1SA-E-PLUS", "smoke", "smoke", vendor="Heiman")
    water = devices("washer", "SJCGQ11LM", "water_leak", "moisture")
    inputs = {"smoke": smoke.entity_id, "water": water.entity_id}
    for entity, area, name, cls in (
        (smoke, "Nachthal", "Plafondmelder", "smoke"),
        (water, "Wasplaats", "Wasmachine", "moisture"),
    ):
        room = ar.async_get(hass).async_get_or_create(area)
        dr.async_get(hass).async_update_device(entity.device_id, area_id=room.id)
        hass.states.async_set(
            entity.entity_id, "off", {"friendly_name": name, "device_class": cls}
        )

    delivered = []
    target = "mobile_app_simulation_family"

    async def receive(call):
        delivered.append(dict(call.data))

    hass.services.async_register("notify", target, receive)
    profile, _ = phone(hass, target, platform)
    dashboard = "/dashboard-family/alarms"
    options = {
        "source_entity_ids": [smoke.entity_id],
        "water_sources": [water.entity_id],
        "water_phones": [target],
    }
    if household:
        options.update(phone_dashboard=dashboard, private_alerts=True)
    entry = await setup_entry(hass, options)
    panel = entry.runtime_data.panel
    assert not panel.groups.groups and not panel.effects.settings.value["enabled"]
    await panel.effects.settings.save(
        {
            "enabled": True,
            "recovery": False,
            "recipients": [{"service": target, "enabled": True, "profile": profile}],
        },
        0,
        True,
    )

    def reading(entity, state):
        hass.states.async_set(entity, state, hass.states.get(entity).attributes)

    def capture():
        return {
            "panel": panel.snapshot(),
            "states": {key: hass.states.get(key).as_dict() for key in inputs.values()},
        }

    for entity in inputs.values():
        reading(entity, "on")
    await settle(hass, entry)
    assert len(delivered) == 2
    ids = {
        "smoke": panel.effects.episodes["notifications"]["id"],
        "water": panel.water.rows[0]["id"],
    }
    assert len(set(ids.values())) == 2
    links = {}
    for kind, prefix in (("smoke", "Smoke"), ("water", "Water")):
        (message,) = [row for row in delivered if prefix in row["title"]]
        link = message["data"]["url" if platform == "ios" else "clickAction"]
        assert link == (dashboard if household else "/alarmmesh?incident=" + ids[kind])
        links[kind] = link
        if household:
            assert not any(
                word in (message["title"] + message["message"])
                for word in ("Nachthal", "Plafondmelder", "Wasplaats", "Wasmachine")
            )
    active = capture()
    reading(water.entity_id, "off")
    await settle(hass, entry)
    assert panel.water.rows[0]["status"] == "cleared"
    assert panel.linking.active == {smoke.entity_id}
    assert not panel.linking.snapshot()["targets"] and len(delivered) == 2
    audience = "household" if household else "incident"
    (tmp_path / f"family-{platform}-{audience}.json").write_bytes(
        json_bytes(
            {"links": links, "inputs": inputs, "active": active, "dry": capture()}
        )
    )
