"""Cross-provider identities, model-specific polarity and independent hazards."""

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from test_water_leaks import setup_entry

from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.config_flow import _selection, _source_schema
from custom_components.alarmmesh.device_reports import report_context
from custom_components.alarmmesh.hazard_profiles import PROFILES
from custom_components.alarmmesh.hazards import mqtt_profile
from custom_components.alarmmesh.panel import save_hazard_routing
from custom_components.alarmmesh.runtime import can_map_reading

CLASSES = {
    "carbon_monoxide": "carbon_monoxide",
    "smoke": "smoke",
    "heat": None,
    "gas": "gas",
    "water_leak": "moisture",
    "water": None,
    "alarm": None,
    "full": None,
    "co_state": "enum",
    "alarm_status": "enum",
    "liquid_state": None,
    "sos": "safety",
}


@pytest.fixture
def factory(hass):
    owners = {}

    def create(vendor, model, prop, suffix, provider="mqtt", device_class=None):
        if provider not in owners:
            owner = MockConfigEntry(domain=provider)
            owner.add_to_hass(hass)
            owners[provider] = owner
        owner = owners[provider]
        ident = "simulated_" + str(suffix)
        device = dr.async_get(hass).async_get_or_create(
            config_entry_id=owner.entry_id,
            identifiers={(provider, "zigbee2mqtt_" + ident)},
            manufacturer=vendor,
            model_id=model,
        )
        return er.async_get(hass).async_get_or_create(
            "sensor"
            if prop in {"liquid_state", "co_state", "alarm_status"}
            else "binary_sensor",
            provider,
            f"{ident}_{prop}_sim",
            config_entry=owner,
            device_id=device.id,
            original_device_class=device_class or CLASSES.get(prop),
            suggested_object_id=ident + "_" + prop,
        )

    return create


@pytest.mark.parametrize(
    ("vendor", "model", "prop", "kind"),
    [
        ("Heiman", "HS1SA-E-PLUS", "test", "smoke"),
        ("Lincukoo", "E04CF-Z10T", "co_state", "smoke"),
        ("Develco", "HESZB-120", "smoke", "smoke"),
    ],
)
async def test_custom_source_cannot_override_reviewed_device(
    hass, factory, vendor, model, prop, kind
):
    source = factory(vendor, model, prop, "reviewed_input")
    assert not can_map_reading(hass, source, kind, "states")


async def test_every_pinned_model_matches_only_its_alarm_properties(hass, factory):
    assert len(PROFILES) >= 140
    for i, (vendor, model, _, _, props) in enumerate(PROFILES):
        for kind, properties in props.items():
            for prop in properties if isinstance(properties, list) else (properties,):
                e = factory(vendor, model, prop, i)
                assert mqtt_profile(hass, e, kind)[1] == model
                invalid = factory(
                    vendor, model, "battery_low", i, device_class=CLASSES.get(prop)
                )
                assert mqtt_profile(hass, invalid, kind) is None


@pytest.mark.parametrize(
    ("kind", "vendor", "model", "prop", "idle", "active"),
    [
        ("heat", "Develco", "HESZB-120", "smoke", "off", "on"),
        ("heat", "Heiman", "HM-5HA-E", "alarm", "off", "on"),
        ("co", "Heiman", "HS-720ES-ZB", "carbon_monoxide", "off", "on"),
        ("co", "Lincukoo", "E04CF-Z10T", "co_state", "normal", "alarm"),
        ("level", "Bacchus", "Water_Station", "full", "off", "on"),
        ("water", "Nous", "E13", "water", "off", "on"),
        ("water", "Sygonix", "W08-Z10T", "water", "off", "on"),
        ("water", "HYSYIOT", "HS222Z", "water_leak", "off", "on"),
        ("water", "Heiman", "L1-E", "water_leak", "off", "on"),
        ("water", "Lincukoo", "W04-Z10T", "alarm_status", "normal", "alarm"),
        ("water", "Lincukoo", "W10-Z10T", "alarm_status", "normal", "alarm"),
        ("water", "Sinopé", "RM3500ZB", "water_leak", "off", "on"),
        ("gas", "Jikaida", "JKD-839Z", "gas", "off", "on"),
        ("gas", "Xenon Smart", "X7633", "gas", "off", "on"),
        ("gas", "Zorro Alert", "JT-ZL2010Z", "gas", "off", "on"),
        ("gas", "Heiman", "HS1CG-M", "gas", "off", "on"),
        ("level", "Tuya", "TLC2206", "liquid_state", "low", "high"),
        ("manual", "OWON", "PB206", "sos", "off", "on"),
    ],
)
async def test_phone_groups_for_each_household_alarm(
    hass, factory, kind, vendor, model, prop, idle, active
):
    detector = factory(vendor, model, prop, "grouped")
    default, chosen = "mobile_app_default", "mobile_app_chosen"
    calls = []

    async def receive(call):
        calls.append(call.service)

    for phone in (default, chosen):
        hass.services.async_register("notify", phone, receive)
    hass.states.async_set(detector.entity_id, idle)
    entry = await setup_entry(
        hass, {kind + "_sources": [detector.entity_id], kind + "_phones": [default]}
    )
    group = {
        "operation": "create",
        "kind": kind,
        "members": [detector.id],
        "phones": [chosen],
        "name": "Simulated group",
        "revision": entry.options["routing_revision"],
    }
    save_hazard_routing(hass, entry, group)
    assert await hass.config_entries.async_reload(entry.entry_id)
    panel = entry.runtime_data.panel
    monitor = panel.hazards[kind]
    assert monitor.snapshot()["sources"][0]["phones"] == [chosen]
    assert not calls and not panel.linking.active
    hass.states.async_set(detector.entity_id, active)
    await hass.async_block_till_done()
    assert calls == [chosen]
    save_hazard_routing(
        hass,
        entry,
        {
            "operation": "delete",
            "kind": kind,
            "group_id": entry.options["hazard_groups"][0]["id"],
            "revision": entry.options["routing_revision"],
        },
    )
    assert monitor.snapshot()["sources"][0]["phones"] == [default]
    assert list(monitor.rows[0]["phones"]) == [chosen]
    for state in (idle, active):
        hass.states.async_set(detector.entity_id, state)
        await hass.async_block_till_done()
    assert calls == [chosen, default] and not panel.linking.active


