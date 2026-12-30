"""Per-detector alert words and phone sounds; simulated phones and detectors."""

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from test_incident_features import settle
from test_phone_profiles import phone
from test_water_leaks import devices as devices
from test_water_leaks import setup_entry

from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.alarmmesh.alert_texts import MAX_LENGTH, normalize_text
from custom_components.alarmmesh.automation import AutomationError
from custom_components.alarmmesh.notification_profiles import (
    IOS_SOUND_CATALOG,
    ProfileError,
    sound_matches_kind,
    validate_profile,
)
from custom_components.alarmmesh.panel import save_hazard_routing

IPHONE, ANDROID = "mobile_app_sim_iphone", "mobile_app_sim_android"
SMOKE_NAME = {"device_class": "smoke", "friendly_name": "Landing"}
NAMES = {"attic_co": "CO zolder", "laundry": "Wasruimte"}


def named(hass, entity, state):
    name = next(NAMES[key] for key in NAMES if key in entity.entity_id)
    hass.states.async_set(entity.entity_id, state, {"friendly_name": name})


@pytest.fixture
def phones(hass):
    sent = []

    async def receive(call):
        sent.append((call.service, dict(call.data)))

    for target in (IPHONE, ANDROID):
        hass.services.async_register("notify", target, receive)
    ios, _ = phone(hass, IPHONE, "ios")
    android, _ = phone(hass, ANDROID, "android")
    return sent, ios, android


def smoke_detector(hass, name="Landing"):
    owner = MockConfigEntry(domain="simulated_bridge")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id, identifiers={("simulated_bridge", name)}
    )
    entity = er.async_get(hass).async_get_or_create(
        "binary_sensor",
        "simulated_bridge",
        name,
        config_entry=owner,
        device_id=device.id,
        original_device_class="smoke",
        suggested_object_id="smoke_" + name.lower(),
    )
    hass.states.async_set(
        entity.entity_id, "off", {"device_class": "smoke", "friendly_name": name}
    )
    return entity


async def save_text(client, entry, kind, source, text, *, revision=None):
    panel = entry.runtime_data.panel
    await client.send_json_auto_id(
        {
            "type": "alarmmesh/alert_text",
            "kind": kind,
            "source": source,
            "text": text,
            "revision": panel.alert_texts.revision if revision is None else revision,
        }
    )
    return await client.receive_json()


def routing(hass, entry, **msg):
    save_hazard_routing(
        hass, entry, {"revision": entry.options.get("routing_revision", 0), **msg}
    )


def private(hass, entry, on):
    routing(
        hass,
        entry,
        operation="preferences",
        urgent_kinds=["co", "water"],
        phone_dashboard="",
        private_alerts=on,
    )


async def test_smoke_words_only_in_the_active_alarm(hass, phones, hass_ws_client):
    sent, ios, android = phones
    smoke = smoke_detector(hass)
    entry = await setup_entry(hass, {"source_entity_ids": [smoke.entity_id]})
    panel = entry.runtime_data.panel
    client = await hass_ws_client(hass)
    reply = await save_text(
        client, entry, "smoke", smoke.entity_id, "  Kinderen\tslapen boven  "
    )
    assert reply["success"], reply
    assert panel.snapshot()["sources"][0]["alert_text"] == {
        "text": "Kinderen slapen boven",
        "current": True,
    }
    await panel.effects.settings.save(
        {
            "enabled": True,
            "recovery": True,
            "recipients": [
                {"service": IPHONE, "enabled": True, "profile": ios},
                {"service": ANDROID, "enabled": True, "profile": android},
            ],
        },
        panel.effects.settings.revision,
        True,
    )
    hass.states.async_set(smoke.entity_id, "on", SMOKE_NAME)
    await settle(hass, entry)
    episode = panel.effects.episodes["notifications"]
    link = f"/alarmmesh-incident?incident={episode['id']}"
    alerts = dict(sent)
    assert len(sent) == 2
    for target, data in alerts.items():
        assert data["title"] == "Smoke alert · Landing"
        assert data["message"].splitlines()[:2] == ["Kinderen slapen boven", "Landing"]
        assert data["data"]["url" if target == IPHONE else "clickAction"] == link
    assert alerts[IPHONE]["data"]["push"]["sound"]["critical"] == 1
    assert alerts[ANDROID]["data"]["channel"] == "alarm_stream"
    hass.states.async_set(smoke.entity_id, "off", SMOKE_NAME)
    await settle(hass, entry)
    assert len(sent) == 4
    for _, data in sent[2:]:
        assert "Kinderen" not in data["message"]
        assert data["title"] == "AlarmMesh · Smoke reports cleared"
    request = "a" * 32
    token = panel.effects.confirmation(IPHONE, request)
    test = await panel.effects.manual("notification", IPHONE, token, True, request)
    assert test["status"] == "accepted"
    assert "Kinderen" not in sent[-1][1]["message"]
    private(hass, entry, True)
    preview = panel.effects.message(
        {"id": "x", "phase": "start", "origins": [smoke.entity_id]}, example=True
    )
    assert preview["message"] == "Open AlarmMesh for details."
    assert preview["title"] == "AlarmMesh · Smoke reported"


