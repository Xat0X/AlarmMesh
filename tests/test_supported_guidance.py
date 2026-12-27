"""Point supported detectors to their regular list instead of a custom input."""

from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.const import EntityCategory
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.const import DOMAIN
from custom_components.alarmmesh.custom_inputs import SUBENTRY


def nous_e12(hass):
    """The Nous E12 from issue #1 as Zigbee2MQTT registers it, without a broker."""
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("mqtt", "zigbee2mqtt_0xa4c138co")},
        manufacturer="Nous",
        model="E12",
        name="CO melder",
    )
    registry = er.async_get(hass)

    def create(domain, prop, **extra):
        return registry.async_get_or_create(
            domain,
            "mqtt",
            f"0xa4c138co_{prop}_zigbee2mqtt",
            config_entry=owner,
            device_id=device.id,
            suggested_object_id=f"co_melder_{prop}",
            **extra,
        )

    entities = {
        "alarm": create(
            "binary_sensor", "carbon_monoxide", original_device_class="carbon_monoxide"
        ),
        "battery": create(
            "sensor",
            "battery",
            original_device_class="battery",
            unit_of_measurement="%",
            entity_category=EntityCategory.DIAGNOSTIC,
        ),
        "ppm": create(
            "sensor",
            "co",
            original_device_class="carbon_monoxide",
            unit_of_measurement="ppm",
        ),
        "test": create("binary_sensor", "self_test"),
    }
    assert entities["alarm"].entity_id == "binary_sensor.co_melder_carbon_monoxide"
    for entity in entities.values():
        hass.states.async_set(entity.entity_id, "off")
    return entities


def alarmmesh_entry(hass, **options):
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=DOMAIN,
        options={"source_entity_ids": [], **options},
    )
    entry.add_to_hass(hass)
    return entry


def suggested(result):
    return {
        str(key): key.description["suggested_value"]
        for key in result["data_schema"].schema
        if key.description and "suggested_value" in key.description
    }


async def custom_input(hass, entry, entity, kind):
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    assert flow["step_id"] == "input_source"
    return await manager.async_configure(
        flow["flow_id"], {"kind": kind, "entity": entity.entity_id}
    )


async def test_e12_in_custom_input_points_to_co_list_and_keeps_choice(hass):
    e12 = nous_e12(hass)
    entry = alarmmesh_entry(hass)
    result = await custom_input(hass, entry, e12["alarm"], "co")
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "input_supported"
    assert result["errors"] == {"entity": "supported_co"}
    assert suggested(result) == {
        "kind": "co",
        "entity": "binary_sensor.co_melder_carbon_monoxide",
    }
    # Staying in the wizard with the same choice repeats the guidance only.
    again = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"kind": "co", "entity": e12["alarm"].entity_id}
    )
    assert again["step_id"] == "input_supported"
    assert again["errors"] == {"entity": "supported_co"}
    assert not entry.subentries
    # A wrong alarm type still names the list where this detector belongs.
    smoke = await custom_input(hass, entry, e12["alarm"], "smoke")
    assert smoke["errors"] == {"entity": "supported_co"}
    assert suggested(smoke)["kind"] == "smoke"


async def test_e12_other_entities_are_not_offered_as_the_detector(hass):
    e12 = nous_e12(hass)
    entry = alarmmesh_entry(hass)
    for name in ("battery", "ppm", "test"):
        result = await custom_input(hass, entry, e12[name], "co")
        assert result["step_id"] == "input_supported", name
        assert result["errors"] == {"entity": "device_supported"}, name
        assert suggested(result)["entity"] == e12[name].entity_id


async def test_selected_e12_is_reported_as_followed(hass):
    e12 = nous_e12(hass)
    entry = alarmmesh_entry(hass, co_sources=[e12["alarm"].id])
    result = await custom_input(hass, entry, e12["alarm"], "co")
    assert result["errors"] == {"entity": "followed_co"}


