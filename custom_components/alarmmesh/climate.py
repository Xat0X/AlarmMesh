"""Opt-in indoor climate monitoring. Independent of life-safety incidents."""

import asyncio
import math
from copy import deepcopy
from datetime import timedelta

import voluptuous as vol

from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .automation import AutomationError, recipients, script_target, send_notification
from .const import DOMAIN
from .notification_profiles import build_plan, inherited_profile, receiver_metadata

# A new metric needs its own units, validation and meaning of recovery.
METRICS = {"co2": ("carbon_dioxide", "ppm")}
MAX_AGE = timedelta(minutes=30)
CLOCK = vol.All(str, vol.Match(r"^(?:[01]\d|2[0-3]):[0-5]\d\Z"))
IDENTITY = vol.All(str, vol.Length(min=1, max=255))
TARGET = vol.Schema({"id": IDENTITY, "identity": IDENTITY}, required=True)


def integer(value):
    if type(value) is not int:
        raise vol.Invalid("integer required")
    return value


def validate(rule):
    if (
        rule["low"] >= rule["high"]
        or (rule["recovery"] and not rule["start"])
        or (rule["start"] and rule["start"] == rule["recovery"])
        or len({p["id"] for p in rule["phones"]}) != len(rule["phones"])
        or (rule["enabled"] and not (rule["phones"] or rule["start"]))
    ):
        raise vol.Invalid("invalid indoor climate rule")
    return rule


RULE = vol.All(
    vol.Schema(
        {
            "metric": vol.In(METRICS),
            "source": IDENTITY,
            "high": vol.All(integer, vol.Range(min=2, max=1000000)),
            "low": vol.All(integer, vol.Range(min=1, max=999999)),
            "minutes": vol.All(integer, vol.Range(min=1, max=1440)),
            "from": CLOCK,
            "until": CLOCK,
            "enabled": bool,
            "phones": vol.All([TARGET], vol.Length(max=20)),
            "start": vol.Any(None, TARGET),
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


def eligible(entity, metric="co2"):
    return bool(
        entity
        and entity.domain == "sensor"
        and entity.platform != DOMAIN
        and not entity.disabled_by
        and entity.entity_category is None
        and entity.original_device_class == METRICS[metric][0]
        and entity.device_class in (None, METRICS[metric][0])
        and entity.unit_of_measurement in (None, METRICS[metric][1])
    )


def reading(hass, entity, now, metric="co2"):
    if not eligible(entity, metric):
        return None
    state = hass.states.get(entity.entity_id)
    if not state or state.attributes.get("restored"):
        return None
    attrs = state.attributes
    if (attrs.get("device_class"), attrs.get("unit_of_measurement")) != METRICS[
        metric
    ] or not timedelta(0) <= now - state.last_reported < MAX_AGE:
        return None
    try:
        value = float(state.state)
    except ValueError, TypeError:
        return None
    return value if math.isfinite(value) and 0 < value <= 1000000 else None


class IndoorClimate:
    """One independent rule per registry ID. Durable edges, no automatic retries."""

    def __init__(self, panel):
        self.panel = panel
        self.hass = panel.hass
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
        self.last_view = None

    async def load(self):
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
        return [t["id"] for t in rule["phones"] if not self._valid_target(t, True)] + [
            t["id"]
            for t in (rule["start"], rule["recovery"])
            if t and not self._valid_target(t)
        ]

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
                if not disabling:
                    entity = self._entity(key)
                    if (
                        not eligible(entity)
                        or self._missing(rule)
                        or (
                            rule["enabled"]
                            and reading(self.hass, entity, dt_util.utcnow()) is None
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
            e.id for e in er.async_get(self.hass).entities.values() if eligible(e)
        )
        if self.error or not (self.rules or self.candidates):
            return
        ids = [e.entity_id for k in self.candidates if (e := self._entity(k))]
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
            for key, rule in self.rules.items():
                entity = self._entity(key)
                if entity and entity.entity_id == event.data["entity_id"]:
                    value = reading(self.hass, entity, dt_util.utcnow())
                    if value is None or value <= rule["high"]:
                        self.pending.pop(key, None)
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
        value = reading(self.hass, entity, now)
        if value is None:
            self.pending.pop(key, None)
            return
        recovery = key in self.active
        if recovery:
            if value > rule["low"]:
                return
        elif not in_window(rule, dt_util.as_local(now)) or value <= rule["high"]:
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
            "climate", "co2", "recovered" if recovery else "co2_high", source=source
        )
        if not rule["enabled"] or self.closed:
            return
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
        value = reading(self.hass, entity, now)
        if (
            not self.closed
            and value is not None
            and entity.entity_id == source
            and (
                value <= rule["low"]
                if recovery
                else value > rule["high"] and in_window(rule, dt_util.as_local(now))
            )
            and (phone or not self._alarm_active())
            and self._valid_target(target, phone)
        ):
            try:
                async with asyncio.timeout(10):
                    if phone:
                        await send_notification(
                            self.hass, service, self.message(service, entity, value)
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
            "co2_phone" if phone else "co2_script",
            result,
            source=source,
            target=service,
        )
        return result == "accepted"

    def message(self, target, entity, value):
        nl = self.hass.config.language.startswith("nl")
        options = self.panel.entry.options
        profile = inherited_profile(
            options,
            "co2",
            self.panel.effects.phone_profile(target),
            receiver_metadata(self.hass, target),
        )
        text = "CO₂ boven je grens" if nl else "CO₂ above your threshold"
        if not options.get("private_alerts"):
            text += f" · {self.hass.states.get(entity.entity_id).name} · {value:g} ppm"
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
        for key in self.candidates:
            entity = self._entity(key)
            if eligible(entity):
                state = self.hass.states.get(entity.entity_id)
                sensors.append(
                    {
                        "source": entity.id,
                        "entity": entity.entity_id,
                        "name": state.name if state else entity.entity_id,
                        "value": reading(self.hass, entity, now),
                    }
                )
        return {
            "revision": self.revision,
            "error": self.error,
            "sensors": sensors,
            "rules": [
                {
                    "rule": deepcopy(r),
                    "active": k in self.active,
                    "started": self.active.get(k, False),
                    "missing": self._missing(r),
                    "scripts_paused": self._alarm_active(),
                    "pending": k in self.pending,
                    "inside": in_window(r, dt_util.as_local(now)),
                }
                for k, r in self.rules.items()
            ],
        }

    async def pause(self):
        self.closed = True
        self.watch()
        if self.task and not self.task.done():
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
        async with self.lock:
            self.pending.clear()