@pytest.mark.parametrize(
    ("vendor", "model", "kind", "primary", "secondary"),
    [
        ("Nous", "E13", "water", "water", "water_leak"),
        ("Sygonix", "W08-Z10T", "water", "water", "water_leak"),
        ("Heiman", "HM-5HA-E", "heat", "alarm", "test"),
    ],
)
async def test_independent_contact_drives_incident(
    hass, factory, vendor, model, kind, primary, secondary
):
    source = factory(vendor, model, primary, "separate")
    other = factory(vendor, model, secondary, "separate")
    assert not mqtt_profile(hass, other, kind)
    hass.states.async_set(source.entity_id, "off")
    entry = await setup_entry(hass, {kind + "_sources": [source.entity_id]})
    monitor = entry.runtime_data.panel.hazards[kind]
    for entity, state, active in (
        (other, "on", False),
        (source, "on", True),
        (other, "off", True),
        (source, "unavailable", True),
        (source, "off", False),
    ):
        hass.states.async_set(entity.entity_id, state)
        await hass.async_block_till_done()
        assert any(row["status"] == "active" for row in monitor.rows) is active
    assert not entry.runtime_data.panel.linking.active


async def test_leak_enum_cannot_enroll_a_sounder_or_a_shortage_alarm(hass, factory):
    for model, prop in (("W10-Z10T", "alarm_switch"), ("SZW08", "alarm_status")):
        auxiliary = factory("Lincukoo", model, prop, model)
        assert _selection(hass, {"water_sources": [auxiliary.entity_id]})[1]


@pytest.mark.parametrize(
    ("kind", "vendor", "model", "prop", "sequence"),
    [
        (
            "co",
            "Lincukoo",
            "E04CF-Z10T",
            "co_state",
            ("alarm", "off", "unavailable", "normal"),
        ),
        (
            "level",
            "Bacchus",
            "Water_Station",
            "full",
            ("on", "low", "unavailable", "off"),
        ),
        (
            "water",
            "Lincukoo",
            "W04-Z10T",
            "alarm_status",
            ("alarm", "off", "unavailable", "normal"),
        ),
    ],
)
async def test_clear_requires_exact_source_contract(
    hass, factory, kind, vendor, model, prop, sequence
):
    source = factory(vendor, model, prop, "exact")
    assert _selection(hass, {"source_entity_ids": [source.entity_id]})[1]
    entry = await setup_entry(hass, {kind + "_sources": [source.entity_id]})
    monitor = entry.runtime_data.panel.hazards[kind]
    for value, expected in zip(
        sequence, ("active", "active", "active", "cleared"), strict=True
    ):
        hass.states.async_set(source.entity_id, value)
        await hass.async_block_till_done()
        assert len(monitor.rows) == 1
        assert monitor.rows[0]["status"] == expected


@pytest.mark.parametrize(
    ("vendor", "model", "kind", "prefix"),
    [
        ("Sunricher", "SR-ZG9060B-CS", "co", "carbon_monoxide"),
        ("ADEO", "83633206", "water", "water_leak"),
        ("BlitzWolf", "BW-IS9", "water", "water_leak"),
        ("Sunricher", "SR-ZG9050B-WS", "water", "water_leak"),
        ("Sunricher", "SR-ZG9050C-WS", "water", "water_leak"),
    ],
)
async def test_paired_detector_one_source_incident_and_phone_request(
    hass, factory, vendor, model, kind, prefix
):
    a, b = [factory(vendor, model, f"{prefix}_alarm_{n}", "pair") for n in (1, 2)]
    aux = factory(vendor, model, "tamper", "pair", device_class="tamper")
    field = kind + "_sources"
    choices = _source_schema(hass).schema[field].config["options"]
    assert len(choices) == 1 and "1 + 2" in choices[0]["label"]
    key = choices[0]["value"]
    assert _selection(hass, {field: [a.entity_id, b.entity_id]})[0][field] == [key]
    assert _selection(hass, {field: [aux.entity_id]})[1]
    assert _selection(hass, {"source_entity_ids": [a.entity_id]})[1]
    calls = []

    async def receive(call):
        calls.append(call.data["data"]["url"])

    phone = "mobile_app_sim_pair"
    hass.services.async_register("notify", phone, receive)
    hass.states.async_set(a.entity_id, "off")
    hass.states.async_set(b.entity_id, "off")
    entry = await setup_entry(hass, {field: [key]})
    for rev in range(2):
        save_hazard_routing(
            hass,
            entry,
            {
                "kind": kind,
                "operation": "create",
                "revision": rev,
                "members": [key],
                "phones": [phone],
                "name": f"Group {rev}",
            },
        )
    panel = entry.runtime_data.panel
    monitor = panel.hazards[kind]
    (source,) = monitor.snapshot()["sources"]
    assert source["state"] == "off" and source["phones"] == [phone]
    assert report_context(panel, kind, key)[1]["model"] == model
    hass.states.async_set(aux.entity_id, "on")
    hass.states.async_set(b.entity_id, "on")
    hass.states.async_set(a.entity_id, "on")
    await hass.async_block_till_done()
    (row,) = monitor.rows
    url = "/alarmmesh-incident?incident=" + row["id"]
    # A single MQTT packet may move the active bit, with the old bit delivered first.
    hass.states.async_set(b.entity_id, "off")
    await hass.async_block_till_done()
    hass.states.async_set(a.entity_id, "off")
    hass.states.async_set(b.entity_id, "on")
    await hass.async_block_till_done()
    assert [r["id"] for r in monitor.rows] == [row["id"]] and calls == [url]
    hass.states.async_set(a.entity_id, "on")
    for entity, state, attrs, expected in [
        (b, "off", {}, "on"),
        (b, "unavailable", {}, "on"),
        (a, "off", {}, "unavailable"),
        (b, "off", {"restored": True}, "unavailable"),
        (b, "unknown", {}, "unknown"),
    ]:
        hass.states.async_set(entity.entity_id, state, attrs)
        await hass.async_block_till_done()
        assert monitor.status[key] == expected
        assert row["status"] == "active" and calls == [url]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    monitor = entry.runtime_data.panel.hazards[kind]
    hass.states.async_set(b.entity_id, "on")
    await hass.async_block_till_done()
    assert calls == [url] and monitor.rows[0]["id"] == row["id"]
    hass.states.async_set(b.entity_id, "off")
    await hass.async_block_till_done()
    assert monitor.rows[0]["status"] == "cleared"
    hass.states.async_set(a.entity_id, "on")
    await hass.async_block_till_done()
    assert len(monitor.rows) == 2 and calls == [
        url,
        "/alarmmesh-incident?incident=" + monitor.rows[0]["id"],
    ]
    assert calls[0] != calls[1] and not entry.runtime_data.panel.linking.active