async def test_e12_through_configure_selects_the_co_detector(hass):
    e12 = nous_e12(hass)
    entry = alarmmesh_entry(hass)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    choices = {
        option["value"]
        for key, value in flow["data_schema"].schema.items()
        if str(key) == "co_sources"
        for option in value.config["options"]
    }
    assert choices == {e12["alarm"].entity_id}
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"], {"co_sources": [e12["alarm"].entity_id]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["co_sources"] == [e12["alarm"].id]


async def test_first_setup_returns_to_list_with_e12_selected(hass):
    e12 = nous_e12(hass)
    manager = hass.config_entries.flow
    flow = await manager.async_init(DOMAIN, context={"source": "user"})
    result = await manager.async_configure(flow["flow_id"], {"add_input": True})
    choose = {"kind": "co", "entity": e12["alarm"].entity_id}
    result = await manager.async_configure(flow["flow_id"], choose)
    assert result["step_id"] == "input_supported"
    assert result["errors"] == {"entity": "supported_co"}
    assert suggested(result) == choose
    result = await manager.async_configure(
        flow["flow_id"], {**choose, "use_list": True}
    )
    assert result["step_id"] == "user"
    assert suggested(result)["co_sources"] == [e12["alarm"].entity_id]
    result = await manager.async_configure(
        flow["flow_id"], {"co_sources": [e12["alarm"].entity_id]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert result["result"].options["co_sources"] == [e12["alarm"].id]
    assert not result["result"].subentries


async def test_custom_input_still_accepts_a_real_candidate(hass):
    owner = MockConfigEntry(domain="simulated_bridge")
    owner.add_to_hass(hass)
    registry = er.async_get(hass)
    float_switch = registry.async_get_or_create(
        "binary_sensor",
        owner.domain,
        "basement_float",
        config_entry=owner,
        original_device_class="moisture",
        suggested_object_id="kelder_vlotter",
    )
    diagnostic = registry.async_get_or_create(
        "binary_sensor",
        owner.domain,
        "bridge_problem",
        config_entry=owner,
        original_device_class="problem",
        entity_category=EntityCategory.DIAGNOSTIC,
        suggested_object_id="bridge_problem",
    )
    hass.states.async_set(float_switch.entity_id, "off")
    entry = alarmmesh_entry(hass)
    rejected = await custom_input(hass, entry, diagnostic, "water")
    assert rejected["step_id"] == "input_source"
    assert rejected["errors"] == {"entity": "input_diagnostic"}
    assert suggested(rejected) == {"kind": "water", "entity": diagnostic.entity_id}
    result = await hass.config_entries.subentries.async_configure(
        rejected["flow_id"], {"kind": "water", "entity": float_switch.entity_id}
    )
    assert result["step_id"] == "input_values"
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"active": "on", "clear": "off", "confirm": True}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    (sub,) = entry.subentries.values()
    assert sub.data["source"] == float_switch.id
    assert sub.data["kind"] == "water"


async def test_issue_10_manual_alarm_rejects_motion_and_recovers_in_place(hass):
    owner = MockConfigEntry(domain="simulated_bridge")
    owner.add_to_hass(hass)
    registry = er.async_get(hass)

    def source(name, cls):
        item = registry.async_get_or_create(
            "binary_sensor",
            owner.domain,
            name,
            config_entry=owner,
            original_device_class=cls,
            suggested_object_id=name,
        )
        hass.states.async_set(item.entity_id, "off", {"device_class": cls})
        return item

    motion = source("button", "motion")
    contact = source("window", "window")
    button = source("motion", "safety")
    # A display override or a misleading name cannot turn a PIR into a button.
    registry.async_update_entity(motion.entity_id, device_class="safety")
    entry = alarmmesh_entry(hass)
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    choice = {"kind": "manual", "name": "Help"}
    before = dict(entry.options)
    for item, reason in ((motion, "input_motion"), (contact, "input_contact")):
        values = {**choice, "entity": item.entity_id}
        rejected = await manager.async_configure(flow["flow_id"], values)
        assert rejected["step_id"] == "input_source"
        assert rejected["errors"] == {"entity": reason}
        assert suggested(rejected) == values
        assert {str(k): k.default() for k in rejected["data_schema"].schema} == values
        assert not entry.subentries
        assert dict(entry.options) == before
        assert hass.states.is_state(item.entity_id, "off")
    ok = await manager.async_configure(
        flow["flow_id"], {**choice, "entity": button.entity_id}
    )
    assert ok["step_id"] == "input_values"
    readings = {"active": "on", "clear": "off"}
    check = await manager.async_configure(flow["flow_id"], readings)
    assert check["errors"] == {"confirm": "input_confirm"}
    assert not entry.subentries
    saved = await manager.async_configure(
        flow["flow_id"], {**readings, "confirm": True}
    )
    assert saved["type"] is FlowResultType.CREATE_ENTRY
    (sub,) = entry.subentries.values()
    assert sub.title == "Help"
    assert sub.data["source"] == button.id
    assert sub.data["kind"] == "manual"
    assert dict(entry.options) == before


async def test_issue_6_water_form_and_retry(hass):
    entry = alarmmesh_entry(hass)
    registry = er.async_get(hass)

    def contact(platform, name):
        owner = MockConfigEntry(domain=platform)
        owner.add_to_hass(hass)
        device = dr.async_get(hass).async_get_or_create(
            config_entry_id=owner.entry_id, identifiers={(platform, name)}
        )
        item = registry.async_get_or_create(
            "binary_sensor",
            platform,
            name,
            config_entry=owner,
            device_id=device.id,
            original_device_class="moisture",
            suggested_object_id=name,
        )
        hass.states.async_set(item.entity_id, "off", {"device_class": "moisture"})
        return item

    kitchen = contact("xiaomi_aqara", "kitchen_water_alert_water_leak")
    manager = hass.config_entries.subentries
    flow = await manager.async_init(
        (entry.entry_id, SUBENTRY), context={"source": "user"}
    )
    values = {"kind": "water", "entity": kitchen.entity_id, "name": "Kitchen"}
    error = await manager.async_configure(flow["flow_id"], values)
    assert error["errors"] == {"entity": "input_initial_dry"}
    assert suggested(error) == values
    assert {str(k): k.default() for k in error["data_schema"].schema} == values
    assert not entry.subentries
    for name in ("kitchen", "garage"):
        raw = contact("simulated_bridge", name)
        data = {"kind": "water", "entity": raw.entity_id}
        next_step = (
            await manager.async_configure(flow["flow_id"], data)
            if name == "kitchen"
            else await custom_input(hass, entry, raw, "water")
        )
        assert next_step["step_id"] == "input_values"
        assert suggested(next_step) == {"active": "on", "clear": "off"}
        await manager.async_configure(
            next_step["flow_id"], {"active": "on", "clear": "off", "confirm": True}
        )
    assert [sub.data["kind"] for sub in entry.subentries.values()] == ["water"] * 2
    zha = contact("zha", "laundry")
    result = await custom_input(hass, entry, zha, "water")
    assert result["step_id"] == "water_list"
    assert result["description_placeholders"]["entity"] == zha.entity_id
    retry = await manager.async_configure(result["flow_id"], {"confirm_water": False})
    assert retry["errors"] == {"confirm_water": "confirm_water"}
    assert "water_sources" not in entry.options
    saved = await manager.async_configure(result["flow_id"], {"confirm_water": True})
    assert saved["reason"] == "water_added"
    await hass.async_block_till_done()
    assert entry.options["water_sources"] == [zha.id]
    assert len(entry.subentries) == 2
    result = await custom_input(hass, entry, zha, "water")
    assert result["errors"] == {"entity": "followed_water"}
    assert suggested(result)["kind"] == "water"

    second = contact("zha", "basement")
    step = await custom_input(hass, entry, second, "water")
    assert step["step_id"] == "water_list"
    await manager.async_configure(step["flow_id"], {"confirm_water": True})
    await hass.async_block_till_done()
    assert entry.options["water_sources"] == [zha.id, second.id]
    assert len(entry.subentries) == 2
    third = contact("zha", "wetroom")
    step = await custom_input(hass, entry, third, "water")
    registry.async_remove(third.entity_id)
    aborted = await manager.async_configure(step["flow_id"], {"confirm_water": True})
    assert aborted["reason"] == "water_changed"
    assert entry.options["water_sources"] == [zha.id, second.id]
