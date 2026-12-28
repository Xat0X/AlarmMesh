"""Track independent incidents and phone alerts for each non-smoke alarm input."""

import asyncio
import logging
from copy import deepcopy
from uuid import uuid4

from homeassistant.core import CoreState, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .automation import AutomationError, send_notification
from .const import (
    CONF_CO_PHONES,
    CONF_CO_SOURCES,
    CONF_WATER_PHONES,
    CONF_WATER_SOURCES,
)
from .hazards import (
    PHONES,
    SOURCES,
    alert_destination,
    groups_for_source,
    is_profile_source,
    observed_state,
    paired_input,
    paired_members,
    paired_name,
    routed_phones,
    routed_valves,
    valve_target,
)
from .notification_profiles import ProfileError, build_plan, routed_profile
from .runtime import is_local_co_alarm, is_water_leak_source

_LOGGER = logging.getLogger(__name__)


class DetectorIncidents:
    """Each local alarm has a durable ID and independently addressed phone alerts."""

    def __init__(self, hass, entry, effects, publish):
        self.hass, self.entry, self.effects, self.publish = (
            hass,
            entry,
            effects,
            publish,
        )
        self.store = Store(
            hass, 1, f"alarmmesh.{self.kind}.{entry.entry_id}", atomic_writes=True
        )
        self.keys = tuple(entry.options.get(self.source_option, ()))
        self.rows = []
        self.status = {}
        self.watched = {}
        self.inputs = {}
        self.readings = {}
        self.pending_clears = {}
        # Only incidents persisted by this runtime may initiate linked sound.
        self.sound_ready = set()
        self.sound_changed = lambda: None
        self.is_feedback = lambda source, state: False
        self.unsubscribe = None
        self.tasks = set()
        self.lock = asyncio.Lock()
        self.running = False
        self.storage_error = False
        self.load_error = False

    async def start(self):
        try:
            saved = await self.store.async_load()
            if saved is not None:
                required = {
                    "id",
                    "source",
                    "started",
                    "ended",
                    "status",
                    "name",
                    "area",
                    "phones",
                }
                if not isinstance(saved, list) or any(
                    not isinstance(row, dict)
                    or not required <= row.keys()
                    or not isinstance(row["id"], str)
                    or not isinstance(row["source"], str)
                    or not isinstance(row["phones"], dict)
                    or row["status"] not in ("active", "cleared", "unmonitored")
                    for row in saved
                ):
                    raise ValueError(f"Invalid saved {self.kind} incident")
                self.rows = saved
        except ValueError, OSError, HomeAssistantError:
            _LOGGER.exception("Could not load %s history", self.kind)
            self.storage_error = self.load_error = True
        self.running = True
        now = dt_util.utcnow().isoformat()
        changed = False
        active_sources = set()
        registry = er.async_get(self.hass)
        for row in reversed(self.rows):
            key = row["source"]
            if not key.startswith("pair:") and (
                match := paired_input(self.hass, registry.async_get(key), self.kind)
            ):
                key = row["source"] = match[0]
                changed = True
            # A restart loses the feedback subscription. Keep the uncertainty
            # visible even if the request was interrupted before acknowledgement.
            for action in row.get("valves", ()):
                events = action["events"]
                if not events or events[-1]["result"] == "valve_sent":
                    events.append({"result": "valve_unconfirmed", "observed_at": now})
                    changed = True
            if row["status"] != "active":
                continue
            if key not in self.keys or key in active_sources:
                row.update(status="unmonitored", ended=now)
                changed = True
            active_sources.add(key)
        if changed:
            self._schedule(self._save())
        self.refresh()

    @callback
    def refresh(self):
        """Resolve selected registry IDs again after renames or replacements."""
        if not self.running:
            return
        registry = er.async_get(self.hass)
        watched = {}
        for key in self.keys:
            if key.startswith("pair:"):
                members = paired_members(self.hass, key, self.kind)
                self.inputs[key] = tuple(
                    members[prop].entity_id for prop in sorted(members)
                )
            else:
                entity = registry.async_get(key)
                self.inputs[key] = (
                    (entity.entity_id,) if self.matches(self.hass, entity) else ()
                )
            watched.update(dict.fromkeys(self.inputs[key], key))
        if watched != self.watched:
            if self.unsubscribe:
                self.unsubscribe()
            self.watched = watched
            self.unsubscribe = (
                async_track_state_change_event(self.hass, tuple(watched), self._changed)
                if watched
                else None
            )
        # Sample the entire pair before evaluating it, including on startup.
        self.readings = {
            source: self._reading(source, self.hass.states.get(source))
            for source in watched
        }
        for key in self.keys:
            self._observe(key)

    def _reading(self, source, state):
        if self.is_feedback(source, state):
            return "unknown"
        return observed_state(self.kind, state)

    def representative(self, key):
        if key.startswith("pair:"):
            members = self.inputs.get(key, ())
            return er.async_get(self.hass).async_get(members[0]) if members else None
        return er.async_get(self.hass).async_get(key)

    def _label(self, key, entity):
        name, area = (
            self.effects.source_label(entity.entity_id) if entity else (None, None)
        )
        if key.startswith("pair:"):
            name = paired_name(self.hass, key) or name
        return name, area

    @callback
    def _changed(self, event):
        source = event.data["entity_id"]
        key = self.watched.get(source)
        entity = er.async_get(self.hass).async_get(source)
        if not self.running or not key or not self.matches(self.hass, entity):
            return
        pair = paired_input(self.hass, entity, self.kind)
        if key == (pair[0] if pair else entity.id):
            self.readings[source] = self._reading(source, event.data["new_state"])
            self._observe(key)

    @callback
    def _confirm_pair_clear(self, key):
        self.pending_clears.pop(key, None)
        if not self.running:
            return
        members = paired_members(self.hass, key, self.kind)
        if len(members) == 2 and all(
            observed_state(self.kind, self.hass.states.get(entity.entity_id)) == "off"
            for entity in members.values()
        ):
            self._observe(key, confirm_clear=True)

    def _observe(self, key, *, confirm_clear=False):
        values = [self.readings[source] for source in self.inputs[key]]
        if "on" in values:
            value = "on"
        elif (
            len(values) < (2 if key.startswith("pair:") else 1)
            or "unavailable" in values
        ):
            value = "unavailable"
        else:
            value = "unknown" if "unknown" in values else "off"
        if self.status.get(key) == value:
            return
        active = next(
            (r for r in self.rows if r["source"] == key and r["status"] == "active"),
            None,
        )
        if active and value == "off" and key.startswith("pair:") and not confirm_clear:
            # MQTT can deliver both fields in one report. Allow HA to update both
            # entities before closing an incident while the active bit changes.
            if key not in self.pending_clears:
                self.pending_clears[key] = self.hass.loop.call_soon(
                    self._confirm_pair_clear, key
                )
            return
        self.status[key] = value
        now = dt_util.utcnow().isoformat()
        if value == "on" and active is None:
            name, area = self._label(key, self.representative(key))
            row = {
                "id": f"{self.kind}-{uuid4().hex}",
                "source": key,
                "name": name,
                "area": area,
                "started": now,
                "ended": None,
                "status": "active",
                "phones": {
                    target: "unconfirmed"
                    for target in routed_phones(self.entry.options, self.kind, key)
                },
            }
            if self.kind == "heat":
                sirens = {
                    b["target"]: b
                    for group in groups_for_source(self.entry.options, "heat", key)
                    for b in group.get("sirens", ())
                }
                if sirens:
                    row["sirens"] = list(sirens.values())
            if self.kind == "water":
                bindings = routed_valves(self.entry.options, key)
                if bindings:
                    # Claim the valve before yielding to storage. Concurrent wet
                    # sources share the same attempt until the last one clears.
                    active_actions = {
                        a["binding"]["identity"]: a
                        for r in self.rows
                        if r["status"] == "active"
                        for a in r.get("valves", ())
                    }
                    row["valves"] = [
                        active_actions.get(binding["identity"])
                        or {"binding": binding, "incident": row["id"], "events": []}
                        for binding in bindings.values()
                    ]
            self.rows.insert(0, row)
            self._schedule(self._announce(row))
        elif value == "off" and active:
            active.update(status="cleared", ended=now)
            self.sound_ready.discard(active["id"])
            self._schedule(self._save())
        self.sound_changed()
        self.publish()

    def _schedule(self, coro):
        task = self.hass.async_create_task(coro, f"AlarmMesh {self.kind} incident")
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)

    async def _save(self):
        """Serialize the current snapshot before any dispatch."""
        if self.load_error:
            return False
        async with self.lock:
            history = [r for r in self.rows if r["status"] != "active"]
            keep = {r["id"] for r in history[:40]}
            self.rows = [
                r for r in self.rows if r["status"] == "active" or r["id"] in keep
            ]
            try:
                snapshot = deepcopy(self.rows)
                await self.store.async_save(snapshot)
                # HA logs some disk errors without raising from async_save.
                if await self.store.async_load() != snapshot:
                    raise OSError(f"{self.kind} incident readback mismatch")
            except OSError, HomeAssistantError:
                _LOGGER.exception("Could not save %s incidents", self.kind)
                self.storage_error = True
                self.publish()
                return False
            self.storage_error = False
            return True

    async def _announce(self, row):
        if not await self._save():
            return
        if self.kind == "heat" and self.running and row["status"] == "active":
            self.sound_ready.add(row["id"])
            self.sound_changed()
        # Dispatch independently after persisting the incident. Restoring an
        # active row never calls _announce again, even after an uncertain result.
        if self.kind == "water":
            for action in row.get("valves", ()):
                if action.get("incident") == row["id"]:
                    self._schedule(self._close_valve(action))
        if not row["phones"]:
            return

        async def notify_and_stamp(target):
            await self._notify(row, target)
            row.setdefault("phone_times", {})[target] = dt_util.utcnow().isoformat()

        await asyncio.gather(*(notify_and_stamp(target) for target in row["phones"]))
        await self._save()
        self.publish()

    async def _notify(self, row, target):
        entity = self.representative(row["source"])
        if (
            not self.running
            or self.hass.state is CoreState.stopping
            or row["source"] not in self.entry.options.get(self.source_option, ())
            or target not in routed_phones(self.entry.options, self.kind, row["source"])
            or not self.matches(self.hass, entity)
        ):
            row["phones"][target] = "skipped"
            return
        state = (
            "cleared"
            if row["status"] == "cleared"
            else "active"
            if self.status.get(row["source"]) == "on"
            else "unknown"
        )
        words = (
            self.effects.alert_text(self.kind, row["source"])
            if state == "active" and self.effects.alert_text
            else None
        )
        message = self.alert_message(row["id"], row["name"], row["area"], state, words)
        try:
            profile, use_sound = routed_profile(
                self.hass,
                self.entry.options,
                self.kind,
                row["source"],
                target,
                self.effects.phone_profile(target),
            )
            payload = build_plan(
                self.hass,
                target,
                profile,
                message,
                apply_sound=use_sound
                and row["status"] == "active"
                and self.status.get(row["source"]) == "on",
            )
            async with asyncio.timeout(10):
                await send_notification(self.hass, target, payload)
        except TimeoutError:
            return
        except AutomationError, ProfileError, HomeAssistantError:
            row["phones"][target] = "failed"
        except Exception:
            # A Companion service can raise its own transport exception.
            _LOGGER.exception("%s phone request failed", self.kind)
            row["phones"][target] = "failed"
        else:
            row["phones"][target] = "accepted"

    def alert_message(self, incident, name, area, state, words=None):
        """Title names the alarm and place; own words lead only an active alarm."""
        nl = self.hass.config.language.startswith("nl")
        url = alert_destination(self.entry.options, incident)
        label = self.title_nl if nl else self.title_en
        detail = name
        if state == "cleared":
            detail += " · " + ("Inmiddels vrijgegeven" if nl else "Since cleared")
        elif state != "active":
            detail += " · " + (
                "Actuele toestand onbekend" if nl else "Current state unknown"
            )
        elif words:
            detail = f"{words}\n{detail}"
        message = {
            "title": f"{label} · {area or name}",
            "message": detail,
            "data": {"url": url, "clickAction": url},
        }
        if self.entry.options.get("private_alerts"):
            message["title"] = label
            message["message"] = (
                "Open het incident in AlarmMesh."
                if nl
                else "Open the incident in AlarmMesh."
            )
        return message

    def snapshot(self):
        sources = []
        for key in self.keys:
            entity = self.representative(key)
            name, area = self._label(key, entity)
            device = (
                dr.async_get(self.hass).async_get(entity.device_id)
                if entity and entity.device_id
                else None
            )
            sources.append(
                {
                    "key": key,
                    "phones": routed_phones(self.entry.options, self.kind, key),
                    "groups": [
                        g["id"]
                        for g in groups_for_source(self.entry.options, self.kind, key)
                    ],
                    "name": name,
                    "area": area,
                    "area_id": (entity.area_id if entity else None)
                    or (device.area_id if device else None),
                    "device_id": entity.device_id if entity else None,
                    "provider": entity.platform if entity else None,
                    "state": self.status.get(key, "unavailable"),
                }
            )
        return {
            "sources": sources,
            "configured_phones": list(self.entry.options.get(self.phone_option, ())),
            "incidents": deepcopy(self.rows),
            "storage_error": self.storage_error,
        }

    async def pause(self):
        self.running = False
        for handle in self.pending_clears.values():
            handle.cancel()
        self.pending_clears.clear()
        if self.unsubscribe:
            self.unsubscribe()
            self.unsubscribe = None
        if self.tasks:
            await asyncio.gather(*tuple(self.tasks))