async def test_partial_pair_tracks_surviving_input_and_isolates_devices(hass, factory):
    def sensor(unit, slot):
        return factory("BlitzWolf", "BW-IS9", f"water_leak_alarm_{slot}", unit)

    first = sensor("A", 2)
    other = sensor("B", 1)
    hass.states.async_set(first.entity_id, "off")
    hass.states.async_set(other.entity_id, "off")
    keys = [
        opt["value"]
        for opt in _source_schema(hass).schema["water_sources"].config["options"]
    ]
    entry = await setup_entry(hass, {"water_sources": keys})
    water = entry.runtime_data.panel.water
    assert list(water.status.values()) == ["unavailable", "unavailable"]
    for entity in (first, other):
        hass.states.async_set(entity.entity_id, "on")
    await hass.async_block_till_done()
    assert len(water.rows) == 2 and water.rows[0]["source"] != water.rows[1]["source"]
    before = {row["source"]: row["id"] for row in water.rows}
    peer = sensor("A", 1)
    hass.states.async_set(peer.entity_id, "off")
    await hass.async_block_till_done()
    er.async_get(hass).async_remove(first.entity_id)
    await hass.async_block_till_done()
    assert all(row["status"] == "active" for row in water.rows)
    replacement = sensor("A", 2)
    hass.states.async_set(replacement.entity_id, "off")
    await hass.async_block_till_done()
    assert sorted(row["status"] for row in water.rows) == ["active", "cleared"]
    assert {row["source"]: row["id"] for row in water.rows} == before


async def test_existing_co_route_and_active_incident_survive_pair_upgrade(
    hass, factory
):
    a, b = [
        factory(
            "Sunricher",
            "SR-ZG9060B-CS",
            f"carbon_monoxide_alarm_{i}",
            "legacy",
            device_class="carbon_monoxide",
        )
        for i in (1, 2)
    ]
    field = "co_sources"
    key = _source_schema(hass).schema[field].config["options"][0]["value"]
    phone = "mobile_app_sim_legacy"
    calls = []

    async def receive(call):
        calls.append(call.data["data"]["url"])

    hass.services.async_register("notify", phone, receive)
    hass.states.async_set(a.entity_id, "on")
    hass.states.async_set(b.entity_id, "off")
    entry = await setup_entry(hass, {field: [key]})
    engine = entry.runtime_data.panel.co
    old_row = dict(engine.rows[0], source=a.id, phones={phone: "accepted"})
    assert await hass.config_entries.async_unload(entry.entry_id)
    await engine.store.async_save([old_row])
    groups = [
        {
            "id": "old-group",
            "kind": "co",
            "name": "Test group",
            "members": [b.id, a.id],
            "phones": [phone],
        }
    ]
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, field: [b.id, a.id], "hazard_groups": groups}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    engine = entry.runtime_data.panel.co
    assert list(entry.options[field]) == [key] and list(
        entry.options["hazard_groups"][0]["members"]
    ) == [key]
    (active,) = engine.rows
    assert (active["id"], active["source"], active["status"]) == (
        old_row["id"],
        key,
        "active",
    )
    assert calls == [] and engine.snapshot()["sources"][0]["phones"] == [phone]
    hass.states.async_set(a.entity_id, "off")
    await hass.async_block_till_done()
    hass.states.async_set(b.entity_id, "on")
    await hass.async_block_till_done()
    assert active["status"] == "cleared" and calls == [
        "/alarmmesh-incident?incident=" + engine.rows[0]["id"]
    ]


