"""Reviewed Companion payloads, never phone permission or delivery assertions.

Contracts and bundled filenames: docs/phone-alerts.md (2026-11-17).
No audio is shipped, downloaded or played by AlarmMesh.
"""

import hashlib
import json
import math
import re
from copy import deepcopy

from homeassistant.util import slugify

from .hazards import DEFAULT_URGENT, groups_for_source

_SMOKE = ("smoke",)
_WATER = ("water", "level")
_SMOKE_GENERIC = "US-EN-Alexa-Smoke-Detected-Generic.wav"
_WATER_GENERIC = "US-EN-Alexa-Water-Detected-Generic.wav"


def _voice(label, kinds, generic=None):
    entry = {"group": "voice", "label": label, "kinds": kinds}
    if generic:
        entry["generic"] = generic
    return entry


# Documented Companion sounds (docs/phone-alerts.md). Voices are pre-installed
# English recordings. iOS system tones play only after the user imports them in
# Companion, so a profile stores them as imported files. "kinds" lists the alarms
# a sound describes (absent: every alarm). "generic" replaces a voice that names a
# room when phone alerts hide names and rooms.
IOS_SOUND_CATALOG = {
    "default": {"group": "default", "label": "sound_default"},
    "alarm.caf": {"group": "tone", "label": "sound_tone_alarm"},
    "long_low_short_high.caf": {"group": "tone", "label": "sound_tone_low_high"},
    "short_double_high.caf": {"group": "tone", "label": "sound_tone_double_high"},
    "Telegraph.caf": {"group": "tone", "label": "sound_tone_telegraph"},
    _SMOKE_GENERIC: _voice("sound_smoke", _SMOKE),
    "US-EN-Alexa-Smoke-Detected-In-Kitchen.wav": _voice(
        "sound_kitchen", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Alexa-Smoke-Detected-In-Garage.wav": _voice(
        "sound_garage", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Alexa-Smoke-Detected-In-Basement.wav": _voice(
        "sound_smoke_basement", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Morgan-Freeman-Vacate-The-Premises.wav": _voice(
        "sound_vacate", ("smoke", "co", "heat", "gas")
    ),
    _WATER_GENERIC: _voice("sound_water", _WATER),
    "US-EN-Alexa-Water-Detected-In-Basement.wav": _voice(
        "sound_water_basement", _WATER, _WATER_GENERIC
    ),
    "US-EN-Alexa-Water-Detected-In-Garage.wav": _voice(
        "sound_water_garage", _WATER, _WATER_GENERIC
    ),
    "US-EN-Alexa-Water-Detected-In-Kitchen.wav": _voice(
        "sound_water_kitchen", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Kitchen-Sink-Leak.wav": _voice(
        "sound_leak_sink", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Laundry-Room-Leak.wav": _voice(
        "sound_leak_laundry", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Water-Heater-Leak.wav": _voice(
        "sound_leak_heater", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Guest-Bath-Leak.wav": _voice(
        "sound_guest_bath", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Master-Bath-Leak.wav": _voice(
        "sound_master_bath", _WATER, _WATER_GENERIC
    ),
    "US-EN-Daisy-Refrigerator-Leak.wav": _voice(
        "sound_refrigerator", _WATER, _WATER_GENERIC
    ),
    "US-EN-Morgan-Freeman-Smoke-Detected-In-Basement.wav": _voice(
        "sound_morgan_smoke_basement", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Morgan-Freeman-Smoke-Detected-In-Kitchen.wav": _voice(
        "sound_morgan_smoke_kitchen", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Morgan-Freeman-Smoke-Detected-In-Garage.wav": _voice(
        "sound_morgan_smoke_garage", _SMOKE, _SMOKE_GENERIC
    ),
    "US-EN-Morgan-Freeman-Water-Detected-In-Basement.wav": _voice(
        "sound_morgan_water_basement", _WATER, _WATER_GENERIC
    ),
    "US-EN-Morgan-Freeman-Water-Detected-In-Kitchen.wav": _voice(
        "sound_morgan_water_kitchen", _WATER, _WATER_GENERIC
    ),
    "US-EN-Morgan-Freeman-Water-Detected-In-Garage.wav": _voice(
        "sound_morgan_water_garage", _WATER, _WATER_GENERIC
    ),
    "US-EN-Morgan-Freeman-Smartthings-Detected-Carbon-Monoxide.wav": _voice(
        "sound_st_co", ("co",)
    ),
    "US-EN-Morgan-Freeman-Smartthings-Detected-Smoke.wav": _voice(
        "sound_st_smoke", _SMOKE
    ),
}
# Pre-installed sounds, valid as a "bundled" profile sound.
IOS_SOUNDS = {
    sound: entry["label"]
    for sound, entry in IOS_SOUND_CATALOG.items()
    if entry["group"] != "tone"
}
# Android: ordinary alerts use Companion's default channel, critical alerts the
# alarm stream (docs: notifications-basic and critical-notifications).
ANDROID_CHANNELS = {"ordinary": "General", "critical": "alarm_stream"}


class ProfileError(ValueError):
    """Allowlisted public error, without registration data."""


def receiver_metadata(hass, target):
    """Match an unambiguous mobile_app registration, never guess from its name."""
    service = hass.services.async_services().get("notify", {}).get(target)
    matches = [
        entry
        for entry in hass.config_entries.async_entries("mobile_app")
        if isinstance(entry.data.get("device_name"), str)
        and "mobile_app_" + slugify(entry.data["device_name"]) == target
    ]
    if len(matches) == 1:
        entry = matches[0]
        os_name = str(entry.data.get("os_name", "")).lower()
        platform = {"ios": "ios", "android": "android"}.get(os_name, "unknown")
        identity = [entry.entry_id, entry.unique_id, entry.data.get("device_id")]
        origin = "metadata" if platform != "unknown" else "user"
        scope = "registration"
    else:
        platform, origin, scope = "unknown", "user", "session"
        # Without a reliable registration, a restart/replacement requires review.
        # This binding is deliberately not represented as a durable phone identity.
        identity = [target, id(service)]
    return {
        "platform": platform,
        "origin": origin,
        "identity_scope": scope,
        "identity": hashlib.sha256(json.dumps(identity).encode()).hexdigest()
        if service
        else "",
    }


