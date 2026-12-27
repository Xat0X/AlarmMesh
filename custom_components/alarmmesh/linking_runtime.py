"""Entry-owned, bounded HA action execution. No MQTT/Zigbee/device access."""

import asyncio
from contextlib import ExitStack, suppress
from copy import deepcopy
from dataclasses import dataclass, field
from datetime import datetime
from uuid import uuid4

from homeassistant.core import Context, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_state_report_event,
)
from homeassistant.util import dt as dt_util

from . import matter
from .capabilities import Capabilities, Control
from .linking import Activation, plan_activations, update_incidents
from .runtime import (
    SOUNDER_CONTEXTS,
    current_source_status,
    sounder_echo,
    source_status_from_state,
)
from .status import SourceStatus

GROUP_STOP_CHECK_SECONDS = 5


@dataclass(frozen=True)
class PendingStart:
    control: Control
    before: State
    context_id: str
    expiry: asyncio.TimerHandle
    record: dict


@dataclass
class UnconfirmedFeedback:
    """A late first transition can qualify only for an explicit group click."""

    control: Control
    context_id: str
    awaiting_idle: bool = False
    before: State | None = None
    manual_stop: bool = False


@dataclass
class GroupStopFeedback:
    control: Control
    record: dict
    revision: int
    context: Context = field(default_factory=Context)
    issued_at: datetime = field(default_factory=dt_util.utcnow)
    done: asyncio.Event = field(default_factory=asyncio.Event)
    active_reported_at: float | None = None
    retry_allowed: bool = True
    result: str = "group_stop_unconfirmed"

    @callback
    def observe(self, event):
        if self.done.is_set() or event.time_fired < self.issued_at:
            return
        state = event.data["new_state"]
        if _reports_linked_tone(state, self.control):
            # On an unchanged-state report HA keeps the old State object. Only
            # the event carries the context of this particular report.
            if self.retry_allowed and self.context.id in {
                event.context.id,
                event.context.parent_id,
            }:
                self.active_reported_at = event.time_fired.timestamp()
                return
        elif (
            state
            and state.state in self.control.idle_states
            and not state.attributes.get("assumed_state")
        ):
            self.result = "group_stop_idle"
            self.done.set()
            return
        # An intervening report ends permission to retry. A later idle report
        # can still answer the user's question about the reported siren state.
        self.retry_allowed = False
        self.active_reported_at = None


def _reports_linked_tone(state: State | None, control: Control) -> bool:
    return bool(
        state
        and state.state == control.active_state
        and not state.attributes.get("assumed_state")
    )


def _tone_loss_reason(state: State | None, control: Control) -> str:
    if (
        not state
        or state.attributes.get("assumed_state")
        or state.state in {"unknown", "unavailable"}
    ):
        return "feedback_unavailable"
    return (
        "feedback_idle" if state.state in control.idle_states else "feedback_other_tone"
    )