async def test_explicit_heat_transfer_and_native_moisture_consent(hass, factory):
    heat = factory("Develco", "HESZB-120", "smoke", "thermal")
    prior = {"source_entity_ids": [heat.entity_id]}
    assert _selection(hass, prior)[1]
    assert not _selection(hass, prior, prior)[1]
    assert _selection(hass, {**prior, "heat_sources": [heat.entity_id]}, prior)[1]
    select = {"heat_sources": [heat.entity_id]}
    assert _selection(hass, select, prior)[1]
    assert not _selection(hass, {**select, "confirm_heat_move": True}, prior)[1]
    wet = factory("Simulation", "Local contact", "water_leak", "native", "zha")
    options = {"water_sources": [wet.entity_id]}
    assert _selection(hass, options)[1]
    saved, errors = _selection(hass, {**options, "confirm_water": True})
    assert not errors and saved["water_sources"] == [wet.id]
    assert not _selection(hass, options, saved)[1]
    assert _selection(hass, {"source_entity_ids": [wet.entity_id]})[1]


async def test_simultaneous_alarm_types_privacy_and_positive_clear(hass, factory):
    units = {}
    rows = [
        ("heat", "Develco", "HESZB-120", "smoke"),
        ("gas", "Heiman", "HS1CG-M", "gas"),
        ("level", "Tuya", "TLC2206", "liquid_state"),
        ("manual", "OWON", "PB206", "sos"),
    ]
    calls = []

    async def receive(call):
        calls.append(call.data)

    target = "mobile_app_simulated"
    hass.services.async_register("notify", target, receive)
    options = {"private_alerts": True}
    for kind, vendor, model, prop in rows:
        e = factory(vendor, model, prop, kind)
        units[kind] = e
        options[kind + "_sources"] = [e.entity_id]
        options[kind + "_phones"] = [target]
        hass.states.async_set(e.entity_id, "low" if kind == "level" else "off")
    entry = await setup_entry(hass, options)
    panel = entry.runtime_data.panel
    for kind, unit in units.items():
        hass.states.async_set(
            unit.entity_id,
            "high" if kind == "level" else "on",
            {"friendly_name": "Private fixture"},
        )
    await hass.async_block_till_done()
    assert len(calls) == len(rows)
    assert all("Private fixture" not in str(call) for call in calls)
    assert len({call["data"]["url"] for call in calls}) == len(rows)
    smoke_preview = panel.effects.message(example=True)
    assert smoke_preview["title"] == "AlarmMesh · Smoke reported"
    assert "Open AlarmMesh" in smoke_preview["message"]
    for kind, unit in units.items():
        _, profile, features = report_context(panel, kind, unit.id)
        assert profile["hazard"] == kind and features == [
            kind + "_alarm",
            kind + "_clear",
        ]
        hass.states.async_set(unit.entity_id, "unknown")
    await hass.async_block_till_done()
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel
    assert all(panel.hazards[k].rows[0]["status"] == "active" for k in units)
    hass.states.async_set(units["level"].entity_id, "unexpected")
    await hass.async_block_till_done()
    assert panel.hazards["level"].rows[0]["status"] == "active"
    hass.states.async_set(units["level"].entity_id, "normal")
    await hass.async_block_till_done()
    assert panel.hazards["level"].rows[0]["status"] == "cleared"
    assert panel.hazards["gas"].rows[0]["status"] == "active"
    assert (
        not panel.linking.active
        and not panel.groups.groups
        and not panel.effects.settings.value["enabled"]
    )


async def test_shared_dashboard_phone_destination_is_local_and_optional(hass, factory):
    from custom_components.alarmmesh.hazards import alert_destination
    from custom_components.alarmmesh.panel import routing_changes

    base_options = {
        "operation": "preferences",
        "revision": 0,
        "private_alerts": False,
        "urgent_kinds": [],
    }
    for invalid in [
        "https://example.org/alarms",
        "//example.org",
        "/config/users",
        "/lovelace/../config",
    ]:
        with pytest.raises(ValueError, match="invalid_dashboard"):
            routing_changes(hass, {}, {**base_options, "phone_dashboard": invalid})
    options = routing_changes(
        hass, {}, {**base_options, "phone_dashboard": "/dashboard-home/alarms"}
    )
    assert alert_destination(options, None) == "/dashboard-home/alarms"
    assert (
        alert_destination(options, "gas-simulated")
        == "/alarmmesh-incident?incident=gas-simulated"
    )
    assert (
        alert_destination({}, "gas-simulated")
        == "/alarmmesh-incident?incident=gas-simulated"
    )


async def test_urgency_defaults_and_explicit_standard_only(hass, factory):
    gas = factory("Heiman", "HS1CG-M", "gas", "urgent")
    selection = {"gas_sources": [gas.entity_id]}
    assert "urgent_kinds" not in _selection(hass, selection)[0]
    from custom_components.alarmmesh.panel import routing_changes

    edit = {
        "operation": "preferences",
        "revision": 0,
        "private_alerts": False,
        "phone_dashboard": "",
        "urgent_kinds": [],
    }
    assert routing_changes(hass, {}, edit)["urgent_kinds"] == []
    with pytest.raises(ValueError, match="invalid_preferences"):
        routing_changes(hass, {}, {**edit, "urgent_kinds": ["temperature"]})


