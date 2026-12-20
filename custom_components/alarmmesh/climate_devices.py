"""Direct indoor climate commands with conservative, session-only ownership."""

import asyncio
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

from homeassistant.components.climate import ClimateEntityFeature
from homeassistant.components.fan import FanEntityFeature
from homeassistant.core import Context, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_call_later, async_track_state_change_event
from homeassistant.util import dt as dt_util

from .const import DOMAIN

DOMAINS = {"fan", "humidifier", "climate"}
FEEDBACK = timedelta(seconds=20)
CONTROLS = (
    "percentage",
    "oscillating",
    "direction",
    "preset_mode",
    "fan_mode",
    "swing_mode",
    "swing_horizontal_mode",
    "temperature",
    "target_temp_high",
    "target_temp_low",
    "humidity",
    "mode",
    "target_humidity",
)


def controls(state):
    """Ignore telemetry such as current temperature, track operator settings."""
    return (state.state, *(state.attributes.get(k) for k in CONTROLS))


def describe(hass, entity):
    """Only registered, available equipment. Never infer a load from a switch."""
    if (
        not entity
        or entity.domain not in DOMAINS
        or entity.platform == DOMAIN
        or entity.disabled_by
        or entity.entity_category is not None
    ):
        return None
    state = hass.states.get(entity.entity_id)
    if not state or state.attributes.get("restored"):
        return None
    domain = entity.domain
    features = state.attributes.get("supported_features", 0)
    extra = {}
    if domain == "climate":
        modes = state.attributes.get("hvac_modes") or ()
        if (
            not isinstance(modes, (list, tuple))
            or "off" not in modes
            or state.state not in modes
            or state.state
            not in ("off", "cool", "fan_only", "dry", "heat", "auto", "heat_cool")
            or not hass.services.has_service(domain, "set_hvac_mode")
        ):
            return None
        speeds = state.attributes.get("fan_modes")
        if (
            isinstance(features, int)
            and features & ClimateEntityFeature.FAN_MODE
            and hass.services.has_service("climate", "set_fan_mode")
            and isinstance(speeds, (list, tuple))
            and speeds
            and all(isinstance(s, str) and 0 < len(s) <= 128 for s in speeds)
        ):
            extra.update(
                fan_modes=list(dict.fromkeys(speeds)),
                fan_mode=state.attributes.get("fan_mode"),
                fan_only="fan_only" in modes,
            )
        if "cool" not in modes and not extra:
            return None
        action = "cool" if "cool" in modes else "fan_mode"
    else:
        if state.state not in ("on", "off") or not all(
            hass.services.has_service(domain, op) for op in ("turn_on", "turn_off")
        ):
            return None
        if domain == "fan":
            if (
                isinstance(features, int)
                and features & FanEntityFeature.SET_SPEED
                and hass.services.has_service("fan", "set_percentage")
            ):
                extra["percentage"] = state.attributes.get("percentage")
            required = FanEntityFeature.TURN_ON | FanEntityFeature.TURN_OFF
            if not isinstance(features, int) or features & required != required:
                return None
        if domain == "humidifier" and (
            (entity.original_device_class or state.attributes.get("device_class"))
            != "dehumidifier"
            or state.attributes.get("device_class", "dehumidifier") != "dehumidifier"
        ):
            return None
        action = "on"
    return dict(
        id=entity.entity_id,
        identity=entity.id,
        name=state.name,
        domain=domain,
        device=entity.device_id or entity.id,
        action=action,
        state=state.state,
        **extra,
    )


def resolve(hass, target):
    item = describe(hass, er.async_get(hass).async_get(target["id"]))
    if not item or any(item[k] != target[k] for k in ("identity", "device")):
        return None
    action = target["action"]
    if action == "fan_mode":
        speeds = item.get("fan_modes", [])
        start = target.get("start_speed")
        if target["speed"] not in speeds or (
            start is not None and (not item["fan_only"] or start not in speeds)
        ):
            return None
    elif action == "percentage":
        if "percentage" not in item:
            return None
    elif action != item["action"]:
        return None
    return item


