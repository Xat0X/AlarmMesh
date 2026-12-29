"""Opt-in indoor climate monitoring. Independent of life-safety incidents."""

import asyncio
import math
import re
from collections import defaultdict
from copy import deepcopy
from datetime import timedelta

import voluptuous as vol

from homeassistant.core import callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .automation import AutomationError, recipients, script_target, send_notification
from .climate_devices import DOMAINS, DirectDevices, describe, resolve
from .const import DOMAIN
from .notification_profiles import build_plan, inherited_profile, receiver_metadata

# Bind each rule to a class AND a unit. Never reinterpret a saved threshold.
METRICS = {
    "co2": ("carbon_dioxide", "ppm", 1, 1000000, "CO₂"),
    "temperature": ("temperature", "°C", -273.15, 1000, "Temperature"),
    "temperature_f": ("temperature", "°F", -459.67, 1832, "Temperature"),
    "humidity": ("humidity", "%", 0, 100, "Humidity"),
    "pm1": ("pm1", "µg/m³", 0, 1000000, "PM1"),
    "pm25": ("pm25", "µg/m³", 0, 1000000, "PM2.5"),
    "pm10": ("pm10", "µg/m³", 0, 1000000, "PM10"),
    "voc": ("volatile_organic_compounds", "µg/m³", 0, 1000000, "VOC / TVOC"),
    "voc_mg": ("volatile_organic_compounds", "mg/m³", 0, 1000, "VOC / TVOC"),
    "voc_ppb": ("volatile_organic_compounds_parts", "ppb", 0, 1000000000, "VOC / TVOC"),
    "voc_ppm": ("volatile_organic_compounds_parts", "ppm", 0, 1000000, "VOC / TVOC"),
    "voc_index": (None, "index", 1, 500, "VOC"),
    "nox_index": (None, "index", 1, 500, "NOx"),
}
MAX_AGE = timedelta(minutes=30)
CLOCK = vol.All(str, vol.Match(r"^(?:[01]\d|2[0-3]):[0-5]\d\Z"))
IDENTITY = vol.All(str, vol.Length(min=1, max=255))
TARGET = vol.Schema({"id": IDENTITY, "identity": IDENTITY}, required=True)


def integer(value):
    if type(value) is not int:
        raise vol.Invalid("integer required")
    return value


def number(value):
    if type(value) not in (int, float) or not -1000 <= value <= 1000000000:
        raise vol.Invalid("finite number required")
    return value


DIRECT = vol.Schema(
    {
        "id": IDENTITY,
        "identity": IDENTITY,
        "device": IDENTITY,
        "action": vol.In(("on", "cool", "fan_mode", "percentage")),
        vol.Optional("speed"): vol.Any(
            IDENTITY, vol.All(integer, vol.Range(min=1, max=100))
        ),
        vol.Optional("start_speed"): IDENTITY,
        "after": vol.In(("restore", "leave")),
    },
    required=True,
)


def conflict(rules, key, rule):
    target = rule.get("device")
    return bool(
        target
        and rule["enabled"]
        and any(
            k != key
            and other["enabled"]
            and other.get("device")
            and other["device"]["device"] == target["device"]
            for k, other in rules.items()
        )
    )


def validate(rule):
    if target := rule.get("device"):
        action = target["action"]
        speed = target.get("speed")
        if (
            (action == "fan_mode" and not isinstance(speed, str))
            or (action == "percentage" and type(speed) is not int)
            or (action not in ("fan_mode", "percentage") and speed is not None)
            or ("start_speed" in target and action != "fan_mode")
        ):
            raise vol.Invalid("invalid fan speed")
    if (
        not METRICS[rule["metric"]][2]
        <= rule["low"]
        < rule["high"]
        <= METRICS[rule["metric"]][3]
        or (rule["recovery"] and not rule["start"])
        or (rule["start"] and rule["start"] == rule["recovery"])
        or len({p["id"] for p in rule["phones"]}) != len(rule["phones"])
        or (rule.get("device") and rule["start"])
        or (
            rule["enabled"]
            and not (rule["phones"] or rule["start"] or rule.get("device"))
        )
    ):
        raise vol.Invalid("invalid indoor climate rule")
    return rule