@pytest.mark.parametrize("urgent", [[], ["gas"]])
async def test_phone_uses_chosen_urgency_and_dashboard(hass, factory, urgent):
    from unittest.mock import patch

    from custom_components.alarmmesh.notification_profiles import build_plan

    gas = factory("Heiman", "HS1CG-M", "gas", "sim_phone")
    calls = []

    async def receive(call):
        calls.append(call.data)

    target = "mobile_app_simulated_priority"
    hass.services.async_register("notify", target, receive)
    hass.states.async_set(gas.entity_id, "off")
    await setup_entry(
        hass,
        {
            "gas_sources": [gas.entity_id],
            "gas_phones": [target],
            "urgent_kinds": urgent,
            "phone_dashboard": "/dashboard-home/alarms",
            "private_alerts": True,
        },
    )
    with patch(
        "custom_components.alarmmesh.carbon_monoxide.build_plan", wraps=build_plan
    ) as plan:
        hass.states.async_set(gas.entity_id, "on", {"friendly_name": "Private sensor"})
        await hass.async_block_till_done()
    assert plan.call_count == 1 and plan.call_args.kwargs["apply_sound"] == bool(urgent)
    assert len(calls) == 1 and "Private sensor" not in str(calls)
    assert len(set(calls[0]["data"].values())) == 1
    assert calls[0]["data"]["url"].startswith("/alarmmesh-incident?incident=gas-")


@pytest.mark.parametrize(
    "provider",
    [
        "zha",
        "matter",
        "zwave_js",
        "shelly",
        "homekit_controller",
        "tplink",
        "switchbot",
        "bthome",
        "deconz",
        "smartthings",
        "tuya",
        "esphome",
    ],
)
async def test_native_leak_routes_need_confirmation_and_a_real_dry_report(
    hass, factory, provider
):
    contact = factory("Fixture", "Leak contact", "water_leak", "native", provider)
    hass.states.async_set(contact.entity_id, "on")
    options = {"water_sources": [contact.entity_id]}
    assert _selection(hass, options)[1]
    entry = await setup_entry(hass, {**options, "confirm_water": True})
    water = entry.runtime_data.panel.water
    _, profile, _ = report_context(entry.runtime_data.panel, "water", contact.id)
    assert profile["provider"] == provider
    assert water.rows[0]["status"] == "active" and not water.rows[0]["phones"]
    hass.states.async_set(contact.entity_id, "unavailable")
    await hass.async_block_till_done()
    assert water.rows[0]["status"] == "active"
    hass.states.async_set(contact.entity_id, "off")
    await hass.async_block_till_done()
    assert water.rows[0]["status"] == "cleared"


@pytest.mark.parametrize(
    ("provider", "primary", "other"),
    [
        ("ecowitt", "-leak_ch1", "-rainstate"),
        ("ecowitt", "-leak_ch4", "-leakbatt4"),
        ("homematicip_cloud", "_1_water", "_1_rain"),
        ("yolink", " leak_state", " pipe_leak_detected"),
    ],
)
async def test_native_leak_input_identifies_its_station_and_channel(
    hass, provider, primary, other
):
    owner = MockConfigEntry(domain=provider)
    owner.add_to_hass(hass)
    unit = "simulation-station"
    dev = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={(provider, unit)},
        model="LeakSensor",
    )
    reg = er.async_get(hass)

    def channel(unique):
        return reg.async_get_or_create(
            "binary_sensor",
            provider,
            unique,
            config_entry=owner,
            device_id=dev.id,
            original_device_class="moisture",
        )

    leak = channel(unit + primary)
    rain = channel(unit + other)
    foreign = channel("other" + primary)
    options = {"water_sources": [leak.entity_id]}
    assert _selection(hass, options)[1]
    assert not _selection(hass, {**options, "confirm_water": True})[1]
    for wrong in (rain, foreign):
        assert _selection(
            hass, {"water_sources": [wrong.entity_id], "confirm_water": True}
        )[1]
    second = channel(unit + "-leak_ch2") if provider == "ecowitt" else None
    sources = [leak.entity_id] + ([second.entity_id] if second else [])
    entry = await setup_entry(hass, {"water_sources": sources, "confirm_water": True})
    monitor = entry.runtime_data.panel.water
    for entity in [rain, leak, second]:
        if entity is not None:
            hass.states.async_set(entity.entity_id, "on")
    await hass.async_block_till_done()
    assert {row["source"] for row in monitor.rows} == {
        item.id for item in (leak, second) if item
    }
    hass.states.async_set(leak.entity_id, "unavailable")
    await hass.async_block_till_done()
    assert all(row["status"] == "active" for row in monitor.rows)
    hass.states.async_set(leak.entity_id, "off")
    await hass.async_block_till_done()
    assert {row["source"] for row in monitor.rows if row["status"] == "active"} == (
        {second.id} if second else set()
    )
    assert not entry.runtime_data.panel.linking.active


async def test_yolink_mode_dependent_contact_stays_out_of_leak_choices(hass):
    owner = MockConfigEntry(domain="yolink")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("yolink", "simulation")},
        model="MultiCapsLeakSensor",
    )
    entity = er.async_get(hass).async_get_or_create(
        "binary_sensor",
        "yolink",
        "simulation leak_state",
        config_entry=owner,
        device_id=device.id,
        original_device_class="moisture",
    )
    assert _selection(
        hass, {"water_sources": [entity.entity_id], "confirm_water": True}
    )[1]


