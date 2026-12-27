"""Exercise user-defined alarm inputs on registered simulator entities only."""

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.config_flow import _selection
from custom_components.alarmmesh.const import DOMAIN
from custom_components.alarmmesh.custom_inputs import CLASSES, SUBENTRY
from custom_components.alarmmesh.panel import save_hazard_routing
from custom_components.alarmmesh.runtime import can_map_reading


async def test_bacchus_ignores_level_during_fault_and_waits_for_new_sample(hass):
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("mqtt", "zigbee2mqtt_probe")},
        manufacturer="Bacchus",
        model_id="Bacchus Water level meter",
    )
    registry = er.async_get(hass)

    def create(domain, prop, topic="sim", unit=None):
        return registry.async_get_or_create(
            domain,
            "mqtt",
            f"probe_{prop}_{topic}",
            config_entry=owner,
            device_id=device.id,
            unit_of_measurement=unit,
            suggested_object_id=prop + "_" + topic,
        )

    raw = create("sensor", "filling", unit="%")
    wrong_fault = create("binary_sensor", "out_of_service", "other_bridge")
    hass.states.async_set(wrong_fault.entity_id, "off")
    flow = hass.config_entries.flow
    result = await flow.async_init(DOMAIN, context={"source": "user"})
    fid = result["flow_id"]
    await flow.async_configure(fid, {"add_input": True})
    choose = {"entity": raw.entity_id, "kind": "level"}
    rejected = await flow.async_configure(fid, choose)
    assert rejected["errors"]["entity"] == "level_fault_required"
    fault = create("binary_sensor", "out_of_service")
    hass.states.async_set(fault.entity_id, "off")

    def measure(value):
        hass.states.async_set(raw.entity_id, str(value), {"unit_of_measurement": "%"})

    measure(70)
    await flow.async_configure(fid, choose)
    result = await flow.async_configure(
        fid, {"active": 85, "clear": 75, "confirm": True}
    )
    entry = result["result"]
    await hass.async_block_till_done()
    sensor = normalized(hass, entry, raw)
    await select(hass, entry, {"level_sources": [sensor.entity_id]})
    equivalent = create("sensor", "water_level", unit="cm")
    manager = hass.config_entries.subentries
    duplicate = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    duplicate = await manager.async_configure(
        duplicate["flow_id"], {"entity": equivalent.entity_id, "kind": "level"}
    )
    assert duplicate["errors"]["entity"] == "already_mapped"
    assert hass.states.is_state(sensor.entity_id, "off")
    measure(90)
    await hass.async_block_till_done()
    monitor = entry.runtime_data.panel.hazards["level"]
    (incident,) = monitor.rows
    assert incident["status"] == "active"
    hass.states.async_set(fault.entity_id, "on")
    measure(10)
    await hass.async_block_till_done()
    assert hass.states.is_state(sensor.entity_id, "unavailable")
    hass.states.async_set(fault.entity_id, "off")
    await hass.async_block_till_done()
    assert hass.states.is_state(sensor.entity_id, "unavailable")
    assert monitor.rows[0]["status"] == "active"
    measure(10)  # Identical reading, but received after the fault cleared.
    await hass.async_block_till_done()
    assert hass.states.is_state(sensor.entity_id, "off")
    assert [(r["id"], r["status"]) for r in monitor.rows] == [
        (incident["id"], "cleared")
    ]
    registry.async_remove(fault.entity_id)
    await hass.async_block_till_done()
    measure(95)
    await hass.async_block_till_done()
    assert hass.states.is_state(sensor.entity_id, "unavailable")


def raw_input(hass, unique="probe", domain="sensor", cls=None, unit=None):
    owner = MockConfigEntry(domain="simulated_bridge")
    owner.add_to_hass(hass)
    return er.async_get(hass).async_get_or_create(
        domain,
        owner.domain,
        unique,
        config_entry=owner,
        original_device_class=cls,
        unit_of_measurement=unit,
        suggested_object_id=unique,
    )


