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
    from custom_components.alarmmesh.hazards import DEFAULT_URGENT, PHONES
    from custom_components.alarmmesh.panel import save_hazard_routing

    sources = {
        k: v
        for k, v in options.items()
        if k.endswith("_sources")
        or k
        in (
            "source_entity_ids",
            "confirm_water",
            "confirm_heat_move",
            "confirm_level_contact",
        )
    }
    form = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(form["flow_id"], sources)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    entry = result["result"]
    edits = [
        {"operation": "defaults", "kind": kind, "phones": options[field]}
        for kind, field in PHONES.items()
        if field in options
    ]
    if any(k in options for k in ("phone_dashboard", "urgent_kinds", "private_alerts")):
        edits.append(
            {
                "operation": "preferences",
                "phone_dashboard": options.get("phone_dashboard", ""),
                "urgent_kinds": options.get("urgent_kinds", list(DEFAULT_URGENT)),
                "private_alerts": options.get("private_alerts", False),
            }
        )
    for revision, edit in enumerate(edits):
        save_hazard_routing(hass, entry, {**edit, "revision": revision})
    return entry


async def test_group_water_sound_override_overlap_and_inheritance(hass, devices):
    from test_phone_profiles import phone

    from custom_components.alarmmesh.panel import save_hazard_routing

    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    target = "mobile_app_fixture"
    delivered = []

    async def receive(call):
        delivered.append(call.data["data"])

    hass.services.async_register("notify", target, receive)
    profile, _ = phone(hass, target, "ios")
    voice = "US-EN-Alexa-Water-Detected-Generic.wav"
    hass.states.async_set(leak.entity_id, "off")
    entry = await setup_entry(
        hass, {"water_sources": [leak.entity_id], "water_phones": [target]}
    )

    async def alarm():
        count = len(delivered)
        hass.states.async_set(leak.entity_id, "on")
        await hass.async_block_till_done()
        hass.states.async_set(leak.entity_id, "off")
        await hass.async_block_till_done()
        assert len(delivered) == count + 1
        return delivered[-1].get("push", {}).get("sound")

    def save(operation, **fields):
        save_hazard_routing(
            hass,
            entry,
            {
                "revision": entry.options["routing_revision"],
                "kind": "water",
                "operation": operation,
                **fields,
            },
        )

    assert await alarm() == {"name": "default", "critical": 1, "volume": 1}
    save("preferences", urgent_kinds=[], phone_dashboard="", private_alerts=False)
    assert await alarm() is None
    fields = {"name": "Laundry", "members": [leak.id], "phones": [target]}
    save(
        "defaults",
        phones=[target],
        phone_profiles={target: {**profile, "critical": False}},
    )
    save("create", **fields)
    assert await alarm() == "default"
    for bad, reason in [
        (
            {**profile, "sound": "US-EN-Alexa-Smoke-Detected-Generic.wav"},
            "invalid_phone_sound",
        ),
        ({**profile, "identity": "f" * 64}, "phone_identity_changed"),
        ({**profile, "volume": 2}, "invalid_phone_sound"),
    ]:
        with pytest.raises(ValueError, match=reason):
            save("create", **fields, phone_profiles={target: bad})
    chosen = {**profile, "sound": voice, "volume": 0.8}
    save("create", **fields, phone_profiles={target: chosen})
    last = entry.options["hazard_groups"][-1]["id"]
    save("update", group_id=last, **fields)  # Existing editor omitting profiles.
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert await alarm() == {"name": voice, "critical": 1, "volume": 0.8}
    room_voice = {**chosen, "sound": "US-EN-Alexa-Water-Detected-In-Kitchen.wav"}
    save("update", group_id=last, **fields, phone_profiles={target: room_voice})
    save("preferences", urgent_kinds=["water"], phone_dashboard="", private_alerts=True)
    assert await alarm() == {"name": voice, "critical": 1, "volume": 0.8}
    save("update", group_id=last, **fields, phone_profiles={})
    assert await alarm() == "default"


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
            "url": "/alarmmesh-incident?incident=" + ident,
            "clickAction": "/alarmmesh-incident?incident=" + ident,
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
async def test_two_phone_alarms(
    hass, devices, tmp_path, platform, household, hass_ws_client
):
    """Export the actual local phone links and HA readings for phone-width replay."""
    from test_incident_features import settle
    from test_phone_profiles import phone

    from homeassistant.helpers import area_registry as ar
    from homeassistant.helpers.json import json_bytes

    from custom_components.alarmmesh.incident_view import phone_incident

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
    if platform == "ios":
        profile.update(sound="US-EN-Alexa-Smoke-Detected-Generic.wav", volume=0.65)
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
            "phone_incidents": {
                incident: phone_incident(panel, viewer, incident)
                for incident in ids.values()
            },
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
        if platform == "ios":
            assert message["data"]["push"]["sound"] == {
                "name": profile["sound"] if kind == "smoke" else "default",
                "volume": 0.65 if kind == "smoke" else 1.0,
                "critical": 1,
            }
        assert link == "/alarmmesh-incident?incident=" + ids[kind]
        links[kind] = link
        if household:
            assert not any(
                word in (message["title"] + message["message"])
                for word in ("Nachthal", "Plafondmelder", "Wasplaats", "Wasmachine")
            )
    viewer = await hass.auth.async_create_user(
        "Simulator reader", group_ids=["system-users"]
    )
    refresh = await hass.auth.async_create_refresh_token(
        viewer, client_id="https://example.com"
    )
    client = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    for msg_id, kind in enumerate(("smoke", "water"), 1):
        await client.send_json(
            {"id": msg_id, "type": "alarmmesh/phone_incident", "incident": ids[kind]}
        )
        assert (await client.receive_json())["success"]
        row = (await client.receive_json())["event"]
        assert row["kind"] == kind and row["status"] == "active"
        assert len(row["sources"]) == 1
        assert row["dashboard"] == (dashboard if household else "/")
        assert "phones" not in row and "entity_id" not in row["sources"][0]
    restricted = await hass.auth.async_create_user(
        "No simulator permissions", group_ids=[]
    )
    assert phone_incident(panel, restricted, ids["water"]) is None
    assert phone_incident(panel, restricted, ids["smoke"]) is None
    assert phone_incident(panel, viewer, "expired") is None
    active = capture()
    reading(water.entity_id, "off")
    await settle(hass, entry)
    assert panel.water.rows[0]["status"] == "cleared"
    assert (await client.receive_json())["event"]["status"] == "cleared"
    assert phone_incident(panel, viewer, ids["smoke"])["status"] == "active"
    assert panel.linking.active == {smoke.entity_id}
    assert not panel.linking.snapshot()["targets"] and len(delivered) == 2
    audience = "household" if household else "incident"
    (tmp_path / f"family-{platform}-{audience}.json").write_bytes(
        json_bytes(
            {"links": links, "inputs": inputs, "active": active, "dry": capture()}
        )
    )


