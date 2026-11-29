"""Synthetic HA registry, config flow and incident/Companion lifecycle for E12 CO."""

from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.config_entries import SOURCE_USER
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.config_flow import _validate_sources
from custom_components.alarmmesh.const import (
    CONF_CO_PHONES,
    CONF_CO_SOURCES,
    CONF_SOURCE_ENTITY_IDS,
    DOMAIN,
)
from custom_components.alarmmesh.runtime import current_source_status, is_local_co_alarm
from custom_components.alarmmesh.status import SourceStatus

PHONE = "mobile_app_simulation_co"
SMOKE = "binary_sensor.simulated_smoke"


@pytest.fixture
def e12(hass):
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)
    registry = er.async_get(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("mqtt", "zigbee2mqtt_simulated_e12")},
        manufacturer="Nous",
        model="Carbon monoxide alarm (E12)",
        name="Simulated E12",
    )
    area = ar.async_get(hass).async_create("Simulated garage")
    dr.async_get(hass).async_update_device(device.id, area_id=area.id)

    def add(domain, prop, cls):
        return registry.async_get_or_create(
            domain,
            "mqtt",
            f"simulated_e12_{prop}_simulator",
            config_entry=owner,
            device_id=device.id,
            original_device_class=cls,
            suggested_object_id=f"simulated_e12_{prop}",
        )

    alarm = add("binary_sensor", "carbon_monoxide", "carbon_monoxide")
    hass.states.async_set(alarm.entity_id, "off", {"friendly_name": "Simulated E12"})
    return alarm, add


async def configure(hass, selection):
    form = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(form["flow_id"], selection)
    assert result["type"] == FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    return result["result"]


@pytest.mark.parametrize("opt_in", [False, True])
async def test_co_lifecycle_and_delivery(hass, e12, opt_in):
    alarm, add = e12
    messages = []

    async def receive(call):
        messages.append(call.data)

    hass.services.async_register("notify", PHONE, receive)
    selection = {CONF_CO_SOURCES: [alarm.entity_id]}
    if opt_in:
        selection[CONF_CO_PHONES] = [PHONE]
    entry = await configure(hass, selection)
    panel = entry.runtime_data.panel
    assert entry.options[CONF_CO_SOURCES] == [alarm.id]
    assert not panel.groups.groups and not panel.effects.settings.value["enabled"]
    assert panel.snapshot()["sources"] == []
    assert panel.co.snapshot()["sources"][0]["state"] == "off"
    for domain, prop, cls, value in (
        ("sensor", "carbon_monoxide_value", "carbon_monoxide", "180"),
        ("binary_sensor", "testing", None, "on"),
        ("binary_sensor", "fault", "problem", "on"),
    ):
        extra = add(domain, prop, cls)
        hass.states.async_set(extra.entity_id, value)
    await hass.async_block_till_done()
    assert panel.co.rows == [] and not messages
    hass.states.async_set(alarm.entity_id, "on", {"friendly_name": "Simulated E12"})
    await hass.async_block_till_done()
    row = panel.co.rows[0]
    incident_id = row["id"]
    assert row["status"] == "active" and row["area"] == "Simulated garage"
    assert not panel.linking.active
    assert len(messages) == int(opt_in)
    if opt_in:
        message = messages[0]
        assert row["phones"] == {PHONE: "accepted"}
        assert "Carbon monoxide" in message["title"] and row["area"] in message["title"]
        assert row["name"] in message["message"]
        assert (
            message["data"]["url"]
            == message["data"]["clickAction"]
            == "/alarmmesh?incident=" + incident_id
        )
    for value in ("unavailable", "unknown"):
        hass.states.async_set(alarm.entity_id, value)
        await hass.async_block_till_done()
        assert panel.co.rows[0]["status"] == "active"
        assert panel.co.snapshot()["sources"][0]["state"] == value
    hass.states.async_set(alarm.entity_id, "off", {"restored": True})
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel
    assert panel.co.rows[0]["status"] == "active"
    hass.states.async_set(alarm.entity_id, "on")
    await hass.async_block_till_done()
    assert len(panel.co.rows) == 1 and len(messages) == int(opt_in)
    hass.states.async_set(alarm.entity_id, "off")
    await hass.async_block_till_done()
    assert panel.co.rows[0]["status"] == "cleared" and panel.co.rows[0]["ended"]
    hass.states.async_set(alarm.entity_id, "on")
    await hass.async_block_till_done()
    assert panel.co.rows[0]["id"] != incident_id and len(messages) == 2 * int(opt_in)


