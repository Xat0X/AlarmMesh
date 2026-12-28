"""Smart maintenance on simulated detectors and mock Companion services only."""

from copy import deepcopy
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from test_catalog import catalog_devices as catalog_devices
from test_incident_features import outputs as outputs
from test_maintenance_delivery import advance, enable, prepare, settle
from test_water_leaks import devices as devices
from test_water_leaks import setup_entry

from homeassistant.util import dt as dt_util

from custom_components.alarmmesh.automation import AutomationError
from custom_components.alarmmesh.maintenance import DEFAULT, EXTRA

A = "mobile_app_simulation_a"
B = "mobile_app_simulation_b"


async def test_old_maintenance_migrates_without_new_opt_ins(
    hass, catalog_devices, outputs
):
    entry, _ = await prepare(hass, catalog_devices)
    m = await enable(hass, entry, delay=30)
    old = m._payload()
    assert old["schema"] == 1 and not set(EXTRA).intersection(old["settings"])
    with patch.object(m.store, "async_load", AsyncMock(return_value=deepcopy(old))):
        await m.load()
    assert not m.fault and m.value["delay"] == 30
    assert m.value["enabled"] and not any(m.value[k] for k in EXTRA)
    assert not m.value["dates"] and not outputs[0]


@pytest.mark.parametrize(
    "change",
    [
        {"weekly": 1},
        {"other_outage": "on"},
        {"phone_missing": None},
        {"dates": {"a" * 64: "2026-02-29"}},
        {"dates": {"a" * 64: "2028-02-29"}},
        {"dates": {"fake": "2030-01-01"}},
        {"delay": 999},
        {"replacement": []},
    ],
)
async def test_invalid_plan_does_not_save(hass, catalog_devices, outputs, change):
    entry, _ = await prepare(hass, catalog_devices)
    m = entry.runtime_data.panel.maintenance
    with pytest.raises(AutomationError):
        await m.save({**deepcopy(DEFAULT), **change}, 0, True)
    assert m.revision == 0 and not outputs[0]


async def test_weekly_once_local_monday_no_replay(
    hass, catalog_devices, outputs, freezer
):
    entry, _ = await prepare(hass, catalog_devices)
    now = dt_util.now()
    start = now.replace(hour=8, minute=59, second=0, microsecond=0) + timedelta(
        days=7 - now.weekday()
    )
    freezer.move_to(dt_util.as_utc(start))
    m = await enable(
        hass, entry, battery=False, fault=False, unavailable=False, weekly=True
    )
    assert not outputs[0] and m.cancel_timer
    await advance(hass, entry, freezer, minutes=1)
    assert len(outputs[0]) == 2
    assert all("Weekly" in r[2]["message"] for r in outputs[0])
    await hass.config_entries.async_reload(entry.entry_id)
    await settle(hass, entry)
    assert len(outputs[0]) == 2
    await advance(hass, entry, freezer, days=7, hours=1)
    assert len(outputs[0]) == 4


async def test_phone_route_disappears_only_remaining_destination(
    hass, catalog_devices, outputs, freezer
):
    entry, _ = await prepare(hass, catalog_devices)
    m = await enable(hass, entry, phone_missing=True, delay=120)
    hass.services.async_remove("notify", B)
    await settle(hass, entry)
    assert m.snapshot()["missing_routes"] == [B]
    await advance(hass, entry, freezer, minutes=119)
    assert not outputs[0]
    await advance(hass, entry, freezer, minutes=1)
    assert [r[1] for r in outputs[0]] == [A]
    assert "simulation_b" in outputs[0][0][2]["message"]
    await hass.config_entries.async_reload(entry.entry_id)
    await advance(hass, entry, freezer, hours=3)
    assert len(outputs[0]) == 1


async def test_replacement_date_bound_and_deduplicated(
    hass, catalog_devices, outputs, freezer
):
    entry, d = await prepare(hass, catalog_devices)
    m = entry.runtime_data.panel.maintenance
    key = next(iter(m.snapshot()["devices"]))
    when = (dt_util.now().date() + timedelta(days=31)).isoformat()
    await enable(hass, entry, replacement=True, dates={key: when})
    assert not outputs[0]
    await advance(hass, entry, freezer, days=1, minutes=1)
    assert len(outputs[0]) == 2 and when in outputs[0][0][2]["message"]
    await hass.config_entries.async_reload(entry.entry_id)
    await settle(hass, entry)
    await advance(hass, entry, freezer, days=1)
    assert len(outputs[0]) == 2
    assert hass.states.get(d["source"]).state == "off"