async def test_group_phone_routes_follow_source_and_survive_reconfiguration(
    hass, devices, hass_ws_client
):
    leaks = [
        devices(place, "SJCGQ11LM", "water_leak", "moisture")
        for place in ("kitchen", "cellar")
    ]
    co = devices("boiler", "E12", "carbon_monoxide", "carbon_monoxide", "Nous")
    for detector in [*leaks, co]:
        hass.states.async_set(detector.entity_id, "off")
    home, plumber, caretaker = [
        "mobile_app_sim_" + who for who in ("home", "plumber", "caretaker")
    ]
    calls = []

    async def receive(call):
        calls.append((call.service, call.data["title"]))

    for phone in (home, plumber, caretaker):
        hass.services.async_register("notify", phone, receive)
    selection = {
        "co_sources": [co.entity_id],
        "water_sources": [d.entity_id for d in leaks],
    }
    entry = await setup_entry(hass, selection)
    # A beta.9 installation already has global recipients and phone preferences.
    hass.config_entries.async_update_entry(
        entry,
        options={
            **entry.options,
            "water_phones": [home],
            "co_phones": [plumber],
            "private_alerts": True,
            "urgent_kinds": [],
            "phone_dashboard": "/dashboard-home/alarms",
        },
    )
    client = await hass_ws_client(hass)
    sequence = 0

    async def command(**msg):
        nonlocal sequence
        sequence += 1
        await client.send_json(
            {
                "id": sequence,
                "type": "alarmmesh/hazard_routing",
                "revision": entry.options.get("routing_revision", 0),
                **msg,
            }
        )
        return await client.receive_json()

    group = {
        "operation": "create",
        "kind": "water",
        "name": "Kitchen",
        "members": [leaks[0].id],
        "phones": [plumber],
    }
    assert (await command(**group))["success"]
    assert (
        await command(
            **{**group, "name": "Maintenance", "phones": [plumber, caretaker]}
        )
    )["success"]
    assert (
        await command(
            operation="create",
            kind="co",
            name="Boiler room",
            members=[co.id],
            phones=[home],
        )
    )["success"]
    assert (await command(**{**group, "members": [co.id]}))["error"][
        "code"
    ] == "invalid_group"
    assert (await command(**{**group, "revision": 0}))["error"][
        "code"
    ] == "routing_changed"
    assert (await command(**{**group, "phones": ["arbitrary_script"]}))["error"][
        "code"
    ] == "recipient_unavailable"
    options = await hass.config_entries.options.async_init(entry.entry_id)
    fields = options["data_schema"].schema
    assert (
        "water_phones" not in fields
        and "co_phones" not in fields
        and "phone_dashboard" not in fields
    )
    await hass.config_entries.options.async_configure(options["flow_id"], selection)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_reload(entry.entry_id)
    panel = entry.runtime_data.panel
    assert entry.options["private_alerts"] and entry.options["urgent_kinds"] == []
    assert entry.options["phone_dashboard"] == "/dashboard-home/alarms"
    assert [s["phones"] for s in panel.water.snapshot()["sources"]] == [
        [plumber, caretaker],
        [home],
    ]
    assert panel.co.snapshot()["sources"][0]["phones"] == [home]
    assert not calls and not panel.linking.active and not panel.groups.groups
    for detector in [*leaks, co]:
        hass.states.async_set(detector.entity_id, "on")
    await hass.async_block_till_done()
    assert sorted(calls) == sorted(
        [
            (plumber, "Water leak reported"),
            (caretaker, "Water leak reported"),
            (home, "Water leak reported"),
            (home, "Carbon monoxide (CO) reported"),
        ]
    )
    before = len(calls)
    kitchen, maintenance, _ = entry.options["hazard_groups"]
    assert (
        await command(operation="delete", kind="water", group_id=maintenance["id"])
    )["success"]
    assert (
        await command(
            operation="update",
            kind="water",
            group_id=kitchen["id"],
            name="Kitchen",
            members=[leaks[0].id],
            phones=[],
        )
    )["success"]
    assert panel.water.snapshot()["sources"][0]["phones"] == []
    assert set(
        next(row["phones"] for row in panel.water.rows if row["source"] == leaks[0].id)
    ) == {plumber, caretaker}
    for state in ("off", "on"):
        hass.states.async_set(leaks[0].entity_id, state)
        await hass.async_block_till_done()
    assert len(calls) == before and not panel.water.rows[0]["phones"]
    assert (await command(operation="delete", kind="water", group_id=kitchen["id"]))[
        "success"
    ]
    assert panel.water.snapshot()["sources"][0]["phones"] == [home]
    assert len(calls) == before and not panel.linking.active
    for co_selection in ([], [co.entity_id]):
        form = await hass.config_entries.options.async_init(entry.entry_id)
        await hass.config_entries.options.async_configure(
            form["flow_id"], {**selection, "co_sources": co_selection}
        )
        await hass.async_block_till_done()
        assert entry.options["hazard_groups"][0]["members"] == [co.id]
        sources = entry.runtime_data.panel.co.snapshot()["sources"]
        assert [s["phones"] for s in sources] == ([[home]] if co_selection else [])
