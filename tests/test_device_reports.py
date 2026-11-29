"""Local-only HA and registry simulation for voluntary observations."""

import asyncio
import json
from unittest.mock import patch

import pytest
from test_carbon_monoxide import configure
from test_carbon_monoxide import e12 as e12
from test_catalog import catalog_devices as catalog_devices
from test_linking_runtime import setup

from custom_components.alarmmesh.automation import AutomationError
from custom_components.alarmmesh.const import CONF_CO_SOURCES
from custom_components.alarmmesh.device_reports import DeviceReports


async def test_report_through_websocket_is_private_repeatable_and_local(
    hass, hass_ws_client, catalog_devices
):
    add, calls = catalog_devices
    device = add("HS1SA-E-PLUS", "Heiman")
    source = device["source"]
    entry = await setup(hass, [source])
    client = await hass_ws_client()
    base = {"type": "alarmmesh/device_report", "source": source, "kind": "smoke"}
    seq = 0

    async def send(operation, **kw):
        nonlocal seq
        seq += 1
        await client.send_json({**base, "operation": operation, **kw, "id": seq})
        return await client.receive_json()

    ctx = (await send("read"))["result"]
    assert ctx["reports"] == []
    assert {"linked_start", "linked_stop", "smoke_alarm", "smoke_clear"} <= set(
        ctx["features"]
    )
    fields = dict(
        identity=ctx["identity"],
        context=ctx["context"],
        report_id="c" * 32,
        feature="linked_stop",
        result="worked",
        reading="no_feedback",
        test_setting="simulator",
    )
    row = (await send("save", **fields))["result"]["reports"][0]
    assert row["share"] == {
        **ctx["profile"],
        "feature": "linked_stop",
        "result": "worked",
        "reading": "no_feedback",
        "test_setting": "simulator",
    }
    assert row["share"]["model"] == "HS1SA-E-PLUS"
    assert row["share"]["provider"] == "zigbee2mqtt"
    assert set(row["share"]) == {
        "format",
        "hazard",
        "model",
        "provider",
        "alarmmesh_version",
        "evidence",
        "feature",
        "result",
        "reading",
        "test_setting",
    }
    encoded = json.dumps(row["share"])
    assert all(
        value not in encoded
        for value in (
            source,
            device["device"],
            ctx["identity"],
            row["id"],
            row["created"],
        )
    )
    assert not (await send("save", **fields, note="Private room"))["success"]
    assert not (await send("save", **(fields | {"context": "0" * 64})))["success"]
    assert not (await send("save", **(fields | {"result": "failed"})))["success"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert (await send("save", **fields))["result"]["reports"] == [row]
    deleted = await send("delete", identity=ctx["identity"], report_id=row["id"])
    assert deleted["result"]["reports"] == []
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert (await send("read"))["result"]["reports"] == []
    panel = entry.runtime_data.panel
    assert not panel.groups.groups and not panel.effects.settings.value["enabled"]
    assert calls == []


async def test_co_scope_and_readonly_evidence(hass, e12):
    alarm, _ = e12
    entry = await configure(hass, {CONF_CO_SOURCES: [alarm.entity_id]})
    panel = entry.runtime_data.panel
    base = {"source": alarm.id, "kind": "co", "operation": "read"}
    ctx = await panel.device_reports.request(panel, base)
    assert ctx["features"] == ["co_alarm", "co_clear"]
    assert (
        ctx["profile"]["hazard"],
        ctx["profile"]["model"],
        ctx["profile"]["provider"],
    ) == ("co", "E12", "zigbee2mqtt")
    for change in ({"source": "other"}, {"kind": "smoke"}):
        with pytest.raises(AutomationError, match="report_source"):
            await panel.device_reports.request(panel, base | change)
    req = base | dict(
        operation="save",
        report_id="a" * 32,
        feature="co_alarm",
        identity=ctx["identity"],
        context=ctx["context"],
        result="partial",
        reading="different",
        test_setting="simulator",
    )
    with pytest.raises(AutomationError, match="report_changed"):
        await panel.device_reports.request(panel, req | {"feature": "linked_stop"})
    with patch.object(panel.device_reports.store, "async_save", side_effect=OSError):
        with pytest.raises(OSError):
            await panel.device_reports.request(panel, req)
    assert panel.device_reports.rows == []
    await asyncio.gather(
        panel.device_reports.request(panel, req),
        panel.device_reports.request(panel, req),
    )
    assert len(panel.device_reports.rows) == 1
    assert panel.co.rows == [] and not panel.groups.groups
    await panel.device_reports.close()
    with pytest.raises(AutomationError):
        await panel.device_reports.request(panel, req)


async def test_corrupt_report_store_fails_closed(hass):
    local = DeviceReports(hass, "simulation")
    with patch.object(local.store, "async_load", return_value=[{"room": "Private"}]):
        await local.load()
    assert local.damaged and local.rows == []


async def test_report_permissions(hass, hass_ws_client, catalog_devices):
    add, calls = catalog_devices
    source = add("SMART-SMOKE10", "Alecto")["source"]
    await setup(hass, [source])
    user = await hass.auth.async_create_user(
        "Simulation reader", group_ids=["system-users"]
    )
    refresh = await hass.auth.async_create_refresh_token(
        user, client_id="https://example.com"
    )
    client = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    for i, operation in enumerate(("read", "save", "delete"), start=1):
        await client.send_json(
            {
                "id": i,
                "type": "alarmmesh/device_report",
                "operation": operation,
                "kind": "smoke",
                "source": source,
            }
        )
        assert (await client.receive_json())["error"]["code"] == "unauthorized"
    assert calls == []


async def test_separate_detectors_keep_private_models_and_observations_local(
    hass, catalog_devices
):
    add, calls = catalog_devices
    a = add("Private family name", "Local vendor")["source"]
    b = add("Other family name", "Local vendor")["source"]
    panel = (await setup(hass, [a, b])).runtime_data.panel
    read = {"kind": "smoke", "operation": "read"}
    first = await panel.device_reports.request(panel, {**read, "source": a})
    other = await panel.device_reports.request(panel, {**read, "source": b})
    assert first["identity"] != other["identity"]
    assert first["profile"]["model"] == other["profile"]["model"] == "unknown"
    save = {
        "kind": "smoke",
        "operation": "save",
        "source": a,
        "feature": "smoke_clear",
        "result": "untested",
        "test_setting": "unspecified",
        "reading": "not_checked",
        "report_id": "d" * 32,
        "identity": first["identity"],
        "context": first["context"],
    }
    row = (await panel.device_reports.request(panel, save))["reports"][0]
    assert "family" not in json.dumps(row["share"]).lower()
    assert not (await panel.device_reports.request(panel, {**read, "source": b}))[
        "reports"
    ]
    with pytest.raises(AutomationError, match="report_conflict"):
        await panel.device_reports.request(
            panel,
            {
                "kind": "smoke",
                "source": b,
                "operation": "delete",
                "report_id": row["id"],
                "identity": other["identity"],
            },
        )
    with pytest.raises(AutomationError, match="report_source"):
        await panel.device_reports.request(panel, {**save, "source": b})
    assert (await panel.device_reports.request(panel, {**read, "source": a}))[
        "reports"
    ] == [row]
    assert calls == []