RULE = vol.All(
    vol.Schema(
        {
            "metric": vol.In(METRICS),
            "source": IDENTITY,
            vol.Optional("direction", default="above"): vol.In(("above", "below")),
            "high": number,
            "low": number,
            "minutes": vol.All(integer, vol.Range(min=1, max=1440)),
            "from": CLOCK,
            "until": CLOCK,
            "enabled": bool,
            "phones": vol.All([TARGET], vol.Length(max=20)),
            "start": vol.Any(None, TARGET),
            vol.Optional("device"): DIRECT,
            "recovery": vol.Any(None, TARGET),
        },
        required=True,
    ),
    validate,
)


def in_window(rule, local):
    start, end = rule["from"], rule["until"]
    now = local.strftime("%H:%M")
    if start == end:
        return True
    if start < end:
        return start <= now < end
    return now >= start or now < end


def unit_name(unit):
    return str(unit or "").strip().replace("μ", "µ").replace("m3", "m³")


def metric_for(entity, state=None):
    if (
        not entity
        or entity.domain != "sensor"
        or entity.platform == DOMAIN
        or entity.disabled_by
        or entity.entity_category is not None
        or entity.device_class not in (None, entity.original_device_class)
    ):
        return None
    kind = entity.original_device_class
    unit = unit_name(entity.unit_of_measurement)
    if not kind:
        # SEN5x gas indices are dimensionless. Never infer them from a
        # user-edited display name, an AQI, NO₂ or a gas concentration.
        if unit.lower() not in ("", "index", "voc index", "nox index", "tvoc index"):
            return None
        name = (entity.original_name or "").casefold()
        for gas in ("voc", "nox"):
            pattern = r"\b" + ("t?voc" if gas == "voc" else gas) + r"[\s_-]+index\b"
            if re.fullmatch(pattern, unit.lower()) or (
                entity.platform == "esphome"
                and re.search(pattern, name)
                and unit.lower() in ("", "index")
            ):
                return gas + "_index"
        return None
    # HA may convert a temperature or concentration into a user-selected unit.
    if (
        state is not None
        and state.state not in ("unknown", "unavailable")
        and not state.attributes.get("restored")
    ):
        reported = unit_name(state.attributes.get("unit_of_measurement"))
        if (
            kind
            in (
                "temperature",
                "volatile_organic_compounds",
                "volatile_organic_compounds_parts",
            )
            or not unit
        ):
            unit = reported or unit
    for key, (cls, symbol, *_) in METRICS.items():
        if kind == cls and (unit == symbol or (not unit and key == "co2")):
            return key
    return None


def eligible(entity, metric=None):
    found = metric_for(entity)
    return found is not None and (metric is None or found == metric)


def reading(hass, entity, now, metric="co2"):
    if not entity or metric not in METRICS:
        return None
    state = hass.states.get(entity.entity_id)
    if (
        not state
        or state.attributes.get("restored")
        or metric_for(entity, state) != metric
    ):
        return None
    if not timedelta(0) <= now - state.last_reported < MAX_AGE:
        return None
    return sample_value(state, metric)


def sample_value(state, metric):
    """Validate recorded values with the same class, unit and limits as live data."""
    if state.attributes.get("restored"):
        return None
    attrs = state.attributes
    kind, unit, low, high, _ = METRICS[metric]
    actual = unit_name(attrs.get("unit_of_measurement"))
    if kind is None:
        if actual.lower() not in (
            "",
            "index",
            metric.split("_")[0] + " index",
            "tvoc index" if metric == "voc_index" else "",
        ):
            return None
    elif actual != unit:
        return None
    if attrs.get("device_class") != kind:
        return None
    try:
        value = float(state.state)
    except ValueError, TypeError:
        return None
    return value if math.isfinite(value) and low <= value <= high else None


