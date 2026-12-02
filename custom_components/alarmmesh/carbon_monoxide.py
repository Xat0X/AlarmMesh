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
    mqtt_profile,
    observed_state,
    routed_phones,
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
        removed = False
        for row in self.rows:
            if row["source"] not in self.keys and row["status"] == "active":
                row.update(status="unmonitored", ended=now)
                removed = True
        if removed:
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
            entity = registry.async_get(key)
            if self.matches(self.hass, entity):
                watched[entity.entity_id] = key
            else:
                self.status[key] = "unavailable"
        if watched != self.watched:
            if self.unsubscribe:
                self.unsubscribe()
            self.watched = watched
            self.unsubscribe = (
                async_track_state_change_event(self.hass, tuple(watched), self._changed)
                if watched
                else None
            )
        for source, key in watched.items():
            self._observe(key, source, self.hass.states.get(source))

    @callback
    def _changed(self, event):
        source = event.data["entity_id"]
        key = self.watched.get(source)
        entity = er.async_get(self.hass).async_get(source)
        if (
            self.running
            and key
            and self.matches(self.hass, entity)
            and entity.id == key
        ):
            self._observe(key, source, event.data["new_state"])

    def _observe(self, key, source, state):
        value = observed_state(self.kind, state)
        if self.status.get(key) == value:
            return
        self.status[key] = value
        active = next(
            (r for r in self.rows if r["source"] == key and r["status"] == "active"),
            None,
        )
        now = dt_util.utcnow().isoformat()
        if value == "on" and active is None:
            name, area = self.effects.source_label(source)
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
            self.rows.insert(0, row)
            self._schedule(self._announce(row))
        elif value == "off" and active:
            active.update(status="cleared", ended=now)
            self._schedule(self._save())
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
        if not row["phones"]:
            return
        await asyncio.gather(*(self._notify(row, target) for target in row["phones"]))
        await self._save()
        self.publish()

    async def _notify(self, row, target):
        entity = er.async_get(self.hass).async_get(row["source"])
        if (
            not self.running
            or self.hass.state is CoreState.stopping
            or row["source"] not in self.entry.options.get(self.source_option, ())
            or target not in routed_phones(self.entry.options, self.kind, row["source"])
            or not self.matches(self.hass, entity)
        ):
            row["phones"][target] = "skipped"
            return
        nl = self.hass.config.language.startswith("nl")
        url = alert_destination(self.entry.options, row["id"])
        name, area = row["name"], row["area"]
        label = self.title_nl if nl else self.title_en
        detail = name
        if row["status"] == "cleared":
            detail += " · " + ("Inmiddels vrijgegeven" if nl else "Since cleared")
        elif self.status.get(row["source"]) != "on":
            detail += " · " + (
                "Actuele toestand onbekend" if nl else "Current state unknown"
            )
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

    def snapshot(self):
        registry = er.async_get(self.hass)
        sources = []
        for key in self.keys:
            entity = registry.async_get(key)
            name, area = (
                self.effects.source_label(entity.entity_id) if entity else (None, None)
            )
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
        return mqtt_profile(hass, entity, self.kind) is not None