@pytest.mark.parametrize("vendor", ["frient A/S", "Develco Products A/S"])
async def test_zha_heat_matches_physical_alarm_and_legacy_transfer(hass, vendor):
    owner = MockConfigEntry(domain="zha")
    owner.add_to_hass(hass)
    ieee = "00:00:00:00:00:00:00:35"
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("zha", ieee)},
        manufacturer=vendor,
        model="HESZB-120",
    )
    reg = er.async_get(hass)

    def create(unique):
        return reg.async_get_or_create(
            "binary_sensor",
            "zha",
            unique,
            config_entry=owner,
            device_id=device.id,
            original_device_class="smoke",
        )

    heat = create(ieee + "-35-1280")
    for wrong in (
        create(ieee + "-1-1280"),
        create(ieee + "-35-1282"),
        create("other-35-1280"),
    ):
        assert _selection(hass, {"heat_sources": [wrong.entity_id]})[1]
    legacy = {"source_entity_ids": [heat.entity_id]}
    assert _selection(hass, legacy)[1]
    assert not _selection(hass, legacy, legacy)[1]
    options = {"heat_sources": [heat.entity_id]}
    assert _selection(hass, options, legacy)[1]
    assert not _selection(hass, {**options, "confirm_heat_move": True}, legacy)[1]
    entry = await setup_entry(hass, options)
    monitor = entry.runtime_data.panel.hazards["heat"]
    for value, expected in (
        ("on", "active"),
        ("unknown", "active"),
        ("off", "cleared"),
    ):
        hass.states.async_set(heat.entity_id, value)
        await hass.async_block_till_done()
        assert len(monitor.rows) == 1 and monitor.rows[0]["status"] == expected


async def test_bthome_dedicated_gas_alarm_only(hass, factory):
    gas = factory("Simulation", "Gas alarm", "gas", "bthome", "bthome")
    for provider in ("shelly", "smartthings", "tuya"):
        ambiguous = factory("Simulation", "Gas alarm", "gas", provider, provider)
        assert _selection(hass, {"gas_sources": [ambiguous.entity_id]})[1]
    assert _selection(hass, {"co_sources": [gas.entity_id]})[1]
    assert _selection(hass, {"source_entity_ids": [gas.entity_id]})[1]
    entry = await setup_entry(hass, {"gas_sources": [gas.entity_id]})
    monitor = entry.runtime_data.panel.hazards["gas"]
    for value, expected in (
        ("on", "active"),
        ("unavailable", "active"),
        ("off", "cleared"),
    ):
        hass.states.async_set(gas.entity_id, value)
        await hass.async_block_till_done()
        assert len(monitor.rows) == 1 and monitor.rows[0]["status"] == expected


async def test_esphome_float_requires_one_explicit_role_and_routes_once(hass, factory):
    probe = factory("Simulation", "Float", "water_leak", "sump", "esphome")
    contact = {"level_sources": [probe.entity_id]}
    assert _selection(hass, contact)[1] == {"level_sources": "confirm_level_contact"}
    confirmed = {**contact, "confirm_level_contact": True}
    saved, errors = _selection(hass, confirmed)
    assert not errors and not _selection(hass, contact, saved)[1]
    both = {**confirmed, "water_sources": [probe.entity_id], "confirm_water": True}
    assert _selection(hass, both)[1] == {"level_sources": "water_level_overlap"}
    wrong = factory(
        "Simulation", "Rain meter", "rain", "rain", "esphome", "precipitation"
    )
    assert _selection(hass, {**confirmed, "level_sources": [wrong.entity_id]})[1]
    calls = []

    async def receive(call):
        calls.append(call.service)

    hass.services.async_register("notify", "mobile_app_level", receive)
    entry = await setup_entry(hass, {**confirmed, "level_phones": ["mobile_app_level"]})
    panel = entry.runtime_data.panel
    level = panel.hazards["level"]
    for value, attrs in (
        ("on", {}),
        ("off", {"restored": True}),
        ("unavailable", {}),
        ("on", {}),
    ):
        hass.states.async_set(probe.entity_id, value, attrs)
        await hass.async_block_till_done()
        assert len(level.rows) == 1 and level.rows[0]["status"] == "active"
        assert calls == ["mobile_app_level"] and not panel.water.rows
    hass.states.async_set(probe.entity_id, "off")
    await hass.async_block_till_done()
    assert level.rows[0]["status"] == "cleared" and not panel.linking.active


@pytest.mark.parametrize(
    ("vendor", "model"), [("Tuya", "JKD-816COM-Z"), ("Oujiabao", "CR701-YZ")]
)
async def test_co_and_gas_on_one_registered_detector(hass, factory, vendor, model):
    co = factory(vendor, model, "carbon_monoxide", "combo")
    gas = factory(vendor, model, "gas", "combo")
    assert co.device_id == gas.device_id
    hass.states.async_set(co.entity_id, "on")
    hass.states.async_set(gas.entity_id, "on")
    entry = await setup_entry(
        hass, {"co_sources": [co.entity_id], "gas_sources": [gas.entity_id]}
    )
    panel = entry.runtime_data.panel
    assert (
        panel.co.rows[0]["status"] == "active"
        and panel.hazards["gas"].rows[0]["status"] == "active"
    )
    assert panel.co.rows[0]["id"] != panel.hazards["gas"].rows[0]["id"]
    hass.states.async_set(co.entity_id, "off")
    await hass.async_block_till_done()
    assert (
        panel.co.rows[0]["status"] == "cleared"
        and panel.hazards["gas"].rows[0]["status"] == "active"
    )