async def test_outage_and_recovery_only_for_accepted_water_routes(
    hass, devices, outputs, freezer
):
    detector = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    source = detector.entity_id
    hass.states.async_set(source, "off")
    entry = await setup_entry(hass, {"water_sources": [source]})
    outputs[1].add(B)
    m = await enable(hass, entry, other_outage=True, recovery=True, delay=5)
    for state in ("unavailable", "off", "unavailable"):
        hass.states.async_set(source, state)
        await settle(hass, entry)
        await advance(hass, entry, freezer, minutes=3)
        assert not outputs[0]
    await advance(hass, entry, freezer, minutes=2)
    assert len(outputs[0]) == 2
    hass.states.async_set(source, "off")
    await settle(hass, entry)
    assert len(outputs[0]) == 3 and outputs[0][-1][1] == A
    assert m.snapshot()["notices"][0]["receipts"][A]["recovery"] == "accepted"
    await advance(hass, entry, freezer, minutes=10)
    assert len(outputs[0]) == 3


async def test_active_water_alarm_defers_and_privacy_hides_label(
    hass, devices, outputs
):
    detector = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    source = detector.entity_id
    hass.states.async_set(source, "off", {"friendly_name": "Private laundry"})
    entry = await setup_entry(hass, {"water_sources": [source], "private_alerts": True})
    m = entry.runtime_data.panel.maintenance
    key = next(iter(m.snapshot()["devices"]))
    hass.states.async_set(source, "on")
    await settle(hass, entry)
    await enable(
        hass, entry, replacement=True, dates={key: dt_util.now().date().isoformat()}
    )
    assert not outputs[0]
    hass.states.async_set(source, "off", {"friendly_name": "Private laundry"})
    await settle(hass, entry)
    assert len(outputs[0]) == 2 and all("laundry" not in str(r) for r in outputs[0])


async def test_brief_phone_disappearance_and_disable(
    hass, catalog_devices, outputs, freezer
):
    entry, _ = await prepare(hass, catalog_devices)
    m = await enable(hass, entry, phone_missing=True, delay=5, weekly=True)
    hass.services.async_remove("notify", B)
    await settle(hass, entry)
    await advance(hass, entry, freezer, minutes=4)
    hass.services.async_register("notify", B, AsyncMock())
    await settle(hass, entry)
    await advance(hass, entry, freezer, minutes=3)
    assert not outputs[0] and not m.waiting
    await m.save({**m.value, "enabled": False}, m.revision, False)
    assert m.cancel_timer is None
    await advance(hass, entry, freezer, days=8)
    assert not outputs[0]


async def test_weekly_enabled_after_slot_waits_until_next_monday(
    hass, catalog_devices, outputs, freezer
):
    entry, _ = await prepare(hass, catalog_devices)
    now = dt_util.now()
    start = now.replace(hour=10, minute=0) + timedelta(days=7 - now.weekday())
    freezer.move_to(dt_util.as_utc(start))
    await enable(hass, entry, weekly=True)
    assert not outputs[0]
    await advance(hass, entry, freezer, days=7, hours=1)
    assert len(outputs[0]) == 2


async def test_water_missing_phone_uses_configured_route(
    hass, devices, outputs, freezer
):
    detector = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    hass.states.async_set(detector.entity_id, "off")
    entry = await setup_entry(
        hass, {"water_sources": [detector.entity_id], "water_phones": [B]}
    )
    m = await enable(
        hass,
        entry,
        phone_missing=True,
        delay=5,
        recipients=[{"service": A, "enabled": True}],
    )
    hass.services.async_remove("notify", B)
    await settle(hass, entry)
    await advance(hass, entry, freezer, minutes=5)
    assert m.snapshot()["missing_routes"] == [B]
    assert [r[1] for r in outputs[0]] == [A]
    assert not entry.runtime_data.panel.water.rows
