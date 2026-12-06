"""Real HA MQTT discovery + offline ZHA actions. Only a private synthetic broker.

Not a running Zigbee2MQTT instance, coordinator, pairing or hardware test.
The wrapper creates the broker alias exclusively on this run's internal network.
"""

import argparse
import asyncio
import json
import sys
import traceback
from importlib.metadata import version
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, Mock
from uuid import uuid4

import paho.mqtt.client as paho
from check_runtime import require

from homeassistant import bootstrap
from homeassistant.config_entries import SOURCE_USER
from homeassistant.const import EVENT_STATE_CHANGED, __version__
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from homeassistant.runner import RuntimeConfig

# Expected HA commands and wire payloads are independent of AlarmMesh profiles.
MQTT = (
    (
        "Heiman",
        "S1-M",
        "select",
        "siren_for_automation_only",
        ["stop", "smoke_siren", "co_siren"],
        "stop",
        None,
        "smoke_siren",
        "heiman_cascade_mqtt",
    ),
    (
        "Aqara",
        "JY-GZ-03AQ",
        "select",
        "buzzer",
        ["alarm", "mute"],
        "mute",
        ("switch", "linkage_alarm"),
        "alarm",
        "aqara_mqtt",
    ),
    (
        "Heiman",
        "HS15A-M",
        "siren",
        "warning",
        [],
        "off",
        None,
        {"warning": {"mode": "burglar", "duration": 60}},
        "ias_mqtt",
    ),
    (
        "Bosch",
        "8750001213",
        "select",
        "alarm",
        ["stop", "pre_alarm", "fire", "burglar"],
        "stop",
        None,
        "fire",
        "bosch_twinguard_mqtt",
    ),
    (
        "Bosch",
        "BSD-2",
        "siren",
        "alarm_control",
        [],
        "off",
        ("switch", "broadcast_alarms", "off"),
        "smoke",
        "bosch_bsd_mqtt",
    ),
    (
        "ShinaSystem",
        "FAM-300Z",
        "switch",
        "force_smoke_alarm",
        [],
        "OFF",
        ("binary_sensor", "remote_control_permission"),
        "ON",
        "shina_mqtt",
    ),
)


async def zha_checks(passed):
    """Execute actual installed ZHA action methods and an actual Aqara quirk.

    Discovery/initialization is tested separately with HA registry fixtures. These
    action objects are initialized only for the method under test. Endpoint I/O
    and event emission are replaced; no application/controller is started.
    """
    import zigpy.types as t
    from zha.application.platforms.button import AqaraSelfTestButton
    from zha.application.platforms.siren import AdvancedSiren, BasicSiren
    from zha.application.platforms.switch import AqaraBuzzerManualAlarm
    from zhaquirks.xiaomi.aqara.smoke import LumiSensorSmokeAcn03, OppleCluster
    from zigpy.device import Device
    from zigpy.zcl.clusters.security import IasWd, IasZone, WarningMode
    from zigpy.zcl.foundation import Status, WriteAttributesStatusRecord

    app = MagicMock()
    app.get_sequence.return_value = 1
    base = Device(app, t.EUI64.convert("00:00:00:00:00:00:00:01"), 0x1234)
    base.manufacturer, base.model = "LUMI", "lumi.sensor_smoke.acn03"
    for ep_id, signature in LumiSensorSmokeAcn03.signature["endpoints"].items():
        ep = base.add_endpoint(ep_id)
        ep.profile_id, ep.device_type = (
            signature["profile_id"],
            signature["device_type"],
        )
        for cluster in signature["input_clusters"]:
            ep.add_input_cluster(cluster)
        for cluster in signature["output_clusters"]:
            ep.add_output_cluster(cluster)
    device = LumiSensorSmokeAcn03(app, base.ieee, base.nwk, base)
    endpoint = device.endpoints[1]
    opple = endpoint.in_clusters[OppleCluster.cluster_id]
    zone = endpoint.in_clusters[IasZone.cluster_id]
    opple.update_attribute(0x013A, 0)
    for attr in (0x013D, 0x014C, 0x0127):
        opple.update_attribute(attr, 1)
        require(not zone.get("zone_status"), "Buzzer/linkage/test became smoke")
    opple.update_attribute(0x013A, 1)
    require(bool(zone.get("zone_status")), "Aqara quirk did not map real smoke")
    opple.update_attribute(0x013A, 0)
    require(not zone.get("zone_status"), "Aqara smoke did not clear")
    passed("zha_actual_aqara_quirk_status_separation")

    # Retain real cluster serialization; the endpoint request is the I/O boundary.
    endpoint.request = AsyncMock(
        return_value=([WriteAttributesStatusRecord(status=Status.SUCCESS)],)
    )
    switch = object.__new__(AqaraBuzzerManualAlarm)
    switch._cluster = opple
    switch.maybe_emit_state_changed_event = Mock()
    await switch.async_turn_on()
    require(
        endpoint.request.await_count == 1, "Aqara action did not reach mocked endpoint"
    )
    data = endpoint.request.call_args.kwargs["data"]
    require(b"\x3d\x01" in data, "Unexpected Aqara attribute serialized")
    require(
        b"\x26\x01" not in data and b"\x27\x01" not in data, "Mute/self-test serialized"
    )
    passed("zha_actual_aqara_switch_action")

    self_test = object.__new__(AqaraSelfTestButton)
    self_test._cluster = opple
    before = endpoint.request.await_count
    await self_test.async_press()
    require(
        endpoint.request.await_count == before + 1,
        "Aqara built-in test missed endpoint",
    )
    data = endpoint.request.call_args.kwargs["data"]
    require(
        b"\x27\x01" in data and b"\x26\x01" not in data and b"\x3d\x01" not in data,
        "Self-test serialized a mute/sounder command",
    )
    passed("zha_actual_aqara_selftest_button")

    for cls, kwargs, name in (
        (BasicSiren, {"duration": 60}, "zha_actual_basic_ias_action"),
        (
            AdvancedSiren,
            {"duration": 60, "tone": WarningMode.Burglar},
            "zha_actual_advanced_ias_action",
        ),
    ):
        action = object.__new__(cls)
        action._cluster = IasWd(endpoint)
        original = action._cluster.start_warning

        async def serialize_warning(original=original, **parameters):
            return await original(**parameters)

        action._cluster.start_warning = AsyncMock(side_effect=serialize_warning)
        previous_requests = endpoint.request.await_count
        action._off_listener = None
        action._tracked_handles = []
        action.maybe_emit_state_changed_event = Mock()
        if cls is AdvancedSiren:
            from zigpy.zcl.clusters.security import SirenLevel, Strobe, StrobeLevel

            action.defaults = dict.fromkeys(
                (WarningMode, SirenLevel, Strobe, StrobeLevel)
            )
        await action.async_turn_on(**kwargs)
        sent = action._cluster.start_warning.call_args.kwargs
        require(
            sent["warning_duration"] == 60
            and sent["warning"].mode == WarningMode.Burglar,
            "Unsafe IAS tone/duration",
        )
        require(action._cluster.start_warning.await_count == 1, "Duplicate IAS command")
        require(
            endpoint.request.await_count == previous_requests + 1,
            "IAS serialization did not reach mock endpoint",
        )
        if cls is BasicSiren:
            await action.async_turn_off()
            stop = action._cluster.start_warning.call_args.kwargs
            require(
                endpoint.request.await_count == previous_requests + 2
                and stop["warning"].mode == WarningMode.Stop
                and not action._attr_is_on,
                "Lover ZHA siren failed to serialize an IAS stop to the mock endpoint",
            )
        action._cancel_off_listener()
        passed(name)


