"""Simulator-only incident review acceptance with registered water sensors."""

import pytest
from test_water_leaks import devices as devices
from test_water_leaks import setup_entry

from custom_components.alarmmesh.panel import save_hazard_routing


async def simulated(hass, devices):
    leak = devices("sonoff", "SNZB-05P", "water_leak", "moisture", "SONOFF")
    hass.states.async_set(leak.entity_id, "off", {"friendly_name": "Kitchen"})
    entry = await setup_entry(hass, {"water_sources": [leak.entity_id]})
    save_hazard_routing(
        hass,
        entry,
        {
            "operation": "create",
            "name": "Kitchen",
            "kind": "water",
            "members": [leak.id],
            "phones": [],
            "revision": 0,
        },
    )
    return entry, leak, entry.options["hazard_groups"][0]["id"]


async def change(hass, leak, value, **attrs):
    hass.states.async_set(leak.entity_id, value, attrs)
    await hass.async_block_till_done()


async def edit(review, op, key, revision=None):
    await review.apply(
        dict(
            operation=op,
            target=key,
            revision=review.revision if revision is None else revision,
        )
    )


async def test_sonoff_acknowledge_never_clears_or_operates(
    hass, devices, hass_ws_client
):
    entry, leak, group = await simulated(hass, devices)
    panel = entry.runtime_data.panel
    review = panel.followup
    assert not review.groups and not review.rows
    await change(hass, leak, "on")
    uid = panel.water.rows[0]["id"]
    client = await hass_ws_client(hass)

    async def request(number, op):
        await client.send_json(
            dict(
                id=number,
                type="alarmmesh/incident_review",
                target=uid,
                operation=op,
                revision=review.revision,
            )
        )
        return await client.receive_json()

    assert not (await request(1, "close"))["success"]
    assert (await request(2, "seen"))["success"]
    assert not (await request(3, "seen"))["success"]
    assert review.rows[uid]["seen"]
    assert hass.states.get(leak.entity_id).state == "on"
    assert panel.water.rows[0]["status"] == "active"
    assert not panel.water.rows[0]["phones"]
    await edit(review, "hold", group)
    await change(hass, leak, "off")
    assert not review.rows
    assert panel.water.rows[0]["status"] == "cleared"
    await client.close()


async def test_sonoff_recovery_requires_positive_clear_survives_reload(hass, devices):
    entry, leak, group = await simulated(hass, devices)
    panel = entry.runtime_data.panel
    review = panel.followup
    await edit(review, "hold", group)
    await change(hass, leak, "on")
    uid = panel.water.rows[0]["id"]
    await edit(review, "seen", uid)
    for value in ("unknown", "unavailable"):
        await change(hass, leak, value)
        item = panel.snapshot()["followup"]["items"][0]
        assert item["value"] == value and item["readings"][0]["changed"]
        assert item["readings"][0]["entity_id"] == leak.entity_id
        with pytest.raises(ValueError):
            await edit(review, "close", uid)
    await change(hass, leak, "off", restored=True)
    assert not review.rows[uid]["ended"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    review = entry.runtime_data.panel.followup
    assert review.rows[uid]["seen"] and not review.rows[uid]["ended"]
    await change(hass, leak, "off")
    assert review.rows[uid]["ended"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel
    review = panel.followup
    assert review.rows[uid]["ended"] and group in review.groups
    rev = review.revision
    await change(hass, leak, "on")
    new = panel.water.rows[0]["id"]
    assert uid != new and not review.rows[new]["seen"]
    with pytest.raises(ValueError):
        await edit(review, "close", uid, rev)
    await edit(review, "close", uid)
    assert set(review.rows) == {new} and panel.water.rows[0]["status"] == "active"
    assert panel.water.rows[1]["status"] == "cleared"
    assert hass.states.get(leak.entity_id).state == "on"
    await edit(review, "auto", group)
    await change(hass, leak, "off")
    assert review.rows[new]["ended"]
    await edit(review, "close", new)
    await change(hass, leak, "on")
    await change(hass, leak, "off")
    assert not review.rows


async def test_group_review_invalid_and_deleted(hass, devices):
    entry, _, group = await simulated(hass, devices)
    panel = entry.runtime_data.panel
    review = panel.followup
    for op in ("hold", "seen", "close", "other"):
        with pytest.raises(ValueError):
            await edit(review, op, "missing")
    await edit(review, "hold", group)
    save_hazard_routing(
        hass, entry, dict(operation="delete", group_id=group, kind="water", revision=1)
    )
    panel.hub.publish()
    assert not review.groups


async def test_overlapping_water_groups_and_save_retry(hass, devices, monkeypatch):
    entry, leak, group = await simulated(hass, devices)
    panel = entry.runtime_data.panel
    review = panel.followup
    save_hazard_routing(
        hass,
        entry,
        dict(
            operation="create",
            name="House",
            kind="water",
            members=[leak.id],
            phones=[],
            revision=1,
        ),
    )
    other = entry.options["hazard_groups"][-1]["id"]
    await edit(review, "hold", other)
    assert group not in review.groups
    await change(hass, leak, "on")
    uid = panel.water.rows[0]["id"]
    assert len(review.rows) == 1 and review.rows[uid]["hold"]

    async def fail(_data):
        raise OSError

    with monkeypatch.context() as m:
        m.setattr(type(review.store), "async_save", lambda self, data: fail(data))
        with pytest.raises(ValueError, match="review_error"):
            await edit(review, "seen", uid)
    assert review.error and panel.water.rows[0]["status"] == "active"
    await edit(review, "retry", "store")
    assert not review.error
    await change(hass, leak, "off")
    assert review.rows[uid]["ended"]
