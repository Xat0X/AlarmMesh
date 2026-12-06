"""Read-only projection of one retained incident for a signed-in household member."""

from homeassistant.auth.permissions.const import POLICY_READ

from .hazards import dashboard_path


def phone_incident(panel, user, incident):
    if panel is None or user is None:
        return None

    def visible_sources(ids):
        labels = []
        for entity_id in dict.fromkeys(ids):
            if not user.permissions.check_entity(entity_id, POLICY_READ):
                continue
            state = panel.hass.states.get(entity_id)
            if state is None:
                continue
            name, area = panel.effects.source_label(entity_id)
            labels.append({"name": name or state.name, "area": area})
        return labels

    dashboard = panel.entry.options.get("phone_dashboard")
    destination = dashboard if dashboard_path(dashboard) else "/"
    kind, sep, _ = incident.partition("-")
    if sep:
        engine = panel.hazards.get(kind)
        if engine is None:
            return None
        row = next((r for r in engine.rows if r["id"] == incident), None)
        if row is None:
            return None
        sources = visible_sources(engine.inputs.get(row["source"], ()))
        if not sources:
            return None
        return {
            "kind": kind,
            "status": row["status"],
            "started": row["started"],
            "ended": row.get("ended"),
            "sources": sources,
            "dashboard": destination,
            "reading": engine.status.get(row["source"], "unavailable"),
        }

    episode = panel.effects.episodes.get("notifications")
    if episode and episode["id"] == incident:
        ids = episode["origins"]
        started = episode["started"]
        ended = episode["updated"] if episode["phase"] == "recovery" else None
        status = "cleared" if ended else "active"
    else:
        events = [
            e
            for e in panel.activity.snapshot()["events"]
            if e["category"] == "alarm" and e.get("correlation") == incident
        ]
        origins = [
            e
            for e in events
            if e.get("source")
            and e["kind"] in {"incident_origin", "startup_smoke", "source"}
            and e["result"] == "SMOKE_REPORTED"
        ]
        ids = [e["source"] for e in origins]
        started = min((e["observed_at"] for e in origins), default=None)
        ended = next(
            (e["observed_at"] for e in events if e["kind"] == "incident_clear"), None
        )
        status = "retained"
        if ended:
            status = "cleared"
        elif incident in panel.activity.source_incidents.values():
            status = "active"
    sources = visible_sources(ids)
    if not sources:
        return None
    return {
        "kind": "smoke",
        "status": status,
        "started": started,
        "ended": ended,
        "sources": sources,
        "dashboard": destination,
    }
