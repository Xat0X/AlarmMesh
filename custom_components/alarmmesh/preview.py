"""Read-only hypothetical analysis. No writes, incident updates or HA actions."""

from . import matter
from .automation import (
    DEFAULT_ACTIONS,
    AutomationError,
    notification_plan,
    notification_route,
    recipients,
    script_receipt_key,
    script_target,
)
from .hazards import groups_for_source, routed_phones, routed_valves, valve_target
from .linking import Activation
from .notification_profiles import ProfileError, build_plan, routed_profile
from .status import SourceStatus


def group_preview(panel, group_id: str | None, source: str, other_sources=()) -> dict:
    group = next((g for g in panel.groups.groups if g["id"] == group_id), None)
    if (group_id is not None and group is None) or source not in (
        group["members"] if group else panel.runtime.source_entity_ids
    ):
        raise AutomationError("invalid_preview")
    group = group or {
        "id": None,
        "members": [],
        "origins": [],
        "linking": {"enabled": False, "bindings": []},
    }
    engine = panel.linking

    def independent(origin):
        return panel.selftests.independent_source(origin, cache=False)

    selected = set(engine.runtime.source_entity_ids)

    def origin_allowed(origin):
        return (
            origin in selected
            and not engine.capabilities.source_identity_changed(origin)
            and (
                engine.capabilities.metadata(origin)[2] != "matter"
                or matter.origin_allowed(panel.hass, origin)
            )
            and (not engine.capabilities.test_blocked(origin) or independent(origin))
        )

    source_ok = origin_allowed(source)
    active = set(engine.active) | {s for s in other_sources if origin_allowed(s)}
    if source_ok:
        active.add(source)
    can_start = source_ok and source in group.get("origins", group["members"])
    targets = []
    for binding in group["linking"]["bindings"]:
        activation = Activation(
            binding,
            frozenset(active.intersection(group.get("origins", group["members"]))),
        )
        control, reason = engine.assess(activation, active, independent=independent)
        if not group["linking"]["enabled"]:
            reason = "disabled"
        elif not can_start:
            reason = "preview_origin_blocked"
        elif not set(group["members"]) <= selected:
            reason = "storedSourceMissing"
        elif binding["source"] in active:
            reason = "preview_target_smoke"
        elif binding["target"] in engine.attempted:
            reason = "preview_already_attempted"
        elif control is not None and not engine.capabilities.is_idle(control):
            reason = "already_active"
        eligible = reason == "preview_eligible"
        targets.append(
            {
                "source": binding["source"],
                "target": binding["target"],
                "eligible": eligible,
                "reason": reason,
                "safe_stop": bool(control and control.safe_stop),
            }
        )
    settings = panel.effects.settings.value
    available = {row["service"] for row in recipients(panel.hass)}
    phones = [
        notification_route(
            panel.hass,
            settings,
            target,
            source_allowed=source_ok,
            paused=engine._paused or engine._closed or panel.effects.closed,
            fault=panel.effects.fault,
        )
        for target in sorted(
            available | {row["service"] for row in settings["recipients"]}
        )
    ]
    notification_episode = panel.effects.episodes.get("notifications")
    if notification_episode and notification_episode["phase"] == "start":
        for row in phones:
            old = notification_episode["receipts"].get(row["target"])
            needed, _ = notification_plan(
                old,
                "start",
                active,
                notification_episode["origins"],
                lambda s: (
                    engine.runtime.source_statuses.get(s)
                    is SourceStatus.NO_SMOKE_REPORTED
                    and not engine.capabilities.source_identity_changed(s)
                ),
            )
            if row["eligible"] and not needed:
                row.update(eligible=False, reason="preview_already_attempted")
    scripts = []
    actions = group.get("actions", DEFAULT_ACTIONS)
    for phase in ("start", "recovery"):
        for index, binding in enumerate(actions[phase]):
            current = script_target(panel.hass, binding["entity_id"])
            valid = current is not None and current["identity"] == binding["identity"]
            reason = (
                "disabled"
                if not actions["enabled"]
                else "script_changed"
                if not valid
                else "preview_origin_blocked"
                if not can_start
                else panel.effects.fault or "preview_eligible"
            )
            episode = panel.effects.episodes.get(group_id)
            if (
                reason == "preview_eligible"
                and episode
                and episode["phase"] == "start"
                and script_receipt_key(phase, binding) in episode["receipts"]
            ):
                reason = "preview_already_attempted"
            elif reason == "preview_eligible" and phase == "recovery":
                reason = "preview_after_recovery"
            scripts.append(
                {
                    "target": binding["entity_id"],
                    "name": current["name"] if current else binding["entity_id"],
                    "phase": phase,
                    "order": index + 1,
                    "eligible": reason
                    in {"preview_eligible", "preview_after_recovery"},
                    "reason": reason,
                }
            )
    paused = engine._paused or engine._closed or panel.effects.closed
    if paused:
        for row in phones + scripts:
            row.update(eligible=False, reason="execution_paused")
    return {
        "paused": paused,
        "readonly": True,
        "revision": panel.groups.revision,
        "source": source,
        "group": group_id,
        "can_start": can_start,
        "groups": [
            {
                "id": g["id"],
                "can_start": source_ok and source in g.get("origins", g["members"]),
            }
            for g in panel.groups.groups
            if source in g["members"]
        ],
        "targets": targets,
        "phones": phones,
        "notification_preview": panel.effects.message(
            {"origins": [source], "phase": "start", "id": "preview"}, example=True
        ),
        "scripts": scripts,
        "linking_enabled": group["linking"]["enabled"],
        "notifications_enabled": settings["enabled"],
        "actions_enabled": actions["enabled"],
        "notification_recovery": settings["recovery"],
        "recovery_sources": group.get("origins", group["members"]),
        "notification_recovery_sources": list(engine.runtime.source_entity_ids),
        "physical_confirmed": False,
        "existing_incident": bool(engine.active),
    }