async def first_input(hass, source, kind, active, clear):
    manager = hass.config_entries.flow
    result = await manager.async_init(DOMAIN, context={"source": "user"})
    flow = result["flow_id"]
    result = await manager.async_configure(flow, {"add_input": True})
    assert result["step_id"] == "input_source"
    result = await manager.async_configure(
        flow, {"entity": source.entity_id, "kind": kind, "name": "Simulated detector"}
    )
    assert result["step_id"] in ("input_values", "input_level")
    result = await manager.async_configure(
        flow, {"active": active, "clear": clear, "confirm": True}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY, result
    await hass.async_block_till_done()
    return result["result"]


def normalized(hass, entry, source):
    sub = next(s for s in entry.subentries.values() if s.unique_id == source.id)
    registry = er.async_get(hass)
    return registry.async_get(
        registry.async_get_entity_id("binary_sensor", DOMAIN, sub.subentry_id)
    )


async def select(hass, entry, fields):
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(flow["flow_id"], fields)
    assert result["type"] is FlowResultType.CREATE_ENTRY, result
    await hass.async_block_till_done()


@pytest.mark.parametrize("kind", list(CLASSES))
async def test_unlisted_detector_all_alarm_types(hass, kind):
    raw = raw_input(hass)
    hass.states.async_set(raw.entity_id, "ready")
    entry = await first_input(hass, raw, kind, "triggered", "ready")
    source = normalized(hass, entry, raw)
    field = "source_entity_ids" if kind == "smoke" else f"{kind}_sources"
    await select(hass, entry, {field: [source.entity_id]})
    panel = entry.runtime_data.panel
    assert (
        not panel.linking.active
        and not panel.linking.capabilities.describe(source.entity_id)["controls"]
    )
    calls = []

    async def receive(call):
        calls.append(call.data["data"]["url"])

    if kind != "smoke":
        hass.services.async_register("notify", "mobile_app_fixture", receive)
        save_hazard_routing(
            hass,
            entry,
            {
                "operation": "defaults",
                "kind": kind,
                "phones": ["mobile_app_fixture"],
                "revision": entry.options.get("routing_revision", 0),
            },
        )
    for raw_value, attrs, value in [
        ("triggered", {}, "on"),
        ("self_test", {}, "unavailable"),
        ("ready", {"restored": True}, "unavailable"),
        ("unavailable", {}, "unavailable"),
        ("triggered", {}, "on"),
        ("ready", {}, "off"),
    ]:
        hass.states.async_set(raw.entity_id, raw_value, attrs)
        await hass.async_block_till_done()
        assert hass.states.get(source.entity_id).state == value
        if kind == "smoke":
            status = entry.runtime_data.source_statuses[source.entity_id].name
            if value == "on":
                assert status == "SMOKE_REPORTED"
            elif value == "off":
                assert status == "NO_SMOKE_REPORTED"
            else:
                assert status != "NO_SMOKE_REPORTED"
        else:
            (row,) = panel.hazards[kind].rows
            assert row["status"] == ("cleared" if value == "off" else "active")
            assert calls == [f"/alarmmesh-incident?incident={row['id']}"]


@pytest.mark.parametrize(
    ("active", "clear", "alarm", "recovered"), [(85, 65, 87, 64), (65, 85, 63, 86)]
)
async def test_level_unit_direction_outage_and_restart(
    hass, active, clear, alarm, recovered
):
    raw = raw_input(hass, cls="distance", unit="cm")

    def put(value, unit="cm"):
        hass.states.async_set(raw.entity_id, str(value), {"unit_of_measurement": unit})

    put(75)
    entry = await first_input(hass, raw, "level", active, clear)
    sensor = normalized(hass, entry, raw)
    assert hass.states.get(sensor.entity_id).state == "unavailable"
    await select(hass, entry, {"level_sources": [sensor.entity_id]})
    for value, units, expected in [
        (recovered, "cm", "off"),
        (alarm, "cm", "on"),
        (75, "cm", "on"),
        (recovered, "in", "unavailable"),
        ("nan", "cm", "unavailable"),
        (75, "cm", "unavailable"),
    ]:
        put(value, units)
        await hass.async_block_till_done()
        assert hass.states.get(sensor.entity_id).state == expected
    ident = entry.runtime_data.panel.hazards["level"].rows[0]["id"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    monitor = entry.runtime_data.panel.hazards["level"]
    assert monitor.rows[0]["status"] == "active"
    put(active)
    await hass.async_block_till_done()
    assert [r["id"] for r in monitor.rows] == [ident]
    put(clear)
    await hass.async_block_till_done()
    assert monitor.rows[0]["status"] == "cleared"


async def test_add_existing_duplicate_and_raw_rename(hass):
    original = raw_input(hass, "wired", "binary_sensor", "opening")
    hass.states.async_set(original.entity_id, "on")
    entry = await first_input(hass, original, "water", "off", "on")
    first = normalized(hass, entry, original)
    await select(hass, entry, {"water_sources": [first.entity_id]})
    registry = er.async_get(hass)
    registry.async_update_entity(
        original.entity_id, new_entity_id="binary_sensor.moved_input"
    )
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.moved_input", "off")
    await hass.async_block_till_done()
    assert entry.runtime_data.panel.water.rows[0]["status"] == "active"
    registry.async_remove("binary_sensor.moved_input")
    raw_input(hass, "moved_input", "binary_sensor", "opening")
    hass.states.async_set("binary_sensor.moved_input", "on")
    await hass.async_block_till_done()
    assert hass.states.get(first.entity_id).state == "unavailable"
    assert entry.runtime_data.panel.water.rows[0]["status"] == "active"

    second = raw_input(hass, "other")
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    with pytest.raises(InvalidData):
        await manager.async_configure(
            flow["flow_id"], {"kind": "gas", "entity": first.entity_id}
        )
    await manager.async_configure(
        flow["flow_id"], {"kind": "gas", "entity": second.entity_id}
    )
    result = await manager.async_configure(
        flow["flow_id"], {"active": "armed", "clear": "armed", "confirm": True}
    )
    assert result["errors"]["active"] == "input_values"
    result = await manager.async_configure(
        flow["flow_id"], {"active": "self_test", "clear": "ready", "confirm": True}
    )
    assert result["errors"]["active"] == "input_values"
    result = await manager.async_configure(
        flow["flow_id"], {"active": "alarm", "clear": "unavailable", "confirm": True}
    )
    assert result["errors"]["active"] == "input_values"
    result = await manager.async_configure(
        flow["flow_id"], {"active": "alarm", "clear": "clear", "confirm": False}
    )
    assert result["errors"]["confirm"] == "input_confirm"
    await manager.async_configure(
        flow["flow_id"], {"active": "alarm", "clear": "clear", "confirm": True}
    )
    await hass.async_block_till_done()
    added = normalized(hass, entry, second)
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    result = await manager.async_configure(
        flow["flow_id"], {"kind": "gas", "entity": second.entity_id}
    )
    assert result["errors"]["entity"] == "already_mapped"
    hass.config_entries.async_remove_subentry(entry, added.config_subentry_id)
    await hass.async_block_till_done()
    assert registry.async_get(added.entity_id) is None


async def test_raw_and_adapter_cannot_both_enroll(hass):
    raw = raw_input(hass, domain="binary_sensor")
    entry = await first_input(hass, raw, "smoke", "on", "off")
    sensor = normalized(hass, entry, raw)
    # The provider later classifies the raw input, so the smoke list offers it too.
    er.async_get(hass).async_update_entity(raw.entity_id, original_device_class="smoke")
    assert _selection(hass, {"source_entity_ids": [raw.entity_id, sensor.entity_id]})[
        1
    ] == {"base": "duplicate_input"}


@pytest.mark.parametrize(
    ("cls", "kind", "unit", "error"),
    [
        ("temperature", "heat", "°C", "input_climate"),
        ("carbon_dioxide", "co", "ppm", "input_climate"),
        ("pm25", "manual", "µg/m³", "input_climate"),
        ("battery", "level", "%", "input_battery"),
        ("carbon_monoxide", "co", "ppm", "input_co_reading"),
        ("moisture", "smoke", None, "input_moisture"),
        ("motion", "manual", None, "input_motion"),
        ("occupancy", "water", None, "input_motion"),
        ("presence", "heat", None, "input_motion"),
        ("door", "manual", None, "input_contact"),
        ("window", "manual", None, "input_contact"),
        ("garage_door", "water", None, "input_contact"),
        ("safety", "gas", None, "input_kind_safety"),
        ("heat", "manual", None, "input_kind_heat"),
        ("gas", "manual", None, "input_kind_gas"),
        ("problem", "manual", None, "input_diagnostic"),
        ("distance", "water", "cm", "input_level_only"),
        ("power", "level", "W", "input_measurement"),
        ("light", "manual", None, "input_type"),
    ],
)
async def test_incompatible_inputs(hass, cls, kind, unit, error):
    sensor = raw_input(
        hass, domain="sensor" if unit else "binary_sensor", cls=cls, unit=unit
    )
    manager = hass.config_entries.flow
    flow = await manager.async_init(DOMAIN, context={"source": "user"})
    await manager.async_configure(flow["flow_id"], {"add_input": True})
    result = await manager.async_configure(
        flow["flow_id"], {"entity": sensor.entity_id, "kind": kind}
    )
    assert result["errors"]["entity"] == error


async def test_edit_level_keeps_selection_and_requires_current_unit(hass):
    raw = raw_input(hass, unit="%")
    hass.states.async_set(raw.entity_id, "90", {"unit_of_measurement": "%"})
    entry = await first_input(hass, raw, "level", 80, 60)
    sensor = normalized(hass, entry, raw)
    await select(hass, entry, {"level_sources": [sensor.entity_id]})
    for bad in ("-1", "101"):
        hass.states.async_set(raw.entity_id, bad, {"unit_of_measurement": "%"})
        await hass.async_block_till_done()
        assert hass.states.get(sensor.entity_id).state == "unavailable"
        assert entry.runtime_data.panel.hazards["level"].rows[0]["status"] == "active"
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY),
        context={"source": "reconfigure", "subentry_id": sensor.config_subentry_id},
    )
    assert flow["step_id"] == "input_level"
    data = {"active": 50, "clear": 25, "confirm": True}
    bad = await manager.async_configure(flow["flow_id"], {**data, "clear": -10})
    assert bad["errors"]["active"] == "input_values"
    er.async_get(hass).async_update_entity(raw.entity_id, unit_of_measurement="cm")
    hass.states.async_set(raw.entity_id, "20", {"unit_of_measurement": "cm"})
    changed = await manager.async_configure(flow["flow_id"], data)
    assert changed["errors"]["confirm"] == "input_unit_changed"
    done = await manager.async_configure(flow["flow_id"], data)
    assert (
        done["type"] is FlowResultType.ABORT
        and done["reason"] == "reconfigure_successful"
    )
    await hass.async_block_till_done()
    assert normalized(hass, entry, raw).id == sensor.id
    assert entry.options["level_sources"] == [sensor.id]
    assert hass.states.get(sensor.entity_id).state == "off"
    assert entry.runtime_data.panel.hazards["level"].rows[0]["status"] == "cleared"