async def test_conflicting_co_identity_in_picker_and_legacy_smoke(hass, e12):
    alarm, add = e12
    reg = er.async_get(hass)
    reg.async_update_entity(alarm.entity_id, device_class="smoke")
    hass.states.async_set(alarm.entity_id, "on", {"device_class": "smoke"})
    form = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    fields = form["data_schema"].schema
    assert alarm.entity_id in fields[CONF_SOURCE_ENTITY_IDS].config["exclude_entities"]
    assert any(
        row["value"] == alarm.entity_id
        for row in fields[CONF_CO_SOURCES].config["options"]
    )
    assert _validate_sources(hass, [alarm.entity_id]) == "wrong_device_class"
    with pytest.raises(InvalidData):
        await hass.config_entries.flow.async_configure(
            form["flow_id"], {CONF_SOURCE_ENTITY_IDS: [alarm.entity_id]}
        )
    for domain, prop in [
        ("binary_sensor", "testing"),
        ("sensor", "carbon_monoxide_value"),
    ]:
        wrong = add(domain, prop, None)
        assert _validate_sources(hass, [wrong.entity_id])
        with pytest.raises(InvalidData):
            await hass.config_entries.flow.async_configure(
                form["flow_id"], {CONF_CO_SOURCES: [wrong.entity_id]}
            )
    hass.config_entries.flow.async_abort(form["flow_id"])
    entry = MockConfigEntry(
        domain=DOMAIN, data={}, options={CONF_SOURCE_ENTITY_IDS: [alarm.entity_id]}
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert current_source_status(hass, alarm.entity_id) is SourceStatus.UNKNOWN
    assert not entry.runtime_data.panel.linking.active
    assert not entry.runtime_data.panel.co.rows


async def test_smoke_and_co_clear_independently(hass, e12):
    alarm, _ = e12
    hass.states.async_set(SMOKE, "off", {"device_class": "smoke"})
    entry = await configure(
        hass, {CONF_SOURCE_ENTITY_IDS: [SMOKE], CONF_CO_SOURCES: [alarm.entity_id]}
    )
    panel = entry.runtime_data.panel
    hass.states.async_set(SMOKE, "on", {"device_class": "smoke"})
    hass.states.async_set(alarm.entity_id, "on")
    await hass.async_block_till_done()
    assert panel.linking.active == {SMOKE}
    assert panel.co.rows[0]["status"] == "active"
    hass.states.async_set(SMOKE, "off", {"device_class": "smoke"})
    await hass.async_block_till_done()
    assert panel.co.rows[0]["status"] == "active"
    hass.states.async_set(SMOKE, "on", {"device_class": "smoke"})
    hass.states.async_set(alarm.entity_id, "off")
    await hass.async_block_till_done()
    assert panel.linking.active == {SMOKE}
    assert panel.co.rows[0]["status"] == "cleared"


async def test_options_rename_and_same_name_replacement(hass, e12):
    alarm, _ = e12
    entry = await configure(hass, {CONF_CO_SOURCES: [alarm.entity_id]})
    reg = er.async_get(hass)
    renamed = "binary_sensor.simulated_renamed_e12"
    reg.async_update_entity(alarm.entity_id, new_entity_id=renamed)
    hass.states.async_set(renamed, "on")
    await hass.async_block_till_done()
    co = entry.runtime_data.panel.co
    assert co.rows[0]["status"] == "active"
    form = await hass.config_entries.options.async_init(entry.entry_id)
    marker = next(k for k in form["data_schema"].schema if k == CONF_CO_SOURCES)
    assert marker.description["suggested_value"] == [renamed]
    hass.config_entries.options.async_abort(form["flow_id"])
    reg.async_remove(renamed)
    reg.async_get_or_create(
        "binary_sensor",
        "test",
        "replacement",
        suggested_object_id="simulated_renamed_e12",
        original_device_class="smoke",
    )
    hass.states.async_set(renamed, "off")
    await hass.async_block_till_done()
    assert co.rows[0]["status"] == "active"
    assert co.snapshot()["sources"][0]["state"] == "unavailable"


@pytest.mark.parametrize("write_error", [OSError("simulation"), None])
async def test_storage_failure_blocks_dispatch(hass, e12, write_error):
    alarm, _ = e12
    received = AsyncMock()

    async def phone(call):
        await received()

    hass.services.async_register("notify", PHONE, phone)
    entry = await configure(
        hass, {CONF_CO_SOURCES: [alarm.entity_id], CONF_CO_PHONES: [PHONE]}
    )
    co = entry.runtime_data.panel.co
    with patch.object(
        type(co.store), "async_save", new=AsyncMock(side_effect=write_error)
    ):
        hass.states.async_set(alarm.entity_id, "on")
        await hass.async_block_till_done()
    received.assert_not_awaited()
    assert co.storage_error and co.rows[0]["status"] == "active"


@pytest.mark.parametrize("following", ["unavailable", "off"])
async def test_alarm_and_immediate_followup_keep_one_phone_event(hass, e12, following):
    alarm, _ = e12
    messages = []

    async def phone(call):
        messages.append(call.data)

    hass.services.async_register("notify", PHONE, phone)
    entry = await configure(
        hass, {CONF_CO_SOURCES: [alarm.entity_id], CONF_CO_PHONES: [PHONE]}
    )
    hass.states.async_set(alarm.entity_id, "on")
    hass.states.async_set(alarm.entity_id, following)
    await hass.async_block_till_done()
    rows = entry.runtime_data.panel.co.rows
    assert len(messages) == len(rows) == 1
    assert messages[0]["data"]["url"].endswith(rows[0]["id"])
    assert rows[0]["status"] == ("active" if following == "unavailable" else "cleared")


async def test_smoke_notification_subscription_does_not_authorize_co(hass, e12):
    alarm, _ = e12
    received = []

    async def phone(call):
        received.append(call.data)

    hass.services.async_register("notify", PHONE, phone)
    entry = await configure(hass, {CONF_CO_SOURCES: [alarm.entity_id]})
    panel = entry.runtime_data.panel
    await panel.effects.settings.save(
        {
            "enabled": True,
            "recovery": True,
            "recipients": [{"service": PHONE, "enabled": True}],
        },
        0,
        True,
    )
    hass.states.async_set(alarm.entity_id, "on")
    await hass.async_block_till_done()
    assert panel.co.rows[0]["status"] == "active" and not received


async def test_failed_phone_does_not_block_second_phone_or_replay(hass, e12):
    alarm, _ = e12
    other = "mobile_app_simulated_backup"
    calls = []

    async def phone(call):
        calls.append(call.service)
        if call.service == PHONE:
            raise RuntimeError("simulated receiver failure")

    for service in (PHONE, other):
        hass.services.async_register("notify", service, phone)
    entry = await configure(
        hass, {CONF_CO_SOURCES: [alarm.entity_id], CONF_CO_PHONES: [PHONE, other]}
    )
    hass.states.async_set(alarm.entity_id, "on")
    await hass.async_block_till_done()
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.panel.co.rows[0]["phones"] == {
        PHONE: "failed",
        other: "accepted",
    }
    assert sorted(calls) == sorted([PHONE, other])


@pytest.mark.parametrize(
    ("platform", "unique_id", "native_class", "domain", "eligible"),
    [
        ("zha", "local-zone", "carbon_monoxide", "binary_sensor", True),
        ("zwave_js", "local-co", "carbon_monoxide", "binary_sensor", True),
        (
            "matter",
            "node-1-SmokeCoAlarmCOStateSensor-92-2",
            "carbon_monoxide",
            "binary_sensor",
            True,
        ),
        (
            "matter",
            "node-1-SmokeCoAlarmInterconnectCOAlarmSensor-92-9",
            "carbon_monoxide",
            "binary_sensor",
            False,
        ),
        (
            "mqtt",
            "sim_co_carbon_monoxide_zigbee2mqtt",
            "carbon_monoxide",
            "binary_sensor",
            True,
        ),
        ("mqtt", "sim_co_test_zigbee2mqtt", "carbon_monoxide", "binary_sensor", False),
        ("mqtt", "sim_co_co_zigbee2mqtt", "carbon_monoxide", "sensor", False),
        ("zha", "air-quality", "carbon_dioxide", "sensor", False),
        ("zha", "diagnostic", "problem", "binary_sensor", False),
    ],
)
async def test_native_co_source_identity(
    hass, platform, unique_id, native_class, domain, eligible
):
    owner = MockConfigEntry(domain=platform)
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={
            (platform, "zigbee2mqtt_sim_co" if platform == "mqtt" else "simulation")
        },
    )
    registry = er.async_get(hass)
    entity = registry.async_get_or_create(
        domain,
        platform,
        unique_id,
        config_entry=owner,
        device_id=device.id,
        original_device_class=native_class,
    )
    assert is_local_co_alarm(hass, entity) is eligible
    entity = registry.async_update_entity(
        entity.entity_id, device_class="carbon_monoxide"
    )
    assert is_local_co_alarm(hass, entity) is eligible
    if eligible:
        entity = registry.async_update_entity(
            entity.entity_id, disabled_by=er.RegistryEntryDisabler.USER
        )
        assert not is_local_co_alarm(hass, entity)