@pytest.mark.parametrize("mode", ["delayed", "offline", "failure", "replaced"])
async def test_leak_group_closes_once_and_phones_independently(hass, factory, mode):
    from custom_components.alarmmesh.hazards import valve_choices

    a, b = [
        factory("BlitzWolf", "BW-IS9", f"water_leak_alarm_{n}", "washer")
        for n in (1, 2)
    ]
    registry = er.async_get(hass)
    target = registry.async_get_or_create(
        "valve", "sim", "main", original_device_class="water"
    ).entity_id
    attrs = {"supported_features": 2, "device_class": "water"}
    calls = []
    phones = []

    async def close(call):
        calls.append(call.data["entity_id"])
        if mode == "failure":
            raise RuntimeError("Simulated failure")

    async def notify(call):
        phones.append(call.data["data"]["url"])

    hass.services.async_register("notify", "mobile_app_fixture", notify)
    hass.services.async_register("valve", "close_valve", close)
    hass.states.async_set(target, "open", {"supported_features": 1})
    assert not valve_choices(hass)
    hass.states.async_set(target, "open", attrs)
    binding = valve_choices(hass)[0]["binding"]
    for source in (a, b):
        hass.states.async_set(source.entity_id, "off")
    choice = _source_schema(hass).schema["water_sources"].config["options"][0]
    entry = await setup_entry(hass, {"water_sources": [choice["value"]]})
    (key,) = entry.options["water_sources"]
    assert not entry.options.get("hazard_groups")
    group = {
        "kind": "water",
        "operation": "create",
        "members": [key],
        "phones": ["mobile_app_fixture"],
        "name": "Laundry",
        "revision": 0,
    }
    with pytest.raises(ValueError, match="valve_changed"):
        save_hazard_routing(
            hass, entry, {**group, "valves": [{"target": "switch.wrong"}]}
        )
    for revision in range(2):
        save_hazard_routing(
            hass, entry, {**group, "revision": revision, "valves": [binding]}
        )
    if mode == "offline":
        hass.states.async_set(target, "unavailable", attrs)
    elif mode == "replaced":
        registry.async_update_entity(target, new_unique_id="different")
    hass.states.async_set(a.entity_id, "on")
    hass.states.async_set(b.entity_id, "on")
    await hass.async_block_till_done()
    (row,) = entry.runtime_data.panel.water.rows
    (action,) = row["valves"]
    assert phones == ["/alarmmesh-incident?incident=" + row["id"]]
    assert row["phone_times"]["mobile_app_fixture"] >= row["started"]
    if mode == "delayed":
        assert [e["result"] for e in action["events"]] == ["valve_sent"]
        hass.states.async_set(target, "closed", attrs)
        await hass.async_block_till_done()
        assert action["events"][-1]["result"] == "valve_confirmed"
    else:
        assert action["events"][-1]["result"] == "valve_failed"
    assert await hass.config_entries.async_reload(entry.entry_id)
    hass.states.async_set(a.entity_id, "on", {"extra": True})
    await hass.async_block_till_done()
    assert entry.runtime_data.panel.water.rows == [row]
    for source in (a, b):
        hass.states.async_set(source.entity_id, "off")
    await hass.async_block_till_done()
    assert len(phones) == 1
    assert calls == ([target] if mode in {"delayed", "failure"} else [])
    if mode == "delayed":
        assert hass.states.is_state(target, "closed")


@pytest.mark.parametrize("outcome", ["timeout", "lost", "confirmed", "restart"])
async def test_simultaneous_leaks_share_one_valve(hass, factory, outcome):
    from custom_components.alarmmesh.hazards import valve_choices

    sources = [
        factory("Aqara", "SJCGQ11LM", "water_leak", suffix).entity_id
        for suffix in ("left", "right")
    ]
    for source in sources:
        hass.states.async_set(source, "off")
    calls = []

    async def command(call):
        calls.append(call.service)

    for service in ("close_valve", "open_valve"):
        hass.services.async_register("valve", service, command)
    registry = er.async_get(hass)
    attrs = {"supported_features": 2, "device_class": "water"}
    for i, (original, live) in enumerate(
        [(None, "water"), ("gas", "water"), ("water", "gas"), ("water", "water")]
    ):
        target = registry.async_get_or_create(
            "valve", "sim", str(i), original_device_class=original
        ).entity_id
        hass.states.async_set(target, "open", {**attrs, "device_class": live})
    (choice,) = valve_choices(hass)
    assert choice["binding"]["target"] == target
    entry = await setup_entry(hass, {"water_sources": sources})
    save_hazard_routing(
        hass,
        entry,
        {
            "kind": "water",
            "operation": "create",
            "revision": 0,
            "members": list(entry.options["water_sources"]),
            "name": "Utility",
            "phones": [],
            "valves": [choice["binding"]],
        },
    )
    from custom_components.alarmmesh.preview import hazard_route, whole_home_preview

    panel = entry.runtime_data.panel
    for state, assumed, reason in (
        ("unavailable", False, "valve_unavailable"),
        ("closed", True, "valve_unconfirmed"),
        ("closed", False, "valve_already_closed"),
        ("open", False, "preview_eligible"),
    ):
        hass.states.async_set(target, state, {**attrs, "assumed_state": assumed})
        if state != "unavailable":
            (reading,) = valve_choices(hass)
            assert reading["reported_state"] == state
            assert reading["assumed"] is assumed
            assert (
                reading["reported_at"]
                == hass.states.get(target).last_updated.isoformat()
            )
        preview = whole_home_preview(panel)
        assert preview["readonly"] and not preview["rows"]
        assert len(preview["hazards"]) == 2
        for route in preview["hazards"]:
            assert not route["phones"] and not route["paused"]
            drill = hazard_route(panel, "water", route["source"])
            assert drill["readonly"] and drill["valves"] == route["valves"]
            (valve,) = route["valves"]
            assert valve["reason"] == reason
            assert valve["eligible"] == (state == "open")
        assert not calls and not panel.water.rows
    for source in sources:
        hass.states.async_set(source, "on")
    await hass.async_block_till_done()
    water = entry.runtime_data.panel.water
    assert len(water.rows) == 2 and len(water.feedback) == 1
    hass.states.async_set(sources[0], "off")
    hass.states.async_set(sources[1], "on", {"repeat": True})
    hass.states.async_set(target, "closed", {**attrs, "assumed_state": True})
    await hass.async_block_till_done()
    assert len(water.feedback) == 1
    if outcome == "timeout":
        next(iter(water.feedback))()
    elif outcome == "restart":
        assert await hass.config_entries.async_reload(entry.entry_id)
        water = entry.runtime_data.panel.water
    else:
        hass.states.async_set(
            target, "unavailable" if outcome == "lost" else "closed", attrs
        )
    await hass.async_block_till_done()
    assert not water.feedback
    for row in water.rows:
        assert [e["result"] for e in row["valves"][0]["events"]] == [
            "valve_sent",
            {"confirmed": "valve_confirmed", "lost": "valve_lost"}.get(
                outcome, "valve_unconfirmed"
            ),
        ]
    hass.states.async_set(sources[1], "off")
    await hass.async_block_till_done()
    assert calls == ["close_valve"]
    hass.states.async_set(target, "open", attrs)
    hass.states.async_set(sources[1], "on")
    await hass.async_block_till_done()
    assert calls == ["close_valve", "close_valve"]
    hass.states.async_set(target, "closed", attrs)
    await hass.async_block_till_done()