def crossed(rule, value):
    return value < rule["low"] if rule["direction"] == "below" else value > rule["high"]


def recovered(rule, value):
    return (
        value >= rule["high"] if rule["direction"] == "below" else value <= rule["low"]
    )


def sensor_details(hass, entity, state, metric, batteries):
    device = (
        dr.async_get(hass).async_get(entity.device_id) if entity.device_id else None
    )
    area_id = entity.area_id or (device.area_id if device else None)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    floor = (
        fr.async_get(hass).async_get_floor(area.floor_id)
        if area and area.floor_id
        else None
    )
    label = (
        entity.name
        or (device.name_by_user if device else None)
        or (state.attributes.get("friendly_name") if state else None)
        or (device.name if device else None)
        or entity.original_name
        or entity.entity_id.partition(".")[2].replace("_", " ")
    )
    _, unit, minimum, maximum, _ = METRICS[metric]
    battery = batteries.get(entity.device_id, [])
    return dict(
        name=label,
        area=area.name if area else None,
        area_id=area_id,
        floor={"id": floor.floor_id, "name": floor.name, "level": floor.level}
        if floor
        else None,
        battery=battery[0] if len(battery) == 1 else None,
        metric=metric,
        unit=unit,
        minimum=minimum,
        maximum=maximum,
    )


def battery_levels(hass, now, devices):
    levels = defaultdict(list)
    registry = er.async_get(hass)
    for e in (
        item
        for device in devices
        if device
        for item in er.async_entries_for_device(registry, device)
    ):
        if (
            not e.device_id
            or e.domain != "sensor"
            or e.disabled_by
            or e.original_device_class != "battery"
        ):
            continue
        state = hass.states.get(e.entity_id)
        if (
            not state
            or state.attributes.get("restored")
            or state.attributes.get("unit_of_measurement") != "%"
            or not timedelta(0) <= now - state.last_reported < timedelta(days=1)
        ):
            continue
        try:
            value = float(state.state)
        except ValueError, TypeError:
            continue
        if 0 <= value <= 100:
            levels[e.device_id].append(value)
    return levels