class LinkingRuntime:
    """One attempt per target/incident; errors never cause a retry storm."""

    def __init__(self, hass: HomeAssistant, entry, groups, publish, observe_sounder):
        self.hass, self.entry, self.groups, self.publish = hass, entry, groups, publish
        self.observe_sounder = observe_sounder
        self.runtime = entry.runtime_data
        self.capabilities = Capabilities(hass)
        # Keep smoke routing, phone episodes and scripts strictly smoke-only.
        self.heat = None
        self.start_contexts = hass.data.setdefault(SOUNDER_CONTEXTS, {})
        self.active: set[str] = set()
        self.route_cycle = ""
        self.restored_route = None
        self.previous: dict[str, SourceStatus] = {}
        self.attempted: dict[str, set[str]] = {}
        self.owned: dict[str, Control] = {}
        self.records: dict[str, dict] = {}
        self._pending_starts: dict[str, PendingStart] = {}
        self._unconfirmed: dict[str, UnconfirmedFeedback] = {}
        self._group_checks: dict[str, GroupStopFeedback] = {}
        self._stopping: set[str] = set()
        self._task: asyncio.Task | None = None
        self._paused = True
        self._closed = False
        self._dirty = False
        self._watches = ExitStack()
        self._observation_unsub = None
        self._semaphore = asyncio.Semaphore(8)
        self._last_snapshot = self.snapshot()
        self.effects_changed = lambda: None
        self.independent_test_source = lambda source: False

    def start(self):
        self._paused = False
        self._observation_unsub = self.runtime.async_add_observer(self.changed)
        self.refresh_watch()
        self.changed()

    @callback
    def refresh_watch(self, *_args):
        self._watches.close()
        if self._closed:
            return
        related = {
            e.entity_id
            for source in set(self.runtime.source_entity_ids)
            | self.groups.heat_targets()
            for e in self.capabilities.related(source)
        } - set(self.runtime.source_entity_ids)
        if related:
            self._watches.callback(
                async_track_state_change_event(
                    self.hass, related, self._related_changed
                )
            )
        sirens = [entity_id for entity_id in related if entity_id.startswith("siren.")]
        if sirens:
            self._watches.callback(
                async_track_state_report_event(self.hass, sirens, self._siren_reported)
            )
        self.changed()

    @callback
    def _siren_reported(self, event):
        # HA keeps the old State object when a second turn_on reports the same
        # value. The event context distinguishes a new user/automation command.
        target = event.data["entity_id"]
        owned = self.owned.get(target)
        late = self._unconfirmed.get(target)
        control = owned or (late.control if late and late.manual_stop else None)
        context = event.context
        if (
            control
            and control.profile == "heiman_lover_zha"
            and target not in self._stopping
            and (context.user_id or context.parent_id)
            and self.records[target]["start_id"] not in {context.id, context.parent_id}
        ):
            self.owned.pop(target, None)
            self._unconfirmed.pop(target, None)
            self._no_stop(
                self.records[target],
                "feedback_context_missing",
                event.time_fired.isoformat(),
            )
            self.changed()

    @callback
    def _related_changed(self, event):
        target = event.data["entity_id"]
        state = event.data["new_state"]
        observed_at = (state.last_updated if state else event.time_fired).isoformat()
        owned = self.owned.get(target)
        if (
            owned
            and owned.profile == "heiman_lover_zha"
            and _reports_linked_tone(state, owned)
            and self.records[target]["start_id"]
            not in {state.context.id, state.context.parent_id}
        ):
            # A binary siren has no separate linked tone to identify a new activation.
            self.owned.pop(target)
            self._no_stop(self.records[target], "feedback_context_missing", observed_at)
        if owned and owned.safe_stop and not _reports_linked_tone(state, owned):
            # A manual stop followed by a rapid new sound can fit in one HA
            # loop iteration. The later sound no longer belongs to AlarmMesh.
            self.owned.pop(target)
            if self.records[target]["status"] != "stopping":
                self._no_stop(
                    self.records[target], _tone_loss_reason(state, owned), observed_at
                )
        if pending := self._pending_starts.get(target):
            self._pending_starts.pop(target)
            pending.expiry.cancel()
            if self.records.get(target) is pending.record:
                if event.data["old_state"] is pending.before:
                    self._confirm_start(
                        pending.record,
                        pending.control,
                        state,
                        pending.context_id,
                        observed_at,
                    )
                else:
                    self._unconfirmed[target] = UnconfirmedFeedback(
                        pending.control,
                        pending.context_id,
                        _reports_linked_tone(state, pending.control),
                    )
                    self._no_stop(pending.record, "feedback_intervening", observed_at)
        elif followup := self._unconfirmed.get(target):
            self._observe_followup(followup, event, observed_at)
        if check := self._group_checks.get(target):
            check.observe(event)
        self.changed()
        if not self._closed and not self._paused:
            self.publish()

    def _publish(self):
        snapshot = self.snapshot()
        if snapshot != self._last_snapshot and not self._closed and not self._paused:
            self._last_snapshot = deepcopy(snapshot)
            self.publish()
            self.effects_changed()

    def is_feedback(self, source, state):
        """Only ignore an echo attributable to our command on this same device."""
        return sounder_echo(self.hass, source, state)

    def _heat_active(self):
        return (
            {row["source"] for row in self.heat.rows if row["status"] == "active"}
            if self.heat
            else set()
        )

    def _sound_groups(self):
        """Project heat groups only into the shared siren planner."""
        result = list(self.groups.groups)
        selected = set(self.runtime.source_entity_ids)
        for group in self.entry.options.get("hazard_groups", ()):
            if group["kind"] != "heat" or not group.get("sirens"):
                continue
            result.append(
                {
                    "id": group["id"],
                    "members": [],
                    "origins": group["members"],
                    "linking": {
                        "enabled": True,
                        "bindings": [
                            b for b in group["sirens"] if b["source"] in selected
                        ],
                    },
                }
            )
        return result

    def _origin_ready(self, origin, binding, independent):
        if self.heat and origin in self.heat.keys:
            inputs = self.heat.inputs.get(origin, ())
            return (
                self.heat.running
                and self.heat.status.get(origin) == "on"
                and any(
                    r["source"] == origin
                    and r["id"] in self.heat.sound_ready
                    and binding in r.get("sirens", ())
                    for r in self.heat.rows
                )
                and any(
                    self.hass.states.is_state(s, "on")
                    and not self.capabilities.test_blocked(s)
                    for s in inputs
                )
            )
        return (
            not self.capabilities.test_blocked(origin)
            or (independent or self.independent_test_source)(origin)
        ) and not self.capabilities.source_identity_changed(origin)

    @callback
    def changed(self, *_args):
        if self._closed or self._paused:
            return
        # Keep the shared read-only calculation untouched. A known non-smoke
        # replacement cannot start or clear an execution incident. Missing
        # identity information still cannot release a previously latched origin.
        statuses = {
            source: SourceStatus.UNKNOWN
            if self.is_feedback(source, self.hass.states.get(source))
            or self.capabilities.source_identity_changed(source)
            or (
                self.capabilities.metadata(source)[2] == "matter"
                and not matter.origin_allowed(self.hass, source)
            )
            else status
            for source, status in self.runtime.source_statuses.items()
        }
        tests = {
            source
            for source in statuses
            if self.capabilities.test_blocked(source)
            and not self.independent_test_source(source)
        }
        was_active = bool(self.active)
        self.active = update_incidents(self.active, self.previous, statuses, tests)
        if self.active and not was_active:
            self.route_cycle = (
                self.restored_route["id"]
                if self.restored_route
                and self.active.intersection(self.restored_route["origins"])
                else uuid4().hex
            )
        self.restored_route = None
        self.previous = dict(statuses)
        # Suppress each target only for its own continuous incident lifetime.
        # Joining/overlapping origins extend it; unrelated groups do not.
        sounding = self.active | self._heat_active()
        for origins in self.attempted.values():
            origins.intersection_update(sounding)
        for group in self._sound_groups():
            if group["linking"]["enabled"]:
                origins = sounding.intersection(group.get("origins", group["members"]))
                for binding in group["linking"]["bindings"]:
                    if (attempted := self.attempted.get(binding["target"])) is not None:
                        attempted.update(origins)
                        if (record := self.records.get(binding["target"])) and record[
                            "source"
                        ] == binding["source"]:
                            record["origins"] = sorted(
                                set(record["origins"]) | (origins - {binding["source"]})
                            )
        self.attempted = {
            target: origins for target, origins in self.attempted.items() if origins
        }
        for check in self._group_checks.values():
            if not check.done.is_set() and not self._retry_scope_current(check):
                check.done.set()
        if self._pending_starts or self._unconfirmed:
            selected = set(self.runtime.source_entity_ids)
            bindings = [
                binding
                for group in self._sound_groups()
                if group["linking"]["enabled"] and set(group["members"]) <= selected
                for binding in group["linking"]["bindings"]
            ]
            for target, pending in tuple(self._pending_starts.items()):
                if pending.control.binding() not in bindings:
                    self._forget_pending(target, "stop_binding_changed")
            for target, followup in tuple(self._unconfirmed.items()):
                if self.active and not was_active and target not in self.attempted:
                    self._unconfirmed.pop(target)
                    continue
                record = self.records[target]
                if followup.manual_stop or followup.before is not None:
                    if not self._late_group_current(followup.control, record):
                        followup.before = None
                        if followup.manual_stop:
                            followup.manual_stop = False
                            self._no_stop(
                                record,
                                "stop_target_not_clear"
                                if not self._reports_clear(followup.control.source)
                                else "stop_binding_changed",
                            )
                if (
                    target not in self.attempted
                    and not followup.manual_stop
                    and followup.before is None
                ) or followup.control.binding() not in bindings:
                    self._unconfirmed.pop(target)
        if self.active and not was_active:
            self.records = {
                key: value
                for key, value in self.records.items()
                if key in self.owned
                or key in self._pending_starts
                or key in self.attempted
            }
        self._dirty = True
        if self._task is None or self._task.done():
            task = self.entry.async_create_background_task(
                self.hass, self._run(), "AlarmMesh linked sounding"
            )
            self._task = None if task.done() else task
        self.effects_changed()

    def _current(self, activation: Activation) -> Control | None:
        """Last gate immediately before dispatch, even after waiting for a slot."""
        return self.assess(activation)[0]

    def assess(
        self, activation: Activation, active=None, *, independent=None
    ) -> tuple[Control | None, str]:
        """Read-only gates shared by dispatch and hypothetical configuration review."""
        if self._closed or self._paused:
            return None, "execution_paused"
        current = next(
            (a for a in self._plan(active) if a.binding == activation.binding), None
        )
        if current is None:
            return None, "preview_not_planned"
        return self._assess_receiver(
            activation,
            lambda: any(
                self._origin_ready(origin, activation.binding, independent)
                for origin in current.origins
            ),
        )

    def preview_heat_target(self, key, binding):
        """Check a hypothetical heat source without creating a sound episode."""
        if self._closed or self._paused or not self.heat or not self.heat.running:
            return "execution_paused"
        plan = self._plan({key})
        activation = next(
            (a for a in plan if a.binding == binding and key in a.origins), None
        )
        if activation is None:
            return "preview_not_planned"
        control, reason = self._assess_receiver(
            activation,
            lambda: any(
                not self.capabilities.test_blocked(s)
                for s in self.heat.inputs.get(key, ())
            ),
        )
        if binding["target"] in self.attempted:
            return "preview_already_attempted"
        if control is not None and not self.capabilities.is_idle(control):
            return "already_active"
        return reason

    def _assess_receiver(self, activation, origin_ready):
        source = activation.binding["source"]
        state = self.hass.states.get(source)
        if (
            not state
            or state.state != "off"
            or (
                self.runtime.source_statuses.get(source)
                is not SourceStatus.NO_SMOKE_REPORTED
                if source in self.runtime.source_entity_ids
                else not self._reports_clear(source)
                or self.capabilities.test_blocked(source)
            )
        ):
            return None, "preview_source_not_clear"
        if not origin_ready():
            return None, "preview_origin_blocked"
        control = self.capabilities.resolve(activation.binding)
        if (
            control
            and control.profile == "heiman_lover_zha"
            and (
                not self._reports_clear(source)
                or self.capabilities.test_blocked(source)
            )
        ):
            return None, "preview_source_not_clear"
        reason = (
            self.capabilities.describe(source)["reason"]
            if control is None
            else "preview_eligible"
        )
        return control, reason if control is None and reason not in {
            "no_safe_stop",
            "automation_stop_separate",
        } else "control_changed" if control is None else reason

    def _plan(self, active=None):
        selected = set(self.runtime.source_entity_ids)
        return plan_activations(
            self.active | self._heat_active() if active is None else active,
            [g for g in self._sound_groups() if set(g["members"]) <= selected],
        )

    @callback
    def _no_stop(self, record, reason, observed_at=None):
        if record.get("stop_reason") != reason:
            self.observe_sounder(
                record, reason, self._sound_groups(), observed_at=observed_at
            )
        record["stop_reason"] = reason
        record["status"] = "not_stopped"

    def _observe_followup(self, followup, event, observed_at):
        state = event.data["new_state"]
        target = followup.control.target
        record = self.records[target]
        first_transition = (
            followup.before is not None and event.data["old_state"] is followup.before
        )
        followup.before = None
        if not state or state.attributes.get("assumed_state"):
            if followup.manual_stop:
                self._no_stop(record, "feedback_unavailable", observed_at)
            followup.manual_stop = False
            return
        if followup.awaiting_idle:
            if not _reports_linked_tone(
                state, followup.control
            ) or followup.context_id not in {state.context.id, state.context.parent_id}:
                if followup.manual_stop:
                    if state.state in followup.control.idle_states:
                        record["stop_reason"] = "feedback_idle_observed"
                    else:
                        reason = (
                            "feedback_context_missing"
                            if _reports_linked_tone(state, followup.control)
                            else _tone_loss_reason(state, followup.control)
                        )
                        self._no_stop(record, reason, observed_at)
                    followup.manual_stop = False
            if state.state not in followup.control.idle_states:
                return
            result = "feedback_idle_observed"
            self._unconfirmed.pop(target)
        else:
            if state.state != followup.control.active_state:
                return
            followup.awaiting_idle = True
            if record["stop_reason"] == "feedback_window_expired":
                result = (
                    "feedback_late_matched"
                    if followup.context_id
                    in {state.context.id, state.context.parent_id}
                    else "feedback_late_unmatched"
                )
                if (
                    result == "feedback_late_matched"
                    and first_transition
                    and self._late_group_current(followup.control, record)
                ):
                    followup.manual_stop = True
                    record["stop_reason"] = "feedback_late_group_stop"
            else:
                result = "feedback_after_rejection"
        if result == "feedback_late_matched":
            record["start_feedback"] = result
        self.observe_sounder(
            record, result, self._sound_groups(), observed_at=observed_at
        )

    def _confirm_start(self, record, control, state, context_id, observed_at):
        if not _reports_linked_tone(state, control):
            reason = _tone_loss_reason(state, control)
        elif context_id not in {state.context.id, state.context.parent_id}:
            reason = "feedback_context_missing"
        elif (
            not (resolved := self.capabilities.resolve(control.binding()))
            or not resolved.safe_stop
        ):
            reason = "feedback_binding_changed"
        else:
            self.owned[control.target] = control
            record["status"] = "sent"
            # Display evidence only. Stop eligibility still uses the ownership gates.
            record["start_feedback"] = "feedback_linked"
            self.observe_sounder(
                record, "feedback_linked", self._sound_groups(), observed_at=observed_at
            )
            return
        if reason != "feedback_binding_changed":
            self._unconfirmed[control.target] = UnconfirmedFeedback(
                control, context_id, _reports_linked_tone(state, control)
            )
        self._no_stop(record, reason, observed_at)

    @callback
    def _forget_pending(self, target, reason):
        pending = self._pending_starts.pop(target, None)
        if pending:
            pending.expiry.cancel()
            if self.records.get(target) is pending.record:
                if reason == "feedback_window_expired":
                    self._unconfirmed[target] = UnconfirmedFeedback(
                        pending.control, pending.context_id, before=pending.before
                    )
                self._no_stop(pending.record, reason)

    @callback
    def _expire_pending(self, target):
        self._forget_pending(target, "feedback_window_expired")
        self._publish()

    async def _activate(self, activation, slots):
        async with slots:
            target = activation.binding["target"]
            if (
                target in self.attempted
                or target in self._stopping
                or self._closed
                or self._paused
                or (target in self.owned and self.owned[target].safe_stop)
            ):
                return
            if activation.origins.isdisjoint(self.active) and not any(
                self._origin_ready(origin, activation.binding, None)
                for origin in activation.origins
            ):
                # A pending or restored heat incident can keep a shared siren
                # active, but cannot create a fresh command on its own.
                return
            record = {
                "source": activation.binding["source"],
                "route_cycle": self.route_cycle
                if activation.origins & self.active
                else None,
                "target": target,
                "origins": sorted(activation.origins),
                "status": "blocked",
                "profile": activation.binding["profile"],
            }
            self._forget_pending(target, "feedback_intervening")
            self._unconfirmed.pop(target, None)
            self.records[target] = record
            if (control := self._current(activation)) is None:
                return
            current = next(a for a in self._plan() if a.binding == activation.binding)
            self.attempted[target] = set(current.origins)
            record["origins"] = sorted(current.origins)
            if not self.capabilities.is_idle(control):
                record["status"] = "already_active"
                return  # An existing/manual action is never adopted as ours.
            data = {"entity_id": target}
            if control.option is not None:
                data["option"] = control.option
            if control.duration is not None:
                data["duration"] = control.duration
            if control.tone is not None:
                data["tone"] = control.tone
            context = Context()
            self.start_contexts[control.source] = context.id
            if control.safe_stop:
                record["start_group"] = self._sole_sounding_group(control)
                record["start_revision"] = self.groups.revision
                record["start_id"] = context.id
            before = self.hass.states.get(target)
            record["status"] = "sending"
            self._publish()
            try:
                async with asyncio.timeout(10):
                    self.observe_sounder(
                        record, "start_requested", self._sound_groups()
                    )
                    await self.hass.services.async_call(
                        control.domain,
                        control.service,
                        data,
                        blocking=True,
                        context=context,
                    )
            except asyncio.CancelledError:
                record["status"] = "outcome_unknown"
                raise
            except HomeAssistantError, TimeoutError:
                record["status"] = "failed"
            except Exception:  # A broken provider must not prevent other targets.
                record["status"] = "failed"
            else:
                if control.safe_stop:
                    state = self.hass.states.get(target)
                    if state is before:
                        # An accepted call can finish before the state arrives.
                        # Observe for two seconds without holding a dispatch slot.
                        expiry = self.hass.loop.call_later(
                            2, self._expire_pending, target
                        )
                        self._pending_starts[target] = PendingStart(
                            control,
                            before,
                            context.id,
                            expiry,
                            record,
                        )
                        record["status"] = "sent"
                        return
                    self._confirm_start(
                        record,
                        control,
                        state,
                        context.id,
                        state.last_updated.isoformat() if state else None,
                    )
                    return
                self.owned[target] = control
                record["status"] = "sent" if control.safe_stop else "sent_no_auto_stop"

    def _reports_clear(self, source: str) -> bool:
        if self.heat:
            key = self.heat.watched.get(source, source)
            if key in self.heat.keys:
                return (
                    self.heat.status.get(key) == "off"
                    and bool(self.heat.inputs.get(key))
                    and all(
                        (reading := self.hass.states.get(entity_id))
                        and reading.state == "off"
                        and not reading.attributes.get("assumed_state")
                        and not reading.attributes.get("restored")
                        for entity_id in self.heat.inputs[key]
                    )
                )
        state = self.hass.states.get(source)
        return bool(
            state
            and source_status_from_state(self.hass, source, state)
            is SourceStatus.NO_SMOKE_REPORTED
            and not state.attributes.get("assumed_state")
            and self.runtime.source_statuses.get(source)
            is SourceStatus.NO_SMOKE_REPORTED
            and not self.capabilities.source_identity_changed(source)
            and (
                self.capabilities.metadata(source)[2] != "matter"
                or matter.origin_allowed(self.hass, source)
            )
        )

    def _sole_sounding_group(self, control):
        """A shared sound cannot be stopped on behalf of just one active group."""
        matches = []
        heat = self._heat_active()
        if self.heat:
            # The live HA state may lead the detector listener by one event.
            heat.update(
                key
                for key, inputs in self.heat.inputs.items()
                if any(self.hass.states.is_state(source, "on") for source in inputs)
            )
        for group in self._sound_groups():
            if (
                group["linking"]["enabled"]
                and control.binding() in group["linking"]["bindings"]
                and any(
                    origin != control.source
                    and (
                        origin in heat
                        or origin in self.active
                        or (
                            origin in self.runtime.source_entity_ids
                            and current_source_status(self.hass, origin)
                            is SourceStatus.SMOKE_REPORTED
                        )
                    )
                    for origin in group.get("origins", group["members"])
                )
            ):
                matches.append(group["id"])
        return matches[0] if len(matches) == 1 else None

    def _group_scope_current(self, control, record, *, allow_clear=False):
        group = next(
            (g for g in self.groups.groups if g["id"] == record.get("start_group")),
            None,
        )
        return (
            not self._closed
            and not self._paused
            and control.safe_stop
            and group is not None
            and group["linking"]["enabled"]
            and control.binding() in group["linking"]["bindings"]
            and set(group["members"]) <= set(self.runtime.source_entity_ids)
            and control.source in group["members"]
            and all(
                origin in group["members"] or self._reports_clear(origin)
                for origin in record["origins"]
            )
            and self._reports_clear(control.source)
            and not self.capabilities.test_blocked(control.source)
            and (
                (
                    control.target in self.attempted
                    and self._sole_sounding_group(control) == group["id"]
                )
                or (
                    allow_clear
                    and control.target not in self.attempted
                    and all(
                        self._reports_clear(origin)
                        for related in self._sound_groups()
                        if related["linking"]["enabled"]
                        and control.binding() in related["linking"]["bindings"]
                        for origin in related.get("origins", related["members"])
                    )
                )
            )
            and self.capabilities.resolve(control.binding()) == control
        )

    def _late_group_current(self, control, record):
        return record.get(
            "start_revision"
        ) == self.groups.revision and self._group_scope_current(
            control, record, allow_clear=True
        )

    def _group_controls(self):
        return {
            **self.owned,
            **{t: f.control for t, f in self._unconfirmed.items() if f.manual_stop},
        }

    def _can_stop_for_group(self, group, control):
        record = self.records.get(control.target, {})
        feedback = self.hass.states.get(control.target)
        late = self._unconfirmed.get(control.target)
        late_match = late is not None and late.manual_stop and late.control is control
        return (
            record.get("start_group") == group["id"]
            and (self.owned.get(control.target) is control or late_match)
            and control.target not in self._stopping
            and control.target not in self._group_checks
            and _reports_linked_tone(feedback, control)
            and record["start_id"] in {feedback.context.id, feedback.context.parent_id}
            and (
                self._late_group_current(control, record)
                if late_match
                else self._group_scope_current(control, record)
            )
        )

    def group_stop_choices(self, group):
        return [
            {"source": control.source, "start_id": self.records[target]["start_id"]}
            for target, control in self._group_controls().items()
            if self._can_stop_for_group(group, control)
        ]

    async def stop_group(self, group_id, revision, start_ids):
        """Only act on the individual starts that were displayed to this admin."""

        async def stop_one(target, control):
            current = next((g for g in self.groups.groups if g["id"] == group_id), None)
            if (
                self.groups.revision != revision
                or current is None
                or self.records.get(target, {}).get("start_id") not in start_ids
                or not self._can_stop_for_group(current, control)
            ):
                return False
            return await self._verified_group_stop(control, revision)

        outcomes = await asyncio.gather(
            *(
                stop_one(target, control)
                for target, control in self._group_controls().items()
                if self.records[target].get("start_id") in start_ids
            )
        )
        self._publish()
        return {"accepted": sum(outcomes), "requested": len(start_ids)}

    async def _stop(self, target, control):
        # No stop after disable/remap/reload; ownership is process-local only.
        if self.owned.get(target) is not control or target in self._stopping:
            return
        bindings = [
            b
            for g in self._sound_groups()
            if g.get("linking", {}).get("enabled")
            for b in g["linking"]["bindings"]
        ]
        if control.binding() not in bindings:
            if control.safe_stop:
                self._no_stop(self.records[target], "stop_binding_changed")
            else:
                self.records[target]["status"] = "not_stopped"
            self.owned.pop(target, None)
            return
        if not control.safe_stop:
            return
        target_state = self.hass.states.get(target)
        if not _reports_linked_tone(target_state, control):
            # A later manual tone/stop or lost feedback cannot remain our action.
            self._no_stop(
                self.records[target], _tone_loss_reason(target_state, control)
            )
            self.owned.pop(target, None)
            return
        resolved = self.capabilities.resolve(control.binding())
        if self._closed or self._paused:
            self._no_stop(self.records[target], "stop_monitor_paused")
            return
        if not resolved or not resolved.safe_stop:
            self._no_stop(self.records[target], "stop_binding_changed")
            return
        if control.profile == "heiman_lover_zha":
            if self.records[target]["start_id"] not in {
                target_state.context.id,
                target_state.context.parent_id,
            }:
                self.owned.pop(target, None)
                self._no_stop(self.records[target], "feedback_context_missing")
                return
            if self.capabilities.test_blocked(control.source):
                self._no_stop(self.records[target], "stop_target_not_clear")
                return
        if not self._reports_clear(control.source):
            reason = (
                "stop_target_smoke"
                if self.runtime.source_statuses.get(control.source)
                is SourceStatus.SMOKE_REPORTED
                else "stop_target_not_clear"
            )
            self._no_stop(self.records[target], reason)
            return
        if any(
            not self._reports_clear(source)
            for source in self.records[target]["origins"]
        ):
            self._no_stop(self.records[target], "stop_origins_not_clear")
            return
        # A new origin may have joined while another target's request was in flight.
        if any(action.binding == control.binding() for action in self._plan()):
            return
        # A source becoming unknown never clears its latched incident.
        if any(origin in self.active for origin in self.records[target]["origins"]):
            return
        await self._send_stop(control, "stop_requested")

    def _retry_scope_current(self, check):
        return (
            self.records.get(check.control.target) is check.record
            and self.groups.revision == check.revision
            and self._group_scope_current(check.control, check.record, allow_clear=True)
        )

    async def _verified_group_stop(self, control, revision):
        target = control.target
        check = GroupStopFeedback(control, self.records[target], revision)
        self._group_checks[target] = check
        self._unconfirmed.pop(target, None)
        unsub = async_track_state_report_event(self.hass, target, check.observe)
        try:
            accepted = await self._send_stop(
                control, "group_stop_requested", check.context
            )
            if not accepted:
                return False
            for attempt in range(2):
                try:
                    async with asyncio.timeout(GROUP_STOP_CHECK_SECONDS):
                        await check.done.wait()
                    break
                except TimeoutError:
                    pass
                state = self.hass.states.get(target)
                if (
                    check.done.is_set()
                    or not self._retry_scope_current(check)
                    or not _reports_linked_tone(state, control)
                    or check.active_reported_at != state.last_reported.timestamp()
                ):
                    break
                if attempt == 1:
                    check.result = "group_stop_still_active"
                    break
                check.context = Context()
                check.issued_at = dt_util.utcnow()
                check.active_reported_at = None
                if not await self._send_stop(
                    control, "group_stop_retry", check.context
                ):
                    break
            check.record["stop_feedback"] = check.result
            self.observe_sounder(check.record, check.result, self._sound_groups())
            return True  # The first request was accepted, independently of feedback.
        finally:
            unsub()
            self._group_checks.pop(target, None)

    async def _send_stop(self, control, event, context=None):
        # Claim the target before handing control back to the HA event loop.
        target = control.target
        if control.profile == "heiman_lover_zha":
            domain, service, data = "siren", "turn_off", {"entity_id": target}
        elif control.profile in {"heiman_mqtt", "heiman_cascade_mqtt"}:
            domain, service = "select", "select_option"
            data = {"entity_id": target, "option": "stop"}
        else:
            return False
        self._stopping.add(target)
        record = self.records[target]
        record["status"] = "stopping"
        self._publish()
        try:
            async with asyncio.timeout(10):
                self.observe_sounder(record, event, self._sound_groups())
                await self.hass.services.async_call(
                    domain,
                    service,
                    data,
                    blocking=True,
                    context=context,
                )
        except asyncio.CancelledError:
            record["status"] = "outcome_unknown"
            raise
        except Exception:
            record["status"] = "stop_failed"
        else:
            record["status"] = "stop_sent"
        finally:
            self.owned.pop(target, None)
            self._stopping.discard(target)
            self.changed()
        return record["status"] == "stop_sent"

    async def _run(self):
        try:
            while self._dirty and not self._closed and not self._paused:
                self._dirty = False
                for target, control in tuple(self.owned.items()):
                    if target in self._stopping:
                        continue
                    state = self.hass.states.get(target)
                    if control.safe_stop and not _reports_linked_tone(state, control):
                        self._no_stop(
                            self.records[target], _tone_loss_reason(state, control)
                        )
                        self.owned.pop(target, None)
                desired = self._plan()
                for activation in desired:
                    if activation.binding["target"] in self.owned:
                        record = self.records[activation.binding["target"]]
                        record["origins"] = sorted(
                            set(record["origins"]) | activation.origins
                        )
                await asyncio.gather(
                    *(self._activate(action, self._semaphore) for action in desired)
                )
                desired_targets = {action.binding["target"] for action in desired}
                await asyncio.gather(
                    *(
                        self._stop(target, control)
                        for target, control in tuple(self.owned.items())
                        if target not in desired_targets
                    )
                )
                if not self._closed and not self._paused:
                    self._publish()
        finally:
            self._task = None

    def snapshot(self):
        return {
            "active_sources": sorted(self.active),
            "route_cycle": self.route_cycle if self.active else None,
            "targets": list(self.records.values()),
            "physical_confirmed": False,
            "executor_state": "closed"
            if self._closed
            else "paused"
            if self._paused
            else "running",
        }

    async def pause(self):
        self._paused = True
        for check in self._group_checks.values():
            check.done.set()
        self._unconfirmed.clear()
        for target in tuple(self._pending_starts):
            self._forget_pending(target, "stop_monitor_paused")
        if self._task:
            task = self._task
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    def resume(self):
        if not self._closed:
            self._paused = False
            self.changed()

    async def close(self):
        self._closed = True
        await self.pause()
        self._watches.close()
        if self._observation_unsub:
            self._observation_unsub()