async def test_two_incidents_each_carry_their_own_words_sound_and_link(
    hass, phones, devices, hass_ws_client
):
    sent, ios, android = phones
    co = devices("attic_co", "E12", "carbon_monoxide", "carbon_monoxide", "Nous")
    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    for entity in (co, leak):
        named(hass, entity, "off")
    entry = await setup_entry(
        hass,
        {
            "co_sources": [co.entity_id],
            "water_sources": [leak.entity_id],
            "co_phones": [IPHONE, ANDROID],
            "water_phones": [IPHONE, ANDROID],
        },
    )
    panel = entry.runtime_data.panel
    # An existing iPhone profile from an earlier version: a room voice for water.
    existing = {**ios, "sound": "US-EN-Alexa-Water-Detected-In-Kitchen.wav"}
    routing(
        hass,
        entry,
        operation="defaults",
        kind="water",
        phones=[IPHONE, ANDROID],
        phone_profiles={IPHONE: existing},
    )
    # A new profile: an imported iOS alarm tone for CO, still critical.
    tone = {**ios, "sound": "alarm.caf", "sound_source": "imported", "volume": 0.7}
    routing(
        hass,
        entry,
        operation="create",
        kind="co",
        name="Zolder",
        members=[co.id],
        phones=[IPHONE, ANDROID],
        phone_profiles={IPHONE: tone, ANDROID: android},
    )
    client = await hass_ws_client(hass)
    assert (await save_text(client, entry, "co", co.id, "Ramen open, naar buiten"))[
        "success"
    ]
    assert (
        await save_text(client, entry, "water", leak.id, "Hoofdkraan zit in de kelder")
    )["success"]
    named(hass, co, "on")
    named(hass, leak, "on")
    await hass.async_block_till_done()
    co_row, leak_row = panel.co.rows[0], panel.water.rows[0]
    assert len(sent) == 4  # One alert per phone per incident.
    by = {(target, data["title"].split(" · ")[0]): data for target, data in sent}
    co_ios = by[(IPHONE, "Carbon monoxide (CO) reported")]
    assert co_ios["message"] == "Ramen open, naar buiten\nCO zolder"
    assert co_ios["data"]["url"] == f"/alarmmesh-incident?incident={co_row['id']}"
    assert co_ios["data"]["push"]["sound"] == {
        "name": "alarm.caf",
        "critical": 1,
        "volume": 0.7,
    }
    co_android = by[(ANDROID, "Carbon monoxide (CO) reported")]
    assert co_android["data"]["channel"] == "alarm_stream"
    assert co_android["data"]["clickAction"].endswith(co_row["id"])
    leak_ios = by[(IPHONE, "Water leak reported")]
    assert leak_ios["message"] == "Hoofdkraan zit in de kelder\nWasruimte"
    assert leak_ios["data"]["url"].endswith(leak_row["id"])
    assert leak_ios["data"]["push"]["sound"]["name"] == existing["sound"]
    # Water is not urgent by default: Android keeps the ordinary General channel.
    leak_android = by[(ANDROID, "Water leak reported")]
    assert leak_android["message"] == "Hoofdkraan zit in de kelder\nWasruimte"
    assert leak_android["data"]["clickAction"].endswith(leak_row["id"])
    assert not {"priority", "channel", "ttl"} & set(leak_android["data"])
    # Recovery closes both incidents without a new alert or old words.
    named(hass, co, "off")
    named(hass, leak, "off")
    await hass.async_block_till_done()
    assert len(sent) == 4
    assert [panel.co.rows[0]["status"], panel.water.rows[0]["status"]] == [
        "cleared",
        "cleared",
    ]
    # Privacy: no words, no place, and the room voice becomes the generic voice.
    private(hass, entry, True)
    named(hass, leak, "on")
    await hass.async_block_till_done()
    hidden = dict(sent[4:])
    assert hidden[IPHONE]["title"] == "Water leak reported"
    assert hidden[IPHONE]["message"] == "Open the incident in AlarmMesh."
    assert (
        hidden[IPHONE]["data"]["push"]["sound"]["name"]
        == "US-EN-Alexa-Water-Detected-Generic.wav"
    )
    assert "Hoofdkraan" not in str(hidden)