class IndoorClimate:
    """One independent rule per registry ID. Durable edges, no automatic retries."""

    def __init__(self, panel):
        self.panel = panel
        self.hass = panel.hass
        self.display_store = Store(
            self.hass,
            1,
            f"alarmmesh.climate_display.{panel.entry.entry_id}",
            atomic_writes=True,
        )
        self.display_lock = asyncio.Lock()
        self.visibility_store = Store(
            self.hass,
            1,
            f"alarmmesh.climate_visibility.{panel.entry.entry_id}",
            atomic_writes=True,
        )
        self.hidden_on_home: set[str] = set()
        self.visibility_lock = asyncio.Lock()
        self.visibility_error = False
        self.store = Store(
            self.hass,
            1,
            f"alarmmesh.climate.{panel.entry.entry_id}",
            atomic_writes=True,
        )
        self.rules = {}
        self.active = {}
        self.pending = {}
        self.revision = 0
        self.lock = asyncio.Lock()
        self.closed = False
        self.error = False
        self.listeners = []
        self.task = None
        self.dirty = False
        self.candidates = ()
        self.devices = DirectDevices(self)
        self.equipment = ()
        self._watched_ids = {}
        self.last_view = None

    async def display_layout(self, user_id, layout=None, revision=None):
        """Private, opt-in presentation only. Never touch rules or source visibility."""
        async with self.display_lock:
            try:
                saved = await self.display_store.async_load()
                if saved is None:
                    saved = {}
                current = saved.get(user_id, {"revision": 0, "layout": {}})
                if (
                    self.closed
                    or not user_id
                    or not isinstance(current.get("layout"), dict)
                    or not isinstance(current.get("revision"), int)
                ):
                    raise AutomationError("display_unavailable")
                if layout is None:
                    return current
                if current["revision"] != revision:
                    raise AutomationError("display_changed")
                item = {"revision": revision + 1, "layout": layout}
                await self.display_store.async_save({**saved, user_id: item})
                return item
            except AutomationError:
                raise
            except Exception as exc:
                raise AutomationError("display_unavailable") from exc

    async def load_visibility(self):
        """Read presentation preferences independently of automation storage."""
        try:
            stored = await self.visibility_store.async_load()
            if stored is not None:
                self.hidden_on_home = set(vol.Schema([IDENTITY])(stored))
        except Exception:
            # Show all readings and protect an unreadable preference file.
            self.visibility_error = True

    async def set_home_visibility(self, key: str | list[str], visible: bool):
        """Apply display choices without changing rules or HA entities."""
        keys = {key} if isinstance(key, str) else set(key)
        async with self.visibility_lock:
            if (
                self.closed
                or not keys
                or any(k not in self.candidates or not self._entity(k) for k in keys)
            ):
                raise AutomationError("climate_missing")
            if self.visibility_error:
                raise AutomationError("climate_visibility_storage")
            hidden = self.hidden_on_home.copy()
            if visible:
                hidden.difference_update(keys)
            else:
                hidden.update(keys)
            if hidden == self.hidden_on_home:
                return
            try:
                await self.visibility_store.async_save(sorted(hidden))
            except Exception as exc:
                raise AutomationError("climate_visibility_storage") from exc
            self.hidden_on_home = hidden
            self.panel.hub.publish()

    async def load(self):
        await self.load_visibility()
        try:
            data = await self.store.async_load()
            if data is None:
                return
            rules = vol.Schema({IDENTITY: RULE})(data["rules"])
            active = vol.Schema({IDENTITY: bool})(data["active"])
            if (
                any(
                    on and (not rules[k]["enabled"] or not rules[k]["start"])
                    for k, on in active.items()
                )
                or not active.keys() <= rules.keys()
                or len(rules) > 64
                or any(conflict(rules, k, r) for k, r in rules.items())
                or any(k != v["source"] for k, v in rules.items())
                or type(data["revision"]) is not int
                or data["revision"] < 0
            ):
                raise ValueError
            self.rules, self.active, self.revision = rules, active, data["revision"]
        except Exception:
            self.error = True

    async def _store(self, rules, active, revision):
        try:
            await self.store.async_save(
                deepcopy(dict(rules=rules, active=active, revision=revision))
            )
        except Exception as exc:
            self.error = True
            self.panel.hub.publish()
            raise AutomationError("climate_storage") from exc

    def _entity(self, key):
        entity = er.async_get(self.hass).async_get(key)
        return entity if entity and entity.id == key else None

    def _valid_target(self, target, phone=False):
        if phone:
            return (
                any(p["service"] == target["id"] for p in recipients(self.hass))
                and receiver_metadata(self.hass, target["id"])["identity"]
                == target["identity"]
            )
        script = script_target(self.hass, target["id"])
        return bool(script and script["identity"] == target["identity"])

    def _missing(self, rule):
        device = rule.get("device")
        missing = [device["id"]] if device and not resolve(self.hass, device) else []
        return (
            missing
            + [t["id"] for t in rule["phones"] if not self._valid_target(t, True)]
            + [
                t["id"]
                for t in (rule["start"], rule["recovery"])
                if t and not self._valid_target(t)
            ]
        )

    async def save(self, key, rule, revision, confirmed):
        async with self.lock:
            if self.error or self.closed or revision != self.revision:
                raise AutomationError("climate_changed")
            rules, active = dict(self.rules), dict(self.active)
            if rule is None:
                if not confirmed or key not in rules:
                    raise AutomationError("climate_confirm")
                del rules[key]
                active.pop(key, None)
            else:
                try:
                    rule = RULE(rule)
                except vol.Invalid as exc:
                    raise AutomationError("climate_invalid") from exc
                if rule["source"] != key or (key not in rules and len(rules) >= 64):
                    raise AutomationError("climate_invalid")
                original = rules.get(key)
                disabling = original and rule == {**original, "enabled": False}
                if rule["enabled"] and not confirmed:
                    raise AutomationError("climate_confirm")
                if conflict(rules, key, rule):
                    raise AutomationError("climate_busy")
                if not disabling:
                    entity = self._entity(key)
                    if (
                        not entity
                        or metric_for(entity, self.hass.states.get(entity.entity_id))
                        != rule["metric"]
                        or self._missing(rule)
                        or (
                            rule["enabled"]
                            and reading(
                                self.hass, entity, dt_util.utcnow(), rule["metric"]
                            )
                            is None
                        )
                    ):
                        raise AutomationError("climate_unavailable")
                    if key in active and rule["enabled"]:
                        raise AutomationError("climate_active")
                if key in active:
                    active[key] = False
                rules[key] = rule
            await self._store(rules, active, revision + 1)
            self.rules, self.active, self.revision = rules, active, revision + 1
            self.pending.pop(key, None)
            self.devices.reset(key)
            self.devices.last.pop(key, None)
            self.watch()
            self.last_view = None
            self.panel.hub.publish()

    @callback
    def watch(self):
        for unsubscribe in self.listeners:
            unsubscribe()
        self.listeners.clear()
        if self.closed:
            return
        self.last_view = None
        self.candidates = tuple(
            e.id
            for e in er.async_get(self.hass).entities.values()
            if e.domain == "sensor"
            and (eligible(e) or metric_for(e, self.hass.states.get(e.entity_id)))
        )
        self.equipment = tuple(
            e.id
            for e in er.async_get(self.hass).entities.values()
            if e.domain in DOMAINS and not e.disabled_by
        )
        if self.error or not (self.rules or self.candidates):
            return
        ids = [e.entity_id for k in self.candidates if (e := self._entity(k))]
        self._watched_ids = {
            e.entity_id: e.id for k in self.rules if (e := self._entity(k))
        }
        ids.extend(e.entity_id for k in self.equipment if (e := self._entity(k)))
        if ids:
            self.listeners.append(
                async_track_state_change_event(self.hass, ids, self.changed)
            )
        self.listeners.append(
            async_track_time_interval(self.hass, self.changed, timedelta(seconds=30))
        )
        self.changed()

    @callback
    def changed(self, event=None):
        if (
            self.closed
            or self.error
            or (not self.rules and not self.panel.hub.listeners)
        ):
            return
        # Even a brief loss of data interrupts the continuous hold period.
        if hasattr(event, "data"):
            key = self._watched_ids.get(event.data["entity_id"])
            if key is not None and (rule := self.rules.get(key)):
                value = reading(
                    self.hass, self._entity(key), dt_util.utcnow(), rule["metric"]
                )
                if value is None or not crossed(rule, value):
                    self.pending.pop(key, None)
            elif not self.panel.hub.listeners:
                return
        self.dirty = True
        if not self.task or self.task.done():
            self.task = self.hass.async_create_task(self._run())

    async def _run(self):
        while self.dirty and not self.closed and not self.error:
            self.dirty = False
            try:
                for key in tuple(self.rules):
                    async with self.lock:
                        if key in self.rules and not self.closed:
                            await self._check(self.rules[key])
            except AutomationError:
                return
            if not self.closed and self.panel.hub.listeners:
                # A timer tick with no visible change must not rebuild the
                # complete AlarmMesh dashboard on all subscribed clients.
                view = self.snapshot()
                if self.last_view != view:
                    self.last_view = view
                    self.panel.hub.publish()

    async def _check(self, rule):
        now = dt_util.utcnow()
        key = rule["source"]
        entity = self._entity(key)
        value = reading(self.hass, entity, now, rule["metric"])
        if value is None:
            self.pending.pop(key, None)
            return
        recovery = key in self.active
        if recovery:
            if not recovered(rule, value):
                return
        elif not in_window(rule, dt_util.as_local(now)) or not crossed(rule, value):
            self.pending.pop(key, None)
            return
        elif now - self.pending.setdefault(key, now) < timedelta(
            minutes=rule["minutes"]
        ):
            return
        self.pending.pop(key, None)
        # Reserve the transition before calling any service. On restart an
        # uncertain start must never be replayed or cause a recovery action.
        active = dict(self.active)
        started = active.pop(key, False)
        if not recovery:
            active[key] = False
        await self._store(self.rules, active, self.revision)
        self.active = active
        source = entity.entity_id
        self.panel.activity.record(
            "climate",
            rule["metric"],
            "recovered"
            if recovery
            else (
                "climate_low"
                if rule["direction"] == "below"
                else "co2_high"
                if rule["metric"] == "co2"
                else "climate_high"
            ),
            source=source,
        )
        if not rule["enabled"] or self.closed:
            return
        if device := rule.get("device"):
            if not recovery or device["after"] == "restore":
                latest = self._entity(key)
                check = dt_util.utcnow()
                actual = reading(self.hass, latest, check, rule["metric"])
                allowed = (
                    actual is not None
                    and latest.entity_id == source
                    and not self._alarm_active()
                    and (
                        recovered(rule, actual)
                        if recovery
                        else crossed(rule, actual)
                        and in_window(rule, dt_util.as_local(check))
                        and key in self.active
                    )
                )
                await self.devices.dispatch(rule, source, recovery, allowed)
        target = rule["start"]
        if recovery:
            target = rule["recovery"] if started else None
        if target:
            sent = await self._dispatch(rule, target, False, recovery, source)
            if sent and not recovery:
                active = {**active, key: True}
                await self._store(self.rules, active, self.revision)
                self.active = active
        if not recovery:
            for phone in rule["phones"]:
                await self._dispatch(rule, phone, True, False, source)

    def can_continue(self, rule, source):
        """Recheck the reading and schedule between the two AC requests."""
        key = rule["source"]
        sensor = self._entity(key)
        now = dt_util.utcnow()
        value = reading(self.hass, sensor, now, rule["metric"])
        return (
            not self.closed
            and not self.error
            and key in self.active
            and rule == self.rules.get(key)
            and rule["enabled"]
            and value is not None
            and sensor.entity_id == source
            and crossed(rule, value)
            and in_window(rule, dt_util.as_local(now))
        )

    def _alarm_active(self):
        # Never start a climate script during a combustion alarm. This
        # does not attempt to control scripts that are already running.
        return bool(
            self.panel.linking.active
            or any(
                s.name == "SMOKE_REPORTED"
                for s in self.panel.runtime.source_statuses.values()
            )
            or any(
                "on" in detector.status.values()
                or any(row["status"] == "active" for row in detector.rows)
                for kind, detector in self.panel.hazards.items()
                if kind in {"heat", "gas", "co"}
            )
        )

    async def _dispatch(self, rule, target, phone, recovery, source):
        service = target["id"]
        result = "blocked"
        now = dt_util.utcnow()
        entity = self._entity(rule["source"])
        value = reading(self.hass, entity, now, rule["metric"])
        if (
            not self.closed
            and value is not None
            and entity.entity_id == source
            and (
                recovered(rule, value)
                if recovery
                else crossed(rule, value) and in_window(rule, dt_util.as_local(now))
            )
            and (phone or not self._alarm_active())
            and self._valid_target(target, phone)
        ):
            try:
                async with asyncio.timeout(10):
                    if phone:
                        await send_notification(
                            self.hass,
                            service,
                            self.message(service, entity, value, rule),
                        )
                    else:
                        await self.hass.services.async_call(
                            "script", "turn_on", {"entity_id": service}, blocking=True
                        )
                result = "accepted"
            except TimeoutError:
                result = "outcome_unknown"
            except Exception:
                result = "failed"
        self.panel.activity.record(
            "climate",
            rule["metric"] + ("_phone" if phone else "_script"),
            result,
            source=source,
            target=service,
        )
        return result == "accepted"

    def message(self, target, entity, value, rule):
        nl = self.hass.config.language.startswith("nl")
        options = self.panel.entry.options
        profile = inherited_profile(
            options,
            rule["metric"],
            self.panel.effects.phone_profile(target),
            receiver_metadata(self.hass, target),
        )
        _, unit, _, _, label = METRICS[rule["metric"]]
        if nl:
            label = {"Temperature": "Temperatuur", "Humidity": "Luchtvochtigheid"}.get(
                label, label
            )
        below = rule["direction"] == "below"
        direction = (
            ("onder je grens" if below else "boven je grens")
            if nl
            else ("below your threshold" if below else "above your threshold")
        )
        text = f"{label} {direction}"
        if not options.get("private_alerts"):
            text += (
                f" · {self.hass.states.get(entity.entity_id).name} · {value:g} {unit}"
            )
        return build_plan(
            self.hass,
            target,
            profile,
            {
                "title": "AlarmMesh · " + ("Binnenklimaat" if nl else "Indoor climate"),
                "message": text,
            },
            apply_sound=False,
        )

    def snapshot(self):
        now = dt_util.utcnow()
        sensors = []
        batteries = battery_levels(
            self.hass,
            now,
            {
                entity.device_id
                for key in self.candidates
                if (entity := self._entity(key))
            },
        )
        for key in self.candidates:
            entity = self._entity(key)
            if not entity:
                continue
            state = self.hass.states.get(entity.entity_id)
            metric = metric_for(entity, state) or metric_for(entity)
            if not metric:
                continue
            value = reading(self.hass, entity, now, metric)
            if value is not None:
                status = "current"
            elif not state or state.state == "unavailable":
                status = "unavailable"
            elif state.state == "unknown" or state.attributes.get("restored"):
                status = "unknown"
            elif now - state.last_reported >= MAX_AGE:
                status = "stale"
            else:
                status = "invalid"
            sensors.append(
                {
                    "source": entity.id,
                    "home_visible": entity.id not in self.hidden_on_home,
                    "status": status,
                    "entity": entity.entity_id,
                    **sensor_details(self.hass, entity, state, metric, batteries),
                    "value": value,
                }
            )
        return {
            "revision": self.revision,
            "error": self.error,
            "visibility_error": self.visibility_error,
            "sensors": sensors,
            "equipment": [
                item
                for key in self.equipment
                if (item := describe(self.hass, self._entity(key)))
            ],
            "rules": [
                {
                    "rule": deepcopy(r),
                    "active": k in self.active,
                    "started": self.active.get(k, False),
                    "device_owned": self.devices.owns(k),
                    "feedback": self.devices.last.get(k),
                    "missing": self._missing(r),
                    "scripts_paused": self._alarm_active(),
                    "pending": k in self.pending,
                    "elapsed": max(
                        0, int((now - self.pending[k]).total_seconds() // 60)
                    )
                    if k in self.pending
                    else 0,
                    "unit": METRICS[r["metric"]][1],
                    "inside": in_window(r, dt_util.as_local(now)),
                }
                for k, r in self.rules.items()
            ],
        }

    async def pause(self):
        self.closed = True
        self.devices.close()
        self.watch()
        if self.task and not self.task.done():
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
        async with self.visibility_lock:
            pass
        async with self.lock:
            self.pending.clear()