async def until_state(hass, predicate):
    changed = asyncio.Event()

    @callback
    def observed(_event):
        changed.set()

    remove = hass.bus.async_listen(EVENT_STATE_CHANGED, observed)
    try:
        async with asyncio.timeout(10):
            while not predicate():
                await changed.wait()
                changed.clear()
    finally:
        remove()


async def mqtt_source_checks(
    hass,
    publish,
    messages,
    binary_source,
    vendor,
    model,
    domain,
    properties,
    diagnostic,
):
    """Exercise the source picker and smoke states using isolated MQTT discovery."""
    from custom_components.alarmmesh.const import CONF_SOURCE_ENTITY_IDS, DOMAIN

    uid = "simulated_" + vendor.lower()
    topic = "alarmmesh_simulation/" + uid
    device = {
        "identifiers": [f"zigbee2mqtt_{uid}"],
        "manufacturer": vendor,
        "model_id": model,
        "model": model,
        "name": "SIMULATED " + vendor,
    }
    registry = er.async_get(hass)
    binary = domain == "binary_sensor"
    clear, alarm = (False, True) if binary else ("normal", "alarm")
    values = dict.fromkeys(properties, clear)
    values[diagnostic] = "check_success" if diagnostic == "checking_result" else "ok"

    def unique(prop):
        return f"{uid}_{prop}_alarmmesh_simulation"

    def entity(prop):
        return registry.async_get_entity_id(
            "sensor" if prop == diagnostic else domain, "mqtt", unique(prop)
        )

    for prop in values:
        platform = "sensor" if prop == diagnostic else domain
        template = "{{ value_json." + prop
        config = {
            "unique_id": unique(prop),
            "device": device,
            "name": prop,
            "state_topic": topic,
            "availability_topic": f"{topic}/{prop}/availability",
            "value_template": template + " }}",
        }
        if platform == "binary_sensor":
            config.update(
                value_template=template + " | string | lower }}",
                payload_on="true",
                payload_off="false",
            )
        await publish(f"homeassistant/{platform}/{unique(prop)}/config", config)
        await publish(f"{topic}/{prop}/availability", "online")
    await publish(topic, values)

    await until_state(
        hass,
        lambda: (
            all(
                entity(p)
                and hass.states.is_state(entity(p), "off" if binary else "normal")
                for p in properties
            )
            and entity(diagnostic)
        ),
    )
    sources = [entity(p) for p in properties]
    flow = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    listed = next(iter(flow["data_schema"].schema.values())).config["include_entities"]
    require(
        set(sources + [binary_source]).issubset(listed)
        and entity(diagnostic) not in listed,
        "Incorrect source picker",
    )
    flow = await hass.config_entries.flow.async_configure(
        flow["flow_id"], {CONF_SOURCE_ENTITY_IDS: sources}
    )
    require(flow["type"] is FlowResultType.CREATE_ENTRY, f"{model} selection rejected")
    entry = flow["result"]
    await hass.async_block_till_done()
    await entry.runtime_data.panel.groups.async_mutate(
        {
            "operation": "create",
            "revision": 0,
            "name": "Simulated " + vendor,
            "members": sources,
        },
        tuple(sources),
    )
    require(
        await hass.config_entries.async_reload(entry.entry_id), f"{model} reload failed"
    )
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel

    async def expect(states, smoke, availability):
        await until_state(
            hass,
            lambda: (
                [entry.runtime_data.source_statuses[src].name for src in sources]
                == states
            ),
        )
        snapshot = panel.snapshot()
        expected = {"smoke": smoke, "availability": availability}
        require(
            snapshot["result"] == expected
            and snapshot["groups"][0]["result"] == expected,
            "Incorrect group/overview state",
        )
        require(len(snapshot["sources"]) == len(sources), "Incorrect source count")
        for row in snapshot["sources"]:
            require(
                not row["identity_changed"]
                and row["capability"]["origin"] == "zigbee2mqtt"
                and row["capability"]["controls"] == []
                and not row["selftest"]["available"],
                "Unexpected identity or control",
            )
        require(
            not snapshot["groups"][0]["linking"]["enabled"] and messages.empty(),
            "Unexpected device command",
        )

    async def update(prop, value):
        values[prop] = value
        await publish(topic, values)

    idle, active = "NO_SMOKE_REPORTED", "SMOKE_REPORTED"
    first = properties[0]
    await expect([idle] * len(sources), idle, "COMPLETE")
    await update(first, alarm)
    if binary:
        second = properties[1]
        await expect([active, idle], active, "COMPLETE")
        await update(second, alarm)
        await expect([active, active], active, "COMPLETE")
        await update(first, clear)
        await expect([idle, active], active, "COMPLETE")
        await publish(f"{topic}/{first}/availability", "offline")
        await expect(["UNREACHABLE", active], active, "INCOMPLETE")
        await update(second, clear)
        await expect(["UNREACHABLE", idle], "INDETERMINATE", "INCOMPLETE")
    else:
        await expect([active], active, "COMPLETE")
        await publish(f"{topic}/{first}/availability", "offline")
        await expect(["UNREACHABLE"], "INDETERMINATE", "INCOMPLETE")
        await update(first, clear)
    await publish(f"{topic}/{first}/availability", "online")
    await expect([idle] * len(sources), idle, "COMPLETE")
    if not binary:
        await update(first, "unexpected")
        await expect(["UNKNOWN"], "INDETERMINATE", "INCOMPLETE")
    opts = await hass.config_entries.options.async_init(entry.entry_id)
    require(
        set(sources).issubset(
            next(iter(opts["data_schema"].schema.values())).config["include_entities"]
        ),
        "Missing in options",
    )
    hass.config_entries.options.async_abort(opts["flow_id"])
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()