async def test_words_follow_a_rename_but_not_a_replacement(
    hass, phones, devices, hass_ws_client
):
    sent, _, _ = phones
    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    named(hass, leak, "off")
    entry = await setup_entry(
        hass, {"water_sources": [leak.entity_id], "water_phones": [IPHONE]}
    )
    panel = entry.runtime_data.panel
    client = await hass_ws_client(hass)
    assert (await save_text(client, entry, "water", leak.id, "Kraan dicht"))["success"]
    registry = er.async_get(hass)
    renamed = registry.async_update_entity(
        leak.entity_id, new_entity_id="binary_sensor.wasruimte_lek", name="Wasruimte"
    )
    await hass.async_block_till_done()
    hass.states.async_set(renamed.entity_id, "off")
    await hass.async_block_till_done()
    assert panel.alert_texts.text(panel, "water", leak.id) == "Kraan dicht"
    # The entry keeps its place in the list but reports another identity: the
    # old words stay visible for review and are never sent.
    registry.async_update_entity(
        renamed.entity_id, new_unique_id="laundry_water_leak_reinterviewed"
    )
    await hass.async_block_till_done()
    assert panel.alert_texts.view(panel, "water", leak.id) == {
        "text": "Kraan dicht",
        "current": False,
    }
    assert panel.alert_texts.text(panel, "water", leak.id) is None
    hass.states.async_set(renamed.entity_id, "on", {"friendly_name": "Wasruimte"})
    await hass.async_block_till_done()
    assert sent and all("Kraan" not in data["message"] for _, data in sent)
    # A replacement detector is its own registry entry and starts without words.
    spare = devices("spare", "SJCGQ11LM", "water_leak", "moisture")
    assert all(not key.endswith(spare.id) for key in panel.alert_texts.items)
    # The same entry moved to a device the list does not accept is not followed.
    other = dr.async_get(hass).async_get_or_create(
        config_entry_id=leak.config_entry_id,
        identifiers={("mqtt", "zigbee2mqtt_replacement")},
        manufacturer="Aqara",
        model="SJCGQ11LM",
    )
    registry.async_update_entity(renamed.entity_id, device_id=other.id)
    await hass.async_block_till_done()
    assert panel.alert_texts.view(panel, "water", leak.id) is None
    assert panel.alert_texts.text(panel, "water", leak.id) is None


async def test_preview_shows_what_the_phone_receives(hass, devices, hass_ws_client):
    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    named(hass, leak, "off")
    smoke = smoke_detector(hass)
    entry = await setup_entry(
        hass,
        {"water_sources": [leak.entity_id], "source_entity_ids": [smoke.entity_id]},
    )
    client = await hass_ws_client(hass)

    async def preview(kind, source, text):
        await client.send_json_auto_id(
            {
                "type": "alarmmesh/alert_text_preview",
                "kind": kind,
                "source": source,
                "text": text,
            }
        )
        return await client.receive_json()

    water = (await preview("water", leak.id, "Kraan dicht"))["result"]
    assert water["title"] == "Water leak reported · Wasruimte"
    assert water["message"] == "Kraan dicht\nWasruimte"
    assert water["private"] is False
    plain = (await preview("water", leak.id, ""))["result"]
    assert plain["message"] == "Wasruimte"
    fire = (await preview("smoke", smoke.entity_id, "Kinderen boven"))["result"]
    assert fire["title"] == "Smoke alert · Landing"
    assert fire["message"].startswith("Kinderen boven\nLanding")
    assert "Tap to view the smoke incident." in fire["message"]
    private(hass, entry, True)
    hidden = (await preview("water", leak.id, "Kraan dicht"))["result"]
    assert hidden == {
        "title": "Water leak reported",
        "message": "Open the incident in AlarmMesh.",
        "private": True,
        "opens_incident": True,
    }
    for kind, source in [("water", leak.id), ("smoke", smoke.entity_id)]:
        request = {"type": "alarmmesh/route", "source": source}
        if kind != "smoke":
            request["kind"] = kind
        await client.send_json_auto_id(request)
        drill = (await client.receive_json())["result"]
        assert drill["readonly"] and drill["notification_preview"]["private"]
        assert "Wasruimte" not in str(drill["notification_preview"])
        assert "Landing" not in str(drill["notification_preview"])
    await client.send_json_auto_id(
        {"type": "alarmmesh/route", "kind": "co", "source": leak.id}
    )
    assert (await client.receive_json())["error"]["code"] == "invalid_preview"
    long = await preview("water", leak.id, "x" * (MAX_LENGTH + 1))
    assert long["error"]["code"] == "alert_text_too_long"
    unknown = await preview("co", leak.id, "x")
    assert unknown["error"]["code"] == "alert_text_source"