def source_preview(panel, source: str, other_sources=()) -> dict:
    """Aggregate the same group assessment; phones are global, scripts per group."""
    base = group_preview(panel, None, source, other_sources)
    groups = [
        group_preview(panel, g["id"], source, other_sources)
        for g in panel.groups.groups
        if source in g["members"]
    ]
    targets = {}
    for group in groups:
        for row in group["targets"]:
            target = targets.setdefault(
                row["target"],
                {
                    "target": row["target"],
                    "source": row["source"],
                    "eligible": False,
                    "via": [],
                },
            )
            target["eligible"] |= row["eligible"]
            target["via"].append(
                {
                    "group": group["group"],
                    "reason": row["reason"],
                    "eligible": row["eligible"],
                    "safe_stop": row["safe_stop"],
                }
            )
    return {**base, "groups": groups, "targets": list(targets.values())}


def alarm_settings(panel) -> dict:
    """One read-only inventory using the same hypothetical execution decisions."""
    settings = panel.effects.settings.value
    stored = {r["service"]: r for r in settings["recipients"]}
    rows = []
    for source in panel.runtime.source_entity_ids:
        route = source_preview(panel, source)
        rows.append(
            {
                "source": source,
                "status": panel.runtime.source_statuses[source].name,
                "paused": route["paused"],
                "targets": route["targets"],
                "phones": [
                    {**phone, "profile": stored[phone["target"]].get("profile")}
                    for phone in route["phones"]
                    if phone["target"] in stored
                ],
                "groups": [
                    {
                        "id": group["group"],
                        "can_start": group["can_start"],
                        "scripts": group["scripts"],
                    }
                    for group in route["groups"]
                ],
            }
        )
    return {"readonly": True, "rows": rows, "revision": panel.groups.revision}


def _phone_preview(panel, kind, key, target, available, *, details=False):
    info = {}
    reason = "recipient_unavailable"
    if target in available:
        try:
            profile, sound = routed_profile(
                panel.hass,
                panel.entry.options,
                kind,
                key,
                target,
                panel.effects.phone_profile(target),
            )
            build_plan(panel.hass, target, profile, {}, apply_sound=sound)
            if details:
                info.update(profile=profile, apply_sound=sound)
            reason = "preview_eligible"
        except ProfileError as err:
            reason = str(err)
    return {
        **info,
        "target": target,
        "eligible": reason == "preview_eligible",
        "reason": reason,
    }


def _valve_preview(hass, target, binding):
    state = hass.states.get(target)
    if not state or valve_target(hass, target) != binding:
        reason = "valve_unavailable"
    elif "position" in binding and state.state == "off":
        reason = (
            "valve_already_closed"
            if float(hass.states.get(binding["position"]).state) == 0
            else "valve_unconfirmed"
        )
    elif state.state == "closed":
        reason = (
            "valve_unconfirmed"
            if state.attributes.get("assumed_state")
            else "valve_already_closed"
        )
    else:
        reason = "preview_eligible"
    return {
        "target": target,
        "name": state.name if state else target,
        "reason": reason,
        "eligible": reason == "preview_eligible",
    }


def _hazard_preview(panel, kind, engine, key, available, *, details=False):
    options = panel.entry.options
    groups = groups_for_source(options, kind, key)
    targets = {}
    if kind == "heat":
        for group in groups:
            for binding in group.get("sirens", ()):
                reason = panel.linking.preview_heat_target(key, binding)
                row = targets.setdefault(
                    binding["target"],
                    {
                        "source": binding["source"],
                        "target": binding["target"],
                        "eligible": False,
                        "via": [],
                    },
                )
                row["eligible"] |= reason == "preview_eligible"
                row["via"].append({"group": group["id"], "reason": reason})
    return {
        "kind": kind,
        "source": key,
        "state": engine.status.get(key, "unavailable"),
        "paused": (
            not engine.running
            or engine.storage_error
            or key not in options.get(engine.source_option, ())
            or not engine.matches(panel.hass, engine.representative(key))
        ),
        "groups": [{"id": group["id"]} for group in groups],
        "phones": [
            _phone_preview(panel, kind, key, target, available, details=details)
            for target in routed_phones(options, kind, key)
        ],
        "targets": list(targets.values()),
        "valves": [
            _valve_preview(panel.hass, target, binding)
            for target, binding in routed_valves(options, key).items()
        ]
        if kind == "water"
        else [],
    }


def hazard_route(panel, kind: str, source: str) -> dict:
    """Assess one detector with the same gates as the whole-home review."""
    engine = panel.hazards.get(kind)
    if engine is None or source not in engine.keys:
        raise AutomationError("invalid_preview")
    available = {row["service"] for row in recipients(panel.hass)}
    row = _hazard_preview(panel, kind, engine, source, available, details=True)
    return {
        **row,
        "readonly": True,
        "entry_id": panel.entry.entry_id,
        "revision": panel.groups.revision,
        "routing_revision": panel.entry.options.get("routing_revision", 0),
        "settings_revision": panel.effects.settings.revision,
    }


def whole_home_preview(panel) -> dict:
    """One read-only snapshot. Each source is an independent hypothetical alarm."""
    result = alarm_settings(panel)
    available = {row["service"] for row in recipients(panel.hass)}
    result.update(
        entry_id=panel.entry.entry_id,
        routing_revision=panel.entry.options.get("routing_revision", 0),
        settings_revision=panel.effects.settings.revision,
        hazards=[
            _hazard_preview(panel, kind, engine, key, available, details=True)
            for kind, engine in panel.hazards.items()
            for key in engine.keys
        ],
    )
    return result