@pytest.mark.parametrize(
    "mode", ["ok", "lost", "restart", "stale", "replaced", "off", "assumed"]
)
async def test_fk_close_only_paired_feedback(hass, factory, mode):
    from custom_components.alarmmesh.hazards import valve_choices
    from custom_components.alarmmesh.preview import _valve_preview

    addr = "0x0011223344556677"
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("mqtt", "zigbee2mqtt_" + addr)},
        manufacturer="FrankEver",
        model_id="FK-BV05",
    )
    registry = er.async_get(hass)

    def create(domain, prop):
        return registry.async_get_or_create(
            domain,
            "mqtt",
            f"{addr}_{prop}_zigbee2mqtt",
            device_id=device.id,
            config_entry=owner,
        ).entity_id

    from custom_components.alarmmesh.hazards import fk_addresses, fk_diagnostics

    def report():
        return fk_diagnostics(hass, fk_addresses(hass))[0]

    assert report()["switch"] == "missing" and not report()["eligible"]
    target = create("switch", "switch")
    aux = create("switch", "alarm")
    hass.states.async_set(aux, "on")
    hass.states.async_set(target, "on")
    calls = []

    async def close(call):
        calls.append(call.data["entity_id"])

    hass.services.async_register("switch", "turn_off", close)
    issues = []
    assert not valve_choices(hass, issues)
    assert (
        report()["position"] == "missing"
        and report()["switch"] == "available"
        and not report()["eligible"]
    )
    assert issues == [{"target": target, "reason": "position"}]
    attrs = {"unit_of_measurement": "%"}
    pos = create("sensor", "position")
    for value in ("nan", "-1", "101", "unavailable", "unknown"):
        hass.states.async_set(pos, value, attrs)
        assert not valve_choices(hass)
    hass.states.async_set(pos, "0" if mode == "stale" else "80", attrs)
    (choice,) = valve_choices(hass)
    binding = choice["binding"]
    assert choice["reported_at"] == hass.states.get(pos).last_updated.isoformat()
    assert (
        report()["eligible"]
        and report()["percent"] == (0 if mode == "stale" else 80)
        and not calls
    )
    assert binding["target"] == target and binding["position"] == pos
    assert _valve_preview(hass, target, binding)["eligible"] and not calls
    a = factory("BlitzWolf", "BW-IS9", "water_leak_alarm_1", "washer")
    hass.states.async_set(a.entity_id, "off")
    key = _source_schema(hass).schema["water_sources"].config["options"][0]["value"]
    entry = await setup_entry(hass, {"water_sources": [key]})
    for revision in range(2):
        save_hazard_routing(
            hass,
            entry,
            {
                "kind": "water",
                "operation": "create",
                "members": [key],
                "phones": [],
                "valves": [binding],
                "name": "Test",
                "revision": revision,
            },
        )
    if mode == "replaced":
        registry.async_update_entity(pos, new_unique_id="other")
    if mode == "assumed":
        hass.states.async_set(pos, "0", {**attrs, "assumed_state": True})
    if mode == "off":
        hass.states.async_set(target, "off")
        assert _valve_preview(hass, target, binding)["reason"] == "valve_unconfirmed"
    hass.states.async_set(a.entity_id, "on")
    await hass.async_block_till_done()

    def results():
        return [
            e["result"]
            for e in entry.runtime_data.panel.water.rows[0]["valves"][0]["events"]
        ]

    if mode in ("replaced", "assumed", "off"):
        assert not calls and results() == [
            "valve_unconfirmed" if mode == "off" else "valve_failed"
        ]
        return
    assert calls == [target] and results() == ["valve_sent"]
    assert entry.runtime_data.panel.snapshot()["valve_choices"][0]["binding"] == binding
    hass.states.async_set(target, "off")
    await hass.async_block_till_done()
    assert results() == ["valve_sent"]
    if mode == "restart":
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        assert results()[-1] == "valve_unconfirmed" and calls == [target]
    elif mode != "stale":
        hass.states.async_set(pos, "0" if mode == "ok" else "unavailable", attrs)
        await hass.async_block_till_done()
        assert results()[-1] == ("valve_confirmed" if mode == "ok" else "valve_lost")
    hass.states.async_set(a.entity_id, "off")
    await hass.async_block_till_done()
    assert calls == [target]