def validate_profile(profile):
    if not isinstance(profile, dict):
        raise ProfileError("invalid_phone_profile")
    common = {"version", "platform", "origin", "identity", "critical"}
    ios = {"sound", "sound_source", "volume"}
    if (
        set(profile) != common | (ios if profile.get("platform") == "ios" else set())
        or any(
            not isinstance(profile.get(k), str)
            for k in ("platform", "origin", "identity")
        )
        or type(profile.get("version")) is not int
        or profile["version"] != 1
        or profile.get("platform") not in {"unknown", "ios", "android"}
        or profile.get("origin") not in {"user", "metadata"}
        or type(profile.get("critical")) is not bool
        or not isinstance(profile.get("identity"), str)
        or not re.fullmatch(r"[a-f0-9]{64}", profile["identity"])
        or profile["critical"]
        and profile["platform"] == "unknown"
    ):
        raise ProfileError("invalid_phone_profile")
    if profile["platform"] == "ios":
        sound, volume = profile["sound"], profile["volume"]
        if (
            not isinstance(sound, str)
            or not isinstance(profile["sound_source"], str)
            or profile["sound_source"] not in {"bundled", "imported"}
            or profile["sound_source"] == "bundled"
            and sound not in IOS_SOUNDS
            or profile["sound_source"] == "imported"
            and not re.fullmatch(
                r"[A-Za-z0-9][A-Za-z0-9 _.-]{0,95}\.(wav|caf|aiff)", sound
            )
            or type(volume) not in {int, float}
            or not math.isfinite(volume)
            or not 0 <= volume <= 1
        ):
            raise ProfileError("invalid_phone_sound")


def check_profile(hass, target, profile):
    validate_profile(profile)
    current = receiver_metadata(hass, target)
    if profile["identity"] != current["identity"]:
        raise ProfileError("phone_identity_changed")
    if (
        current["platform"] != "unknown"
        and current["platform"] != profile["platform"]
        or profile["origin"] == "metadata"
        and current["platform"] == "unknown"
    ):
        raise ProfileError("phone_platform_changed")


def sound_matches_kind(profile, kind):
    entry = IOS_SOUND_CATALOG.get(profile.get("sound", "default"))
    return not entry or "kinds" not in entry or kind in entry["kinds"]


def private_sound(profile, private):
    """A voice that names a room would reveal it; use its generic wording."""
    generic = (IOS_SOUND_CATALOG.get((profile or {}).get("sound")) or {}).get("generic")
    if private and generic:
        return {**profile, "sound": generic, "sound_source": "bundled"}
    return profile


def inherited_profile(options, kind, shared, meta):
    """Resolve the default without rebinding a saved phone to a new device."""
    urgent = kind in options.get("urgent_kinds", DEFAULT_URGENT)
    if shared:
        profile = dict(shared)
    elif meta.get("identity"):
        profile = {
            "version": 1,
            "platform": meta["platform"],
            "identity": meta["identity"],
            "origin": meta["origin"],
            "critical": False,
        }
        if profile["platform"] == "ios":
            profile.update(sound="default", sound_source="bundled", volume=1.0)
    else:
        return None
    if kind == "water" and profile["platform"] == "ios":
        profile.update(
            critical=urgent, sound="default", sound_source="bundled", volume=1.0
        )
    elif not urgent:
        profile["critical"] = False
    if profile["platform"] == "ios" and (
        not urgent or not sound_matches_kind(profile, kind)
    ):
        profile.update(sound="default", sound_source="bundled")
    return profile


def routed_profile(hass, options, kind, source, target, shared):
    """Prefer urgency, then explicit group choices, then group creation order."""
    options_by_group = [
        group.get("phone_profiles", {}).get(target)
        for group in groups_for_source(options, kind, source)
        if target in group["phones"]
    ] or [None]
    default = options.get("hazard_phone_profiles", {}).get(kind, {}).get(target)
    use_default_sound = bool(default) or kind in options.get(
        "urgent_kinds", DEFAULT_URGENT
    )
    if None in options_by_group and default is None:
        default = inherited_profile(
            options, kind, shared, receiver_metadata(hass, target)
        )
    winner = max(
        options_by_group,
        key=lambda p: (bool((p or default or {}).get("critical")), p is not None),
    )
    profile, use_sound = (winner, True) if winner else (default, use_default_sound)
    return private_sound(profile, options.get("private_alerts")), use_sound


def build_plan(hass, target, profile, message, *, apply_sound):
    """One side-effect-free plan for preview, explicit test and incident dispatch."""
    payload = deepcopy(message)
    if profile is None:
        return payload  # beta.11 ordinary messages remain byte-for-byte equivalent.
    check_profile(hass, target, profile)
    data = payload.setdefault("data", {})
    if profile["platform"] == "android" and "url" in data:
        data["clickAction"] = data.pop("url")
    if not apply_sound:
        return payload
    if profile["platform"] == "ios":
        sound = profile["sound"]
        if profile["critical"]:
            sound = {"name": sound, "critical": 1, "volume": profile["volume"]}
        data["push"] = {"sound": sound}
    elif profile["platform"] == "android" and profile["critical"]:
        data.update(priority="high", ttl=0, channel="alarm_stream")
    return payload