async def mqtt_incident_checks(
    hass, publish, messages, vendor, model, smoke_source, smoke_payload, *, kind="co"
):
    """Actual HA MQTT discovery and delivery to a local in-memory phone service."""
    from custom_components.alarmmesh.const import CONF_SOURCE_ENTITY_IDS, DOMAIN
    from custom_components.alarmmesh.panel import save_hazard_routing

    prop, device_class = {
        "co": ("carbon_monoxide", "carbon_monoxide"),
        "water": ("water_leak", "moisture"),
        "heat": ("smoke", "smoke"),
        "gas": ("gas", "gas"),
        "level": ("liquid_state", None),
        "manual": ("sos", "safety"),
    }[kind]
    if model in {"W04-Z10T", "W10-Z10T"}:
        prop, device_class = "alarm_status", None
    active_text = {"alarm_status": "alarm", "liquid_state": "high"}.get(prop)
    domain = "sensor" if active_text else "binary_sensor"
    clear_text = "normal" if active_text else "off"
    source_option = kind + "_sources"
    key = "simulated_" + model.lower().replace("-", "_")
    uid = f"{key}_{prop}_alarmmesh_simulation"
    topic = f"alarmmesh_simulation/{key}"
    await publish(
        f"homeassistant/{domain}/{uid}/config",
        {
            "unique_id": uid,
            "name": f"SIMULATED {model} {prop}",
            **({"device_class": device_class} if device_class else {}),
            "device": {
                "identifiers": [f"zigbee2mqtt_{key}"],
                "manufacturer": vendor,
                "model_id": model,
                "model": model,
            },
            "availability_topic": topic + "/availability",
            "state_topic": topic,
            "value_template": "{{ value_json." + prop + " | string | lower }}",
            **(
                {"payload_on": "true", "payload_off": "false"}
                if domain == "binary_sensor"
                else {}
            ),
        },
    )
    await publish(topic + "/availability", "online")
    await publish(topic, {prop: clear_text if active_text else False})
    reg = er.async_get(hass)

    def source():
        return reg.async_get_entity_id(domain, "mqtt", uid)

    await until_state(
        hass,
        lambda: source() and hass.states.is_state(source(), clear_text),
    )
    phone = "mobile_app_simulated_" + prop
    received = []

    async def receive(call):
        received.append(call.data)

    hass.services.async_register("notify", phone, receive)
    flow = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    require(
        any(
            row["value"] == source()
            for row in flow["data_schema"].schema[source_option].config["options"]
        ),
        f"Discovered {model} missing from {prop} picker",
    )
    selection = {source_option: [source()]}
    if smoke_source:
        selection[CONF_SOURCE_ENTITY_IDS] = [smoke_source]
    flow = await hass.config_entries.flow.async_configure(flow["flow_id"], selection)
    require(flow["type"] is FlowResultType.CREATE_ENTRY, f"{prop} setup rejected")
    entry = flow["result"]
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel

    route = {"revision": 0, "kind": kind, "operation": "defaults", "phones": [phone]}
    if kind in ("co", "water"):
        route.update(
            operation="create",
            name="Simulation",
            members=list(entry.options[source_option]),
        )
    save_hazard_routing(hass, entry, route)
    incidents = panel.hazards[kind]
    require(
        incidents.snapshot()["sources"][0]["phones"] == [phone],
        "Unexpected practice route",
    )

    async def set_smoke(active):
        await publish(
            "alarmmesh_simulation/synthetic0", {**smoke_payload, "smoke": active}
        )
        await until_state(
            hass, lambda: hass.states.is_state(smoke_source, "on" if active else "off")
        )
        await hass.async_block_till_done()

    if smoke_source:
        await set_smoke(True)
    for value, online, expected in [
        (True, True, "on"),
        (True, False, "unavailable"),
        (True, True, "on"),
        (False, True, "off"),
    ]:
        await publish(topic + "/availability", "online" if online else "offline")
        payload = (active_text if value else clear_text) if active_text else value
        await publish(topic, {prop: payload})
        await until_state(
            hass,
            lambda expected=expected: hass.states.is_state(
                source(),
                {"on": active_text or "on", "off": clear_text}.get(expected, expected),
            ),
        )
        await hass.async_block_till_done()
        rows = incidents.snapshot()["incidents"]
        require(
            len(rows) == 1
            and rows[0]["status"] == ("cleared" if expected == "off" else "active"),
            f"Incorrect {prop} incident lifecycle",
        )
        require(
            panel.linking.active == ({smoke_source} if smoke_source else set())
            and not panel.effects.settings.value["enabled"]
            and not panel.groups.groups
            and messages.empty(),
            f"{prop} affected smoke tracking or activated an output",
        )
        if smoke_source and expected == "unavailable":
            await set_smoke(False)
            require(
                not panel.linking.active and incidents.rows[0]["status"] == "active",
                f"Smoke clearance erased an active but unreachable {prop} alarm",
            )
            await set_smoke(True)
    if smoke_source:
        await set_smoke(False)
    expected_url = "/alarmmesh-incident?incident=" + rows[0]["id"]
    require(
        len(received) == 1 and received[0]["data"]["url"] == expected_url,
        "Missing, duplicated or incorrectly linked simulated phone notification",
    )
    await hass.config_entries.async_remove(entry.entry_id)
    hass.services.async_remove("notify", phone)
    await hass.async_block_till_done()