@pytest.mark.parametrize(
    ("platform", "unique", "cls", "kind"),
    [
        ("matter", "node-1-interconnect_smoke-92-9", "smoke", "smoke"),
        ("xiaomi_aqara", "probe", "moisture", "water"),
        ("shelly", "gas", "gas", "gas"),
        ("ecowitt", "soil", "moisture", "water"),
    ],
)
async def test_custom_source_honors_provider_exclusions(
    hass, platform, unique, cls, kind
):
    owner = MockConfigEntry(domain=platform)
    owner.add_to_hass(hass)
    entity = er.async_get(hass).async_get_or_create(
        "binary_sensor",
        platform,
        unique,
        config_entry=owner,
        original_device_class=cls,
    )
    assert not can_map_reading(hass, entity, kind, "states")


async def test_two_water_contacts_from_setup_through_recovery(hass):
    kitchen, garage = [
        raw_input(hass, room + "_water_alert_water_leak", "binary_sensor", "moisture")
        for room in ("kitchen", "garage")
    ]
    for item in (kitchen, garage):
        hass.states.async_set(item.entity_id, "off", {"device_class": "moisture"})
    entry = await first_input(hass, kitchen, "water", "on", "off")
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    await manager.async_configure(
        flow["flow_id"], {"kind": "water", "entity": garage.entity_id}
    )
    result = await manager.async_configure(
        flow["flow_id"], {"active": "on", "clear": "off", "confirm": True}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    sources = [normalized(hass, entry, item) for item in (kitchen, garage)]
    await select(hass, entry, {"water_sources": [s.entity_id for s in sources]})
    panel = entry.runtime_data.panel
    assert len(panel.water.keys) == 2
    for item in (kitchen, garage):
        hass.states.async_set(item.entity_id, "on", {"device_class": "moisture"})
    await hass.async_block_till_done()
    assert sum(row["status"] == "active" for row in panel.water.rows) == 2
    hass.states.async_set(kitchen.entity_id, "off", {"device_class": "moisture"})
    await hass.async_block_till_done()
    assert sum(row["status"] == "active" for row in panel.water.rows) == 1
    assert not panel.linking.active and not panel.runtime.source_statuses