async def test_combo_device_keeps_separate_selectable_alarms(hass):
    owner = MockConfigEntry(domain="mqtt")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id,
        identifiers={("mqtt", "zigbee2mqtt_combination")},
        name="Simulated combo",
    )
    registry = er.async_get(hass)
    smoke, co = [
        registry.async_get_or_create(
            "binary_sensor",
            "mqtt",
            f"combination_{kind}_sim",
            config_entry=owner,
            device_id=device.id,
            original_device_class=kind,
        )
        for kind in ("smoke", "carbon_monoxide")
    ]
    for item in (smoke, co):
        hass.states.async_set(
            item.entity_id, "off", {"device_class": item.original_device_class}
        )
    entry = await configure(
        hass,
        {CONF_SOURCE_ENTITY_IDS: [smoke.entity_id], CONF_CO_SOURCES: [co.entity_id]},
    )
    panel = entry.runtime_data.panel
    for item in (smoke, co):
        hass.states.async_set(
            item.entity_id, "on", {"device_class": item.original_device_class}
        )
    await hass.async_block_till_done()
    snap = panel.snapshot()
    assert (
        snap["sources"][0]["device_id"]
        == snap["carbon_monoxide"]["sources"][0]["device_id"]
        == device.id
    )
    assert (
        panel.linking.active == {smoke.entity_id}
        and panel.co.rows[0]["status"] == "active"
    )
    hass.states.async_set(smoke.entity_id, "off", {"device_class": "smoke"})
    await hass.async_block_till_done()
    assert not panel.linking.active and panel.co.rows[0]["status"] == "active"
    assert not panel.groups.groups and not panel.effects.settings.value["enabled"]