async def test_saving_checks_revision_and_source(hass, devices, hass_ws_client):
    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    named(hass, leak, "off")
    entry = await setup_entry(hass, {"water_sources": [leak.entity_id]})
    panel = entry.runtime_data.panel
    client = await hass_ws_client(hass)
    assert (await save_text(client, entry, "water", leak.id, "Eerst"))["success"]
    stale = await save_text(client, entry, "water", leak.id, "Later", revision=0)
    assert stale["error"]["code"] == "alert_text_changed"
    missing = await save_text(client, entry, "co", leak.id, "Nee")
    assert missing["error"]["code"] == "alert_text_source"
    assert (await save_text(client, entry, "water", leak.id, "   "))["success"]
    assert panel.alert_texts.view(panel, "water", leak.id) == {
        "text": "",
        "current": True,
    }
    assert panel.alert_texts.items == {}


async def test_damaged_storage_is_never_used(hass, hass_storage, devices):
    leak = devices("laundry", "SJCGQ11LM", "water_leak", "moisture")
    named(hass, leak, "off")
    entry = await setup_entry(hass, {"water_sources": [leak.entity_id]})
    panel = entry.runtime_data.panel
    hass_storage[f"alarmmesh.alert_texts.{entry.entry_id}"] = {
        "version": 1,
        "data": {"schema": 1, "revision": 1, "items": {"water:x": {"text": "Hi"}}},
    }
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    panel = entry.runtime_data.panel
    assert panel.alert_texts.error == "alert_text_storage_error"
    assert panel.snapshot()["alert_texts"]["error"] == "alert_text_storage_error"
    assert panel.alert_texts.text(panel, "water", leak.id) is None


def test_text_is_one_plain_line():
    assert normalize_text(" Ramen\nopen nu ") == "Ramen open nu"
    assert normalize_text("") == ""
    with pytest.raises(AutomationError, match="alert_text_too_long"):
        normalize_text("x" * (MAX_LENGTH + 1))
    with pytest.raises(AutomationError, match="alert_text_invalid"):
        normalize_text(5)


def test_sound_catalog_groups_and_fits_each_alarm():
    groups = {entry["group"] for entry in IOS_SOUND_CATALOG.values()}
    assert groups == {"default", "tone", "voice"}

    def fits(sound, kind):
        return sound_matches_kind({"sound": sound}, kind)

    assert fits("alarm.caf", "co") and fits("default", "manual")
    assert fits("US-EN-Morgan-Freeman-Vacate-The-Premises.wav", "co")
    assert not fits("US-EN-Morgan-Freeman-Vacate-The-Premises.wav", "water")
    assert not fits("US-EN-Alexa-Smoke-Detected-Generic.wav", "co")
    assert not fits("US-EN-Alexa-Water-Detected-Generic.wav", "co")
    assert fits("US-EN-Daisy-Kitchen-Sink-Leak.wav", "water")
    assert not fits("US-EN-Daisy-Kitchen-Sink-Leak.wav", "smoke")
    profile = {
        "version": 1,
        "platform": "ios",
        "origin": "user",
        "identity": "a" * 64,
        "critical": True,
        "sound": "alarm.caf",
        "volume": 1.0,
    }
    validate_profile({**profile, "sound_source": "imported"})
    # A system tone is never pre-installed: it must be stored as an imported file.
    with pytest.raises(ProfileError, match="invalid_phone_sound"):
        validate_profile({**profile, "sound_source": "bundled"})


async def test_hidden_rooms_replace_a_smoke_room_voice(hass, phones):
    sent, ios, _ = phones
    smoke = smoke_detector(hass)
    entry = await setup_entry(hass, {"source_entity_ids": [smoke.entity_id]})
    panel = entry.runtime_data.panel
    kitchen = {**ios, "sound": "US-EN-Alexa-Smoke-Detected-In-Kitchen.wav"}
    await panel.effects.settings.save(
        {
            "enabled": True,
            "recovery": False,
            "recipients": [{"service": IPHONE, "enabled": True, "profile": kitchen}],
        },
        panel.effects.settings.revision,
        True,
    )
    plan = panel.effects.phone_plan(IPHONE, test=True)
    assert plan["message"]["data"]["push"]["sound"]["name"] == kitchen["sound"]
    private(hass, entry, True)
    plan = panel.effects.phone_plan(IPHONE, test=True)
    assert (
        plan["message"]["data"]["push"]["sound"]["name"]
        == "US-EN-Alexa-Smoke-Detected-Generic.wav"
    )
    # The saved choice and its urgency stay as the user set them.
    assert plan["profile"] == kitchen
    assert panel.effects.phone_profile(IPHONE)["critical"] is True