class CarbonMonoxideIncidents(DetectorIncidents):
    kind = "co"
    source_option = CONF_CO_SOURCES
    phone_option = CONF_CO_PHONES
    matches = staticmethod(is_local_co_alarm)
    title_nl = "Koolmonoxide (CO) gemeld"
    title_en = "Carbon monoxide (CO) reported"


class WaterLeakIncidents(DetectorIncidents):
    kind = "water"
    source_option = CONF_WATER_SOURCES
    phone_option = CONF_WATER_PHONES
    matches = staticmethod(is_water_leak_source)
    title_nl = "Waterlekkage gemeld"
    title_en = "Water leak reported"

    def __init__(self, *args):
        super().__init__(*args)
        self.feedback = set()

    async def pause(self):
        await super().pause()
        if self.feedback:
            for finish in tuple(self.feedback):
                finish(save=False)
            await self._save()

    async def _close_valve(self, action):
        binding = action["binding"]
        target = binding["target"]

        def wet_source(row):
            key = row["source"]
            return (
                row["status"] == "active"
                and any(item is action for item in row.get("valves", ()))
                and self.status.get(key) == "on"
                and key in self.entry.options.get(self.source_option, ())
                and routed_valves(self.entry.options, key).get(target) == binding
            )

        def record(result):
            action["events"].append(
                {"result": result, "observed_at": dt_util.utcnow().isoformat()}
            )
            self.publish()

        try:
            if (
                not self.running
                or self.hass.state is CoreState.stopping
                or not any(wet_source(row) for row in self.rows)
                or valve_target(self.hass, target) != binding
            ):
                record("valve_failed")
            elif "position" in binding and self.hass.states.is_state(target, "off"):
                record(
                    "valve_already_closed"
                    if float(self.hass.states.get(binding["position"]).state) == 0
                    else "valve_unconfirmed"
                )
            elif self.hass.states.is_state(target, "closed"):
                record(
                    "valve_unconfirmed"
                    if self.hass.states.get(target).attributes.get("assumed_state")
                    else "valve_already_closed"
                )
            else:
                position = binding.get("position")
                issued = dt_util.utcnow()
                domain, service = (
                    ("switch", "turn_off") if position else ("valve", "close_valve")
                )
                async with asyncio.timeout(10):
                    await self.hass.services.async_call(
                        domain, service, {"entity_id": target}, blocking=True
                    )
                record("valve_sent")
                self._watch_closed(target, binding, record, issued)
        except TimeoutError:
            record("valve_timeout")
        except Exception:
            _LOGGER.exception("Water valve request failed")
            record("valve_failed")
        await self._save()

    def _watch_closed(self, target, binding, record, issued):
        """Separate dispatch from a closed report. No inference from elapsed time."""

        def finish(result="valve_unconfirmed", *, save=True):
            if finish not in self.feedback:
                return
            unsubscribe()
            timer.cancel()
            self.feedback.discard(finish)
            record(result)
            if save:
                self._schedule(self._save())

        @callback
        def check(_event=None):
            if valve_target(self.hass, target) != binding:
                result = "valve_lost"
            elif pos := binding.get("position"):
                reading = self.hass.states.get(pos)
                if (
                    not self.hass.states.is_state(target, "off")
                    or float(reading.state) != 0
                    or reading.last_reported <= issued
                ):
                    return
                result = "valve_confirmed"
            elif self.hass.states.is_state(
                target, "closed"
            ) and not self.hass.states.get(target).attributes.get("assumed_state"):
                result = "valve_confirmed"
            else:
                return
            finish(result, save=_event is not None)

        unsubscribe = async_track_state_change_event(
            self.hass,
            [target, binding["position"]] if "position" in binding else [target],
            check,
        )
        timer = self.hass.loop.call_later(60, finish)
        self.feedback.add(finish)
        check()


class ProfileIncidents(DetectorIncidents):
    """Independent histories and phone destinations for explicit alarm inputs."""

    def __init__(self, hass, entry, effects, publish, kind):
        self.kind = kind
        self.source_option = SOURCES[kind]
        self.phone_option = PHONES[kind]
        self.title_nl, self.title_en = {
            "heat": ("Hittealarm gemeld", "Heat alarm reported"),
            "gas": ("Brandbaar gas gemeld", "Combustible gas reported"),
            "level": ("Hoog waterpeil gemeld", "High water level reported"),
            "manual": ("Handalarm geactiveerd", "Manual alarm activated"),
        }[kind]
        super().__init__(hass, entry, effects, publish)

    def matches(self, hass, entity):
        return is_profile_source(hass, entity, self.kind)