async def custom_input_checks(hass, publish, messages, *, bacchus=False):
    """MQTT level inputs through discovery, setup, routing and recovery."""
    from custom_components.alarmmesh.panel import save_hazard_routing

    uid = "simulated_bacchus" if bacchus else "simulated_unlisted_tank"
    topic = f"alarmmesh_simulation/{uid}"
    unique = f"{uid}_water_level_sim" if bacchus else uid
    attributes = {}
    if bacchus:
        device = {
            "identifiers": [f"zigbee2mqtt_{uid}"],
            "manufacturer": "Bacchus",
            "model_id": "Bacchus Water level meter",
            "model": "Bacchus tank water level sensor",
            "name": "Simulated Bacchus",
        }
        attributes["device"] = device
        fault_uid = f"{uid}_out_of_service_sim"
        await publish(
            f"homeassistant/binary_sensor/{fault_uid}/config",
            {
                "unique_id": fault_uid,
                "name": "Out of service",
                "device": device,
                "state_topic": topic + "/fault",
            },
        )
        await publish(topic + "/fault", "OFF")
    await publish(
        f"homeassistant/sensor/{uid}/config",
        {
            "name": "Simulated tank distance",
            "unique_id": unique,
            "state_topic": topic,
            "unit_of_measurement": "cm",
            "device_class": "distance",
            "availability_topic": topic + "/availability",
            **attributes,
        },
    )
    await publish(topic + "/availability", "online")
    await publish(topic, "90")
    registry = er.async_get(hass)

    def raw():
        return registry.async_get_entity_id("sensor", "mqtt", unique)

    await until_state(hass, lambda: raw() and hass.states.is_state(raw(), "90"))
    flow = hass.config_entries.flow
    result = await flow.async_init("alarmmesh", context={"source": SOURCE_USER})
    fid = result["flow_id"]
    await flow.async_configure(fid, {"add_input": True})
    await flow.async_configure(
        fid, {"entity": raw(), "kind": "level", "name": "Simulation tank"}
    )
    result = await flow.async_configure(
        fid, {"active": 20, "clear": 40, "confirm": True}
    )
    require(result["type"] is FlowResultType.CREATE_ENTRY, "Custom level setup failed")
    entry = result["result"]
    await hass.async_block_till_done()
    (sub,) = entry.subentries.values()
    source = registry.async_get_entity_id("binary_sensor", "alarmmesh", sub.subentry_id)
    require(source and hass.states.is_state(source, "off"), "Initial custom reading")
    options = hass.config_entries.options
    select = await options.async_init(entry.entry_id)
    result = await options.async_configure(
        select["flow_id"], {"level_sources": [source]}
    )
    require(result["type"] is FlowResultType.CREATE_ENTRY, "Custom level enrollment")
    await hass.async_block_till_done()
    calls = []

    async def receive(call):
        calls.append(call.data["data"]["url"])

    phone = "mobile_app_sim_custom_input"
    hass.services.async_register("notify", phone, receive)
    save_hazard_routing(
        hass,
        entry,
        {
            "revision": entry.options["routing_revision"],
            "kind": "level",
            "operation": "defaults",
            "phones": [phone],
        },
    )
    panel = entry.runtime_data.panel
    monitor = panel.hazards["level"]
    fault_steps = (
        [
            (topic + "/fault", "ON", "unavailable"),
            (topic, "50", "unavailable"),
            (topic + "/fault", "OFF", "unavailable"),
        ]
        if bacchus
        else []
    )
    for channel, payload, expected in [
        (topic, "19", "on"),
        (topic, "30", "on"),
        (topic + "/availability", "offline", "unavailable"),
        (topic + "/availability", "online", None),
        (topic, "18", "on"),
        *fault_steps,
        (topic, "40", "off"),
    ]:
        await publish(channel, payload)
        if bacchus and channel == topic + "/fault":
            await until_state(
                hass,
                lambda payload=payload: hass.states.is_state(
                    registry.async_get_entity_id("binary_sensor", "mqtt", fault_uid),
                    payload.lower(),
                ),
            )
        elif bacchus and channel == topic:
            await until_state(
                hass, lambda payload=payload: hass.states.is_state(raw(), payload)
            )
        if expected is None:
            continue
        await until_state(
            hass, lambda expected=expected: hass.states.is_state(source, expected)
        )
        await hass.async_block_till_done()
        (row,) = monitor.rows
        require(
            row["status"] == ("cleared" if expected == "off" else "active"),
            "Custom incident lifecycle",
        )
        require(
            calls == ["/alarmmesh-incident?incident=" + row["id"]]
            and messages.empty()
            and not panel.linking.active,
            "Custom phone or sounder route",
        )
    hass.services.async_remove("notify", phone)
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()