@dataclass
class Request:
    target: dict
    source: str
    metric: str
    previous: str
    expected: str
    recovery: bool
    context: Context
    until: datetime
    speed: str | int | None = None
    previous_speed: str | int | None = None
    starting: bool = False
    accepted: bool = False
    observed: tuple | None = None
    changed: bool = False
    unsubscribe: Callable | None = None
    timer: Callable | None = None

    def close(self):
        if self.timer:
            self.timer()
            self.timer = None
        if self.unsubscribe:
            self.unsubscribe()
            self.unsubscribe = None


class DirectDevices:
    """Only a matching HA state report can authorize a later restore."""

    def __init__(self, owner):
        self.owner = owner
        self.hass = owner.hass
        self.requests = {}
        self.last = {}

    def reset(self, key):
        if req := self.requests.pop(key, None):
            req.close()

    def close(self):
        for key in list(self.requests):
            self.reset(key)

    def report(self, key, req, result):
        phase = "_restore" if req.recovery else "_device"
        self.last[key] = {
            "result": result,
            "recovery": req.recovery,
            "at": dt_util.utcnow().isoformat(),
        }
        self.owner.panel.activity.record(
            "climate",
            req.metric + phase,
            "climate_" + result,
            source=req.source,
            target=req.target["id"],
            correlation=req.context.id,
        )
        self.owner.changed()

    def owns(self, key):
        req = self.requests.get(key)
        if (
            not req
            or req.recovery
            or not req.accepted
            or not req.observed
            or req.changed
        ):
            return False
        state = self.hass.states.get(req.target["id"])
        return bool(resolve(self.hass, req.target) and controls(state) == req.observed)

    def _finish(self, key, req):
        if not req.accepted or self.requests.get(key) is not req:
            return
        if req.changed:
            self.reset(key)
            self.report(key, req, "override" if req.observed else "unconfirmed")
        elif req.observed:
            if req.timer:
                req.timer()
                req.timer = None
            self.report(key, req, "confirmed")
            if req.recovery or req.target["after"] == "leave":
                self.reset(key)
        elif dt_util.utcnow() >= req.until:
            self.reset(key)
            self.report(key, req, "unconfirmed")

    async def dispatch(self, rule, source, recovery, allowed):
        key, target = rule["source"], rule["device"]
        old = self.requests.get(key)
        restore = recovery and self.owns(key)
        self.reset(key)
        item = resolve(self.hass, target)
        expected = old.previous if restore else target["action"]
        req = Request(
            target,
            source,
            rule["metric"],
            item["state"] if item else "",
            expected,
            recovery,
            Context(),
            dt_util.utcnow() + FEEDBACK,
        )
        if not allowed or not item or (recovery and not restore):
            reason = "skipped"
            if self.owner._alarm_active():
                reason = "paused"
            elif not item:
                reason = "missing"
            elif recovery and not restore:
                reason = "unowned"
            self.report(key, req, reason)
            return
        domain = item["domain"]
        data = {"entity_id": target["id"]}
        action = target["action"]
        speed_control = action in ("fan_mode", "percentage")
        was_off = item["state"] == "off"
        if speed_control and not (restore and expected == "off"):
            req.previous_speed = item.get(action)
            req.speed = old.previous_speed if restore else target["speed"]
            req.expected = item["state"]
            if not was_off and req.previous_speed == req.speed:
                self.report(key, req, "already")
                return
            if action == "fan_mode":
                if was_off:
                    if not target.get("start_speed") or restore:
                        self.report(key, req, "skipped")
                        return
                    req.starting = True
                    req.expected = "fan_only"
                    req.speed = target["start_speed"]
                if req.speed not in item["fan_modes"] or (
                    not was_off
                    and target["after"] == "restore"
                    and req.previous_speed not in item["fan_modes"]
                ):
                    self.report(key, req, "skipped")
                    return
                service = "set_fan_mode"
            else:
                if (
                    not was_off
                    and target["after"] == "restore"
                    and (
                        type(req.previous_speed) is not int
                        or not 1 <= req.previous_speed <= 100
                    )
                ):
                    self.report(key, req, "skipped")
                    return
                req.expected = "on"
                service = "turn_on" if was_off else "set_percentage"
            data[action] = req.speed
        elif expected == item["state"]:
            self.report(key, req, "already")
            return
        elif domain == "climate":
            if (
                expected
                not in self.hass.states.get(target["id"]).attributes["hvac_modes"]
            ):
                self.report(key, req, "skipped")
                return
            data["hvac_mode"] = expected
            service = "set_hvac_mode"
        else:
            service = "turn_" + expected

        # A service may return before the AC publishes its state.
        wake_feedback = asyncio.Event() if req.starting else None

        @callback
        def observed(event):
            if self.requests.get(key) is not req:
                return
            state = event.data.get("new_state")
            if not state or not resolve(self.hass, target):
                req.changed = True
            elif req.observed:
                if controls(state) == req.observed:
                    return
                req.changed = True
            elif (
                state.state == req.expected
                and (
                    req.speed is None
                    or req.starting
                    or state.attributes.get(action) == req.speed
                )
                and state.context.id == req.context.id
                and dt_util.utcnow() <= req.until
            ):
                req.observed = controls(state)
            elif (
                state.state != req.previous
                or not event.data["old_state"]
                or controls(state) != controls(event.data["old_state"])
            ):
                req.changed = True
            else:
                return
            if req.starting and wake_feedback:
                wake_feedback.set()
            self._finish(key, req)

        @callback
        def expire(_):
            if self.requests.get(key) is req and not req.observed:
                self.reset(key)
                self.report(key, req, "unconfirmed")

        self.requests[key] = req
        req.unsubscribe = async_track_state_change_event(
            self.hass, [target["id"]], observed
        )
        try:
            async with asyncio.timeout(10):
                if wake_feedback:
                    # Only fan-only mode may wake a stopped AC. Never guess a
                    # heating/cooling mode or send a second blind command.
                    await self.hass.services.async_call(
                        domain,
                        "set_hvac_mode",
                        {"entity_id": target["id"], "hvac_mode": "fan_only"},
                        blocking=True,
                        context=req.context,
                    )
                    # Bound the wait inside the existing command deadline.
                    async with asyncio.timeout(3):
                        await wake_feedback.wait()
                    if self.requests.get(key) is not req or self.owner.closed:
                        return
                    current = resolve(self.hass, target)
                    state = self.hass.states.get(target["id"])
                    if (
                        not current
                        or current["state"] != "fan_only"
                        or state.context.id != req.context.id
                        or req.changed
                        or not req.observed
                        or controls(state) != req.observed
                        or self.owner._alarm_active()
                        or not self.owner.can_continue(rule, source)
                    ):
                        self.reset(key)
                        self.report(key, req, "unconfirmed")
                        return
                    req.starting = False
                    if current["fan_mode"] == req.speed:
                        req.observed = controls(state)
                    else:
                        req.observed = None
                if not req.observed:
                    await self.hass.services.async_call(
                        domain, service, data, blocking=True, context=req.context
                    )
        except asyncio.CancelledError:
            self.reset(key)
            raise
        except Exception as exc:
            self.reset(key)
            self.report(
                key,
                req,
                "unconfirmed"
                if isinstance(exc, TimeoutError) or wake_feedback
                else "failed",
            )
            return
        if self.owner.closed or self.requests.get(key) is not req:
            return
        req.accepted = True
        self.report(key, req, "sent")
        req.timer = async_call_later(
            self.hass, max(0, (req.until - dt_util.utcnow()).total_seconds()), expire
        )
        self._finish(key, req)