async def main(requested):
    root = Path("/config")
    context = json.loads((root / "run-context.json").read_text("utf-8-sig"))
    report = {
        **context,
        "actual_ha_version": __version__,
        "result": "FAIL",
        "scope": (
            "Real HA MQTT discovery on own isolated synthetic broker; "
            "offline ZHA actions/quirks with mocked endpoint I/O. "
            "No radio, live network or hardware validation."
        ),
        "scenarios": {},
        "packages": {
            name: version(name) for name in ("zha", "zha-quirks", "zigpy", "paho-mqtt")
        },
    }
    hass, mqtt = None, None
    current = "driver_setup"

    def passed(name):
        report["scenarios"][name] = "PASS"

    try:
        require(
            __version__ == requested == context["requested_ha_version"],
            "HA version mismatch",
        )
        config = root / "drivers"
        require(not config.exists(), "Driver configuration must be fresh")
        config.mkdir()
        (config / "custom_components").symlink_to(
            root / "custom_components", target_is_directory=True
        )
        (config / "configuration.yaml").write_text(
            "homeassistant:\n  name: AlarmMesh DRIVER SIMULATION ONLY\n"
            "frontend:\nconfig:\napi:\nhttp:\n",
            encoding="utf-8",
        )
        sys.path.insert(0, str(config))
        hass = await bootstrap.async_setup_hass(
            RuntimeConfig(config_dir=str(config), skip_pip=True, log_no_color=True)
        )
        require(
            hass is not None and not hass.config.recovery_mode, "Driver HA setup failed"
        )
        await hass.async_start()
        flow = await hass.config_entries.flow.async_init(
            "mqtt", context={"source": SOURCE_USER}
        )
        flow = await hass.config_entries.flow.async_configure(
            flow["flow_id"],
            {
                "broker": "alarmmesh-sim-broker",
                "port": 1883,
                "protocol": "3.1.1",
                "other_settings": {
                    "set_client_cert": False,
                    "set_ca_cert": "off",
                    "transport": "tcp",
                },
            },
        )
        require(flow["type"] is FlowResultType.CREATE_ENTRY, "MQTT flow failed")
        await hass.async_block_till_done()
        loop = asyncio.get_running_loop()
        connected, subscribed = asyncio.Event(), asyncio.Event()
        messages = asyncio.Queue()
        mqtt = paho.Client(
            paho.CallbackAPIVersion.VERSION2, client_id="alarmmesh-synthetic-discovery"
        )
        mqtt.on_connect = lambda *args: loop.call_soon_threadsafe(connected.set)
        mqtt.on_subscribe = lambda *args: loop.call_soon_threadsafe(subscribed.set)
        mqtt.on_message = lambda _c, _u, m: loop.call_soon_threadsafe(
            messages.put_nowait, (m.topic, m.payload.decode())
        )
        await asyncio.to_thread(mqtt.connect, "alarmmesh-sim-broker", 1883)
        mqtt.loop_start()
        await asyncio.wait_for(connected.wait(), 10)
        mqtt.subscribe("alarmmesh_simulation/+/set/#")
        await asyncio.wait_for(subscribed.wait(), 10)

        async def publish(topic, data):
            payload = data if isinstance(data, str) else json.dumps(data)
            info = mqtt.publish(topic, payload, qos=1, retain=True)
            await asyncio.to_thread(info.wait_for_publish, 10)

        states, targets, sources = {}, [], []
        registry = er.async_get(hass)
        for index, row in enumerate(MQTT):
            vendor, model, domain, key, options, idle, gate, _expected, _profile = row
            uid = f"synthetic{index}"
            topic = f"alarmmesh_simulation/{uid}"
            device = {
                "identifiers": [f"zigbee2mqtt_{uid}"],
                "manufacturer": vendor,
                "model": model,
                "model_id": model,
                "name": f"SIMULATED {index}",
                "sw_version": "2.2.0",
            }

            async def discover(
                domain, prop, payload, uid=uid, topic=topic, device=device
            ):
                # Zigbee2MQTT uses switch_<property> for writable binary exposes.
                object_id = f"switch_{prop}" if domain == "switch" else prop
                unique = f"{uid}_{object_id}_zigbee2mqtt"
                await publish(
                    f"homeassistant/{domain}/{unique}/config",
                    {
                        "unique_id": unique,
                        "device": device,
                        "name": prop,
                        **(
                            {"state_topic": topic}
                            if domain != "button" and prop != "buzzer"
                            else {}
                        ),
                        "availability_topic": topic + "/availability",
                        **payload,
                    },
                )
                return unique

            await discover(
                "binary_sensor",
                "smoke",
                {
                    "device_class": "smoke",
                    "value_template": "{{ value_json.smoke }}",
                    "payload_on": True,
                    "payload_off": False,
                },
            )
            await discover(
                "sensor",
                "battery",
                {
                    "device_class": "battery",
                    "unit_of_measurement": "%",
                    "value_template": "{{ value_json.battery }}",
                },
            )
            await discover(
                "binary_sensor",
                "test",
                {
                    "value_template": "{{ value_json.test }}",
                    "payload_on": True,
                    "payload_off": False,
                },
            )
            if key == "buzzer":
                await discover(
                    "binary_sensor",
                    "buzzer_manual_alarm",
                    {
                        "value_template": "{{ value_json.buzzer_manual_alarm }}",
                        "payload_on": True,
                        "payload_off": False,
                    },
                )
            if index == 1:
                await discover(
                    "button",
                    "selftest",
                    {
                        "command_topic": topic + "/set/selftest",
                        "payload_press": "selftest",
                    },
                )
            payload = {"command_topic": topic + "/set/" + key}
            if domain == "select":
                payload.update(
                    options=options,
                    **(
                        {"value_template": "{{ value_json." + key + " }}"}
                        if key != "buzzer"
                        else {}
                    ),
                    command_template="{{ value }}",
                )
            elif domain == "switch":
                payload.update(
                    value_template="{{ value_json." + key + " }}",
                    payload_on="ON",
                    payload_off="OFF",
                )
            else:
                payload.update(
                    available_tones=["smoke", "burglar"]
                    if key == "alarm_control"
                    else ["burglar", "fire"],
                    support_duration=key != "alarm_control",
                    support_volume_set=False,
                    state_value_template=(
                        '{{ {"state": value_json.siren_state} | to_json }}'
                    ),
                )
                payload["command_template"] = (
                    "{{ tone }}"
                    if key == "alarm_control"
                    else (
                        '{{ {"warning": {"mode": tone, "duration": duration}}'
                        " | to_json }}"
                    )
                )
            target_uid = await discover(domain, key, payload)
            if gate:
                gd, gk = gate[:2]
                extra = {
                    "value_template": "{{ value_json." + gk + " }}",
                    "payload_on": "True" if gd == "binary_sensor" else "ON",
                    "payload_off": "False" if gd == "binary_sensor" else "OFF",
                }
                if gd == "switch":
                    extra["command_topic"] = topic + "/set/" + gk
                if gk == "linkage_alarm":
                    extra.update(
                        payload_on="true",
                        payload_off="false",
                        value_template=(
                            "{% if value_json.linkage_alarm %}true"
                            "{% else %}false{% endif %}"
                        ),
                    )
                await discover(gd, gk, extra)
            states[index] = {
                "smoke": False,
                "battery": 72,
                "test": False,
                **({"buzzer_manual_alarm": False} if key == "buzzer" else {key: idle}),
                "siren_state": "OFF",
                **(
                    {
                        gate[1]: "OFF"
                        if len(gate) == 3 and gate[2] == "off"
                        else True
                        if gate[1] == "linkage_alarm"
                        else "True"
                        if gate[0] == "binary_sensor"
                        else "ON"
                    }
                    if gate
                    else {}
                ),
            }
            await publish(topic + "/availability", "online")
            await publish(topic, states[index])
            for _ in range(100):
                await asyncio.sleep(0.05)
                source = registry.async_get_entity_id(
                    "binary_sensor", "mqtt", f"{uid}_smoke_zigbee2mqtt"
                )
                target = registry.async_get_entity_id(domain, "mqtt", target_uid)
                if (
                    source
                    and target
                    and hass.states.is_state(source, "off")
                    and hass.states.get(target)
                    and (
                        hass.states.is_state(target, "unknown")
                        if key == "buzzer"
                        else hass.states.get(target).state
                        not in {"unknown", "unavailable"}
                    )
                ):
                    break
            else:
                raise AssertionError(f"MQTT discovery/state failed for fixture {index}")
            sources.append(source)
            targets.append(target)
        passed("real_mqtt_discovery_and_states")
        for current, vendor, model, domain, props, diagnostic in (
            (
                "mqtt_alecto_enum_source",
                "Alecto",
                "SMART-SMOKE10",
                "sensor",
                ["smoke_state"],
                "checking_result",
            ),
            (
                "mqtt_avatto_enum_source",
                "AVATTO",
                "ZSD20",
                "sensor",
                ["smoke_sensor_state"],
                "fault",
            ),
            (
                "mqtt_sunricher_dual_smoke",
                "Sunricher",
                "SR-ZG9070A-SS",
                "binary_sensor",
                ["smoke_alarm_1", "smoke_alarm_2"],
                "tamper",
            ),
        ):
            await mqtt_source_checks(
                hass,
                publish,
                messages,
                sources[0],
                vendor,
                model,
                domain,
                props,
                diagnostic,
            )
            passed(current)
        for current, vendor, model, smoke_source in (
            ("mqtt_nous_e12_co_incident", "Nous", "E12", None),
            ("mqtt_heiman_hs1ca_e_co_and_smoke", "Heiman", "HS1CA-E", sources[0]),
            (
                "mqtt_heiman_hs1ca_e_plus_co_and_smoke",
                "Heiman",
                "HS1CA-E-PLUS",
                sources[0],
            ),
        ):
            await mqtt_incident_checks(
                hass, publish, messages, vendor, model, smoke_source, states[0]
            )
            passed(current)
        current = "mqtt_aqara_sjcgq11lm_water_and_smoke"
        await mqtt_incident_checks(
            hass,
            publish,
            messages,
            "Aqara",
            "SJCGQ11LM",
            sources[0],
            states[0],
            kind="water",
        )
        passed(current)
        for kind, vendor, model in (
            ("water", "Lincukoo", "W04-Z10T"),
            ("water", "Lincukoo", "W10-Z10T"),
            ("water", "Sinopé", "RM3500ZB"),
            ("gas", "Jikaida", "JKD-839Z"),
            ("gas", "Xenon Smart", "X7633"),
            ("gas", "Zorro Alert", "JT-ZL2010Z"),
        ):
            current = "mqtt_" + model.lower().replace("-", "_") + "_and_smoke"
            await mqtt_incident_checks(
                hass, publish, messages, vendor, model, sources[0], states[0], kind=kind
            )
            passed(current)
        for kind, vendor, model in (
            ("heat", "Develco", "HESZB-120"),
            ("gas", "Heiman", "HS1CG-M"),
            ("manual", "OWON", "PB206"),
            ("level", "Tuya", "TLC2206"),
        ):
            current = "mqtt_" + kind + "_and_smoke"
            await mqtt_incident_checks(
                hass, publish, messages, vendor, model, sources[0], states[0], kind=kind
            )
            passed(current)
        current = "mqtt_custom_distance_input"
        await custom_input_checks(hass, publish, messages)
        passed(current)
        current = "mqtt_bacchus_fault_and_recovery"
        await custom_input_checks(hass, publish, messages, bacchus=True)
        passed(current)
        current = "driver_profiles"
        from custom_components.alarmmesh.capabilities import Capabilities
        from custom_components.alarmmesh.const import CONF_SOURCE_ENTITY_IDS

        cap = Capabilities(hass)
        for index, row in enumerate(MQTT):
            info = cap.describe(sources[index])
            require(
                info["status"] == "linkable"
                and info["controls"][0]["profile"] == row[-1],
                f"Actual MQTT metadata/profile mismatch {index}: {info['reason']}",
            )
            require(
                any(
                    v["key"] == "battery" and v["value"] == 72
                    for v in info["details"]["values"]
                ),
                "Actual MQTT battery not read",
            )
        require(messages.empty(), "Discovery sent an unsolicited command")
        # Source 0 is a normal discovered smoke entity; its own target is excluded.
        flow = await hass.config_entries.flow.async_init(
            "alarmmesh", context={"source": SOURCE_USER}
        )
        flow = await hass.config_entries.flow.async_configure(
            flow["flow_id"], {CONF_SOURCE_ENTITY_IDS: sources}
        )
        require(flow["type"] is FlowResultType.CREATE_ENTRY, "AlarmMesh config failed")
        entry = flow["result"]

        async def settle():
            for _ in range(8):
                await hass.async_block_till_done()
                task = entry.runtime_data.panel.linking._task
                if task is None:
                    return
                await task
            raise AssertionError("Driver linking failed to settle")

        await settle()
        panel = entry.runtime_data.panel

        async def wait_state(predicate):
            for _ in range(100):
                if predicate():
                    return
                await asyncio.sleep(0.05)
            raise AssertionError("Synthetic MQTT state did not arrive")

        states[1]["linkage_alarm"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(
            lambda: cap.describe(sources[1])["reason"] == "aqara_linkage_required"
        )
        states[1]["linkage_alarm"] = True
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(lambda: cap.describe(sources[1])["status"] == "linkable")
        require(messages.empty(), "Changing the Aqara prerequisite sent a command")
        passed("real_mqtt_aqara_discovery_switch_off_on")

        states[1]["buzzer_manual_alarm"] = True
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(
            lambda: panel.selftests._conflicts(panel.selftests.resolve(sources[1]))
        )
        require(
            messages.empty(), "Checking an already sounding detector sent a command"
        )
        states[1]["buzzer_manual_alarm"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(
            lambda: not panel.selftests._conflicts(panel.selftests.resolve(sources[1]))
        )
        control = panel.selftests.resolve(sources[1])
        require(control is not None, "Actual discovered self-test button missing")
        await panel.selftests.start(
            sources[1], control["identity"], True, request_id=uuid4().hex
        )
        topic, payload = await asyncio.wait_for(messages.get(), 10)
        require(
            topic == "alarmmesh_simulation/synthetic1/set/selftest"
            and payload == "selftest",
            "Unexpected MQTT built-in self-test payload",
        )
        states[1]["test"] = True
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(lambda: panel.selftests.record["status"] == "test_active")
        states[1]["test"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(lambda: panel.selftests.record["status"] == "outcome_unknown")
        require(
            not panel.linking.active and messages.empty(),
            "Self-test created smoke or an extra command",
        )
        passed("real_mqtt_selftest_button_and_feedback")

        previous_tests = {
            row["id"]
            for row in panel.activity.snapshot()["events"]
            if row["source"] == sources[0] and row["result"] == "test_observed"
        }
        states[0]["test"] = True
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: cap.test_blocked(sources[0]))
        await settle()
        new_tests = [
            row
            for row in panel.activity.snapshot()["events"]
            if row["source"] == sources[0]
            and row["result"] == "test_observed"
            and row["id"] not in previous_tests
        ]
        require(
            len(new_tests) == 1
            and new_tests[0]["category"] == "selftest"
            and not panel.linking.active
            and messages.empty(),
            "External MQTT test should only appear in Activity",
        )
        states[0]["smoke"] = True
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: hass.states.is_state(sources[0], "on"))
        await settle()
        require(
            not panel.linking.active and messages.empty(),
            "Known MQTT self-test initiated an incident",
        )
        states[0]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: hass.states.is_state(sources[0], "off"))
        await settle()
        states[0]["test"] = False
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: not cap.test_blocked(sources[0]))
        await settle()
        passed("real_mqtt_profile_and_read_only_details")
        bindings = [
            {
                k: cap.describe(source)["controls"][0][k]
                for k in ("source", "target", "profile", "identity")
            }
            for source in sources[1:]
        ]
        bsd_index = next(i for i, row in enumerate(MQTT) if row[-1] == "bosch_bsd_mqtt")
        bsd_source = sources[bsd_index]
        bsd_binding = next(b for b in bindings if b["source"] == bsd_source)
        from custom_components.alarmmesh.groups import GroupError

        for broadcast in ("ON",):
            states[bsd_index]["broadcast_alarms"] = broadcast
            await publish(
                f"alarmmesh_simulation/synthetic{bsd_index}", states[bsd_index]
            )
            await wait_state(lambda: cap.resolve(bsd_binding) is None)
            await settle()
            require(
                cap.describe(bsd_source)["reason"] == "bosch_broadcast_must_be_off",
                "Wrong broadcast blocking reason",
            )
            try:
                await panel.groups.async_mutate(
                    {
                        "operation": "create",
                        "revision": 0,
                        "name": "Blocked broadcast",
                        "members": sources,
                        "linking": {"enabled": True, "bindings": [bsd_binding]},
                        "confirmed": True,
                    },
                    tuple(sources),
                )
            except GroupError:
                pass
            else:
                raise AssertionError("Broadcast setting did not block confirmation")
            require(
                messages.empty() and not panel.groups.groups,
                "Broadcast prerequisite emitted commands or saved unsafe group",
            )
            states[bsd_index]["broadcast_alarms"] = "OFF"
            await publish(
                f"alarmmesh_simulation/synthetic{bsd_index}", states[bsd_index]
            )
            await wait_state(lambda: cap.resolve(bsd_binding) is not None)
        passed("real_mqtt_bsd_broadcast_prerequisite")
        await panel.groups.async_mutate(
            {
                "operation": "create",
                "revision": 0,
                "name": "Synthetic MQTT only",
                "members": sources,
                "linking": {"enabled": True, "bindings": bindings},
                "confirmed": True,
            },
            tuple(sources),
        )
        panel.linking.changed()
        await settle()
        states[0]["smoke"] = True
        await publish("alarmmesh_simulation/synthetic0", states[0])
        for _ in range(100):
            await asyncio.sleep(0.05)
            if hass.states.is_state(sources[0], "on"):
                break
        await settle()
        observed = dict([await asyncio.wait_for(messages.get(), 10) for _ in bindings])
        for index, row in enumerate(MQTT[1:], 1):
            payload = observed[f"alarmmesh_simulation/synthetic{index}/set/{row[3]}"]
            require(
                (json.loads(payload) if isinstance(row[-2], dict) else payload)
                == row[-2],
                f"Unexpected real MQTT payload for {row[-1]}",
            )
            passed("mqtt_action_" + row[-1])
        # Test the extra Heiman family through a genuinely discovered target too.
        states[0]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await asyncio.sleep(0.1)
        await settle()
        group = panel.groups.groups[0]
        heiman = cap.describe(sources[0])["controls"][0]
        await panel.groups.async_mutate(
            {
                "operation": "update",
                "group_id": group["id"],
                "revision": panel.groups.revision,
                "name": group["name"],
                "members": sources,
                "linking": {
                    "enabled": True,
                    "bindings": [
                        {
                            k: heiman[k]
                            for k in ("source", "target", "profile", "identity")
                        }
                    ],
                },
                "confirmed": True,
            },
            tuple(sources),
        )
        states[1]["smoke"] = True
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await asyncio.sleep(0.1)
        panel.linking.changed()
        await settle()
        topic, payload = await asyncio.wait_for(messages.get(), 10)
        require(
            topic.endswith("synthetic0/set/siren_for_automation_only")
            and payload == "smoke_siren",
            "Heiman MQTT payload",
        )
        traced_start = [
            r
            for r in panel.activity.snapshot()["events"]
            if r["kind"] == "sounder_command" and r["target"] == heiman["target"]
        ]
        require(
            len(traced_start) == 1
            and traced_start[0]["result"] == "start_requested"
            and traced_start[0]["origins"] == [sources[1]],
            "Heiman MQTT start and AlarmMesh history disagree",
        )
        passed("mqtt_action_heiman_cascade_mqtt")
        engine = panel.linking
        # The device reports its external tone independently from its local smoke.
        # Inspect all wire commands while the local alarm outlives the initiating one.
        states[0]["siren_for_automation_only"] = "smoke_siren"
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: heiman["target"] in engine.owned)
        states[0]["smoke"] = True
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: sources[0] in engine.active)
        states[1]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(lambda: sources[1] not in engine.active)
        await settle()
        require(messages.empty(), "Sent command while S1-M detected local smoke")
        states[0]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic0", states[0])
        topic, payload = await asyncio.wait_for(messages.get(), 10)
        require(
            topic == "alarmmesh_simulation/synthetic0/set/siren_for_automation_only"
            and payload == "stop",
            "Expected external-only stop after both smoke reports cleared",
        )
        states[0]["siren_for_automation_only"] = "stop"
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: hass.states.is_state(heiman["target"], "stop"))
        await settle()
        require(messages.empty(), "Duplicate Heiman stop")
        history = panel.activity.snapshot()["events"]
        commands = [
            r
            for r in reversed(history)
            if r["kind"] == "sounder_command" and r["target"] == heiman["target"]
        ]
        require(
            [r["result"] for r in commands] == ["start_requested", "stop_requested"]
            and len({r["correlation"] for r in commands}) == 1,
            "Heiman MQTT calls and command history disagree",
        )
        confirmed = [
            r
            for r in history
            if r["kind"] == "sounder_feedback"
            and r["result"] == "feedback_linked"
            and r["correlation"] == commands[0]["correlation"]
        ]
        require(
            len(confirmed) == 1
            and commands[0]["observed_at"]
            <= confirmed[0]["observed_at"]
            <= commands[1]["observed_at"],
            "Missing timestamped confirmation for the simulated Heiman",
        )
        require(
            any(
                r["kind"] == "sounder_feedback"
                and r["result"] == "stop_target_smoke"
                and r["correlation"] == commands[0]["correlation"]
                for r in history
            ),
            "Missing reason for withholding the stop while the Heiman reported smoke",
        )
        for source in (sources[0], sources[1]):
            transitions = [
                r["result"]
                for r in reversed(history)
                if r["kind"] == "source" and r["source"] == source
            ]
            require(
                transitions[-2:] == ["SMOKE_REPORTED", "NO_SMOKE_REPORTED"],
                "Missing smoke transition in Heiman simulator timeline",
            )
        # Replay a separate incident with a late MQTT state report. No device or
        # broker outside this disposable simulator network is reachable.
        states[1]["smoke"] = True
        await publish("alarmmesh_simulation/synthetic1", states[1])
        topic, payload = await asyncio.wait_for(messages.get(), 10)
        require(
            topic.endswith("synthetic0/set/siren_for_automation_only")
            and payload == "smoke_siren",
            "Missing second incident start",
        )
        await wait_state(
            lambda: (
                engine.records[heiman["target"]].get("stop_reason")
                == "feedback_window_expired"
            )
        )
        states[0]["siren_for_automation_only"] = "smoke_siren"
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: hass.states.is_state(heiman["target"], "smoke_siren"))
        await settle()
        states[0]["siren_for_automation_only"] = "stop"
        await publish("alarmmesh_simulation/synthetic0", states[0])
        await wait_state(lambda: hass.states.is_state(heiman["target"], "stop"))
        states[1]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        await wait_state(lambda: not engine.active)
        await settle()
        rows = panel.activity.snapshot()["events"]
        latest = next(r for r in rows if r["result"] == "start_requested")
        trace = [
            r["result"]
            for r in reversed(rows)
            if r["correlation"] == latest["correlation"]
            and r["kind"] in {"sounder_feedback", "sounder_command"}
        ]
        require(
            latest["target"] == heiman["target"]
            and latest["correlation"] != commands[0]["correlation"]
            and len(trace) == 4
            and trace[:2] == ["start_requested", "feedback_window_expired"]
            and trace[2] in {"feedback_late_matched", "feedback_late_unmatched"}
            and trace[3] == "feedback_idle_observed"
            and messages.empty(),
            f"Late feedback must remain observational: {trace}",
        )
        passed("mqtt_heiman_stop_after_local_smoke_clears")
        require(
            await hass.config_entries.async_unload(entry.entry_id),
            "Driver unload failed",
        )
        states[1]["smoke"] = False
        await publish("alarmmesh_simulation/synthetic1", states[1])
        engine.changed()
        await hass.async_block_till_done()
        require(engine._closed and messages.empty(), "Retired engine sent command")
        passed("real_mqtt_unload_no_commands")
        current = "offline_zha"
        await zha_checks(passed)
        current = "offline_matter"
        from check_matter import matter_registry_checks

        await matter_registry_checks(hass, passed, require)
        current = "offline_zwave"
        from homeassistant.components.binary_sensor import BinarySensorDeviceClass
        from homeassistant.components.zwave_js import binary_sensor as zwave_binary

        schemas = zwave_binary.DISCOVERY_SCHEMAS
        smoke = [
            s
            for s in schemas
            if s.entity_description.device_class == BinarySensorDeviceClass.SMOKE
        ]
        require(bool(smoke), "Z-Wave HA smoke discovery missing")
        require(
            any(
                s.entity_description.key == "1"
                and s.entity_description.states == {1, 2}
                for s in smoke
            ),
            "Z-Wave smoke notification contract changed",
        )
        passed("zwave_offline_ha_smoke_contract")
        require(
            any(
                d.device_class == BinarySensorDeviceClass.CO
                for d in zwave_binary.NOTIFICATION_SENSOR_MAPPINGS
            ),
            "Separate HA CO notification mapping missing",
        )
        passed("zwave_offline_ha_co_separate")
        report["result"] = "PASS"
    except Exception as exc:
        report["scenarios"][current] = "FAIL"
        report["error_type"] = type(exc).__name__
        (root / "driver-failure-traceback.log").write_text(
            traceback.format_exc(), encoding="utf-8"
        )
    finally:
        if mqtt:
            await asyncio.to_thread(mqtt.disconnect)
            mqtt.loop_stop()
        if hass:
            await hass.async_stop(force=True)
        (root / "driver-result.json").write_text(
            json.dumps(report, indent=2) + "\n", encoding="utf-8"
        )
        print(json.dumps(report))
    return 0 if report["result"] == "PASS" else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--ha-version", required=True, choices=("2026.10.4", "2026.11.1")
    )
    sys.exit(asyncio.run(main(parser.parse_args().ha_version)))
