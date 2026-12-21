"""Administrative incident follow-up, independent of detector state and outputs."""

import asyncio
from copy import deepcopy
from uuid import uuid4

from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .hazards import KINDS


class IncidentReview:
    """Track seen and recovered incidents without driving any alarm transitions."""

    def __init__(self, panel):
        self.panel = panel
        self.store = Store(
            panel.hass,
            1,
            f"alarmmesh.incident_review.{panel.entry.entry_id}",
            atomic_writes=True,
        )
        self.groups = set()
        self.rows = {}
        self.revision = 0
        self.running = False
        self.error = False
        self.task = None
        self.lock = asyncio.Lock()

    async def start(self):
        try:
            saved = await self.store.async_load()
            if saved is not None:
                rows = saved["rows"]
                if not isinstance(rows, dict) or not isinstance(saved["groups"], list):
                    raise ValueError
                for uid, row in rows.items():
                    if (
                        not isinstance(uid, str)
                        or not isinstance(row, dict)
                        or row["kind"] not in (*KINDS, "smoke")
                        or not isinstance(row["hold"], bool)
                        or type(row.get("count", 1)) is not int
                        or row.get("count", 1) < 1
                        or not all(
                            isinstance(row[k], str)
                            for k in (
                                "source",
                                "name",
                                "started",
                                "seen",
                                "ended",
                                "identity",
                            )
                        )
                    ):
                        raise ValueError
                if not all(isinstance(item, str) for item in saved["groups"]):
                    raise ValueError
                self.groups = set(saved["groups"])
                self.rows = rows
                self.revision = int(saved["revision"])
        except Exception:
            self.error = True
            return
        self.running = True
        self.capture()

    def routes(self):
        return {
            g["id"]: g
            for g in [
                *self.panel.groups.groups,
                *self.panel.entry.options.get("hazard_groups", ()),
            ]
        }

    def capture(self):
        """Freeze each source's review policy at onset. Only a clear reading ends it."""
        if not self.running:
            return
        panel = self.panel
        routes = self.routes()
        stale = self.groups.difference(routes)
        changed = bool(stale)
        self.groups.difference_update(stale)
        smoke = {}
        active = {}
        for uid, row in self.rows.items():
            if row["ended"]:
                continue
            if row["kind"] == "smoke":
                smoke[row["source"]] = uid
            active[uid] = row
        now = dt_util.utcnow().isoformat()

        def add(uid, kind, source, name, started, identity=""):
            nonlocal changed
            hold = any(
                gid in self.groups
                and g.get("kind", "smoke") == kind
                and source in g.get("origins", g["members"])
                for gid, g in routes.items()
            )
            self.rows[uid] = dict(
                kind=kind,
                source=source,
                name=name,
                started=started,
                hold=hold,
                seen="",
                ended="",
                identity=identity,
            )
            changed = True

        def finish(uid, confirmed):
            nonlocal changed
            row = self.rows[uid]
            if confirmed and row["hold"]:
                row["ended"] = now
                # Bound repeated recoveries per detector while retaining their count.
                # A new active incident always gets a separate, unacknowledged ID.
                for old_id, old in list(self.rows.items()):
                    if (
                        old_id != uid
                        and old["ended"]
                        and old["source"] == row["source"]
                        and old["kind"] == row["kind"]
                        and old["identity"] == row["identity"]
                    ):
                        row["count"] = row.get("count", 1) + old.get("count", 1)
                        del self.rows[old_id]
            else:
                del self.rows[uid]
            changed = True

        for source, status in panel.runtime.source_statuses.items():
            uid = smoke.get(source)
            if not uid and status.name != "SMOKE_REPORTED":
                continue
            entity = er.async_get(panel.hass).async_get(source)
            identity = entity.id if entity else ""
            if uid and self.rows[uid]["identity"] != identity:
                if not identity:
                    active.pop(uid)
                    continue
                uid = None
            if uid:
                active.pop(uid)
                if status.name == "NO_SMOKE_REPORTED":
                    finish(uid, True)
            elif status.name == "SMOKE_REPORTED":
                name, area = panel.effects.source_label(source)
                add(uuid4().hex, "smoke", source, name or area or source, now, identity)

        for kind, engine in panel.hazards.items():
            for record in engine.rows:
                uid = record["id"]
                if record["status"] == "active":
                    if uid not in self.rows:
                        add(
                            uid,
                            kind,
                            record["source"],
                            record["name"],
                            record["started"],
                        )
                    active.pop(uid, None)
                elif uid in active:
                    active.pop(uid)
                    finish(uid, record["status"] == "cleared")
        # A removed input isn't proof of recovery.
        for uid in active:
            finish(uid, False)
        if changed:
            self.changed()

    def changed(self):
        self.revision += 1
        if not self.task or self.task.done():
            self.task = self.panel.hass.async_create_task(self.save())

    async def save(self):
        await asyncio.sleep(0)
        while True:
            revision = self.revision
            try:
                await self.store.async_save(
                    {
                        "revision": revision,
                        "groups": sorted(self.groups),
                        "rows": deepcopy(self.rows),
                    }
                )
            except Exception:
                self.error = True
                self.panel.hub.publish()
                return
            if self.error:
                self.error = False
                self.panel.hub.publish()
            if revision == self.revision:
                return

    async def apply(self, msg):
        async with self.lock:
            if not self.running or msg["revision"] != self.revision:
                raise ValueError("review_changed")
            op, uid = msg["operation"], msg["target"]
            if op in ("hold", "auto"):
                if uid not in self.routes() or (uid in self.groups) == (op == "hold"):
                    raise ValueError("review_changed")
                if op == "hold":
                    self.groups.add(uid)
                else:
                    self.groups.remove(uid)
            elif op == "retry" and self.error:
                pass
            else:
                row = self.rows.get(uid)
                if not row:
                    raise ValueError("review_changed")
                if op == "seen" and not row["ended"] and not row["seen"]:
                    row["seen"] = dt_util.utcnow().isoformat()
                elif op == "close" and row["ended"]:
                    del self.rows[uid]
                else:
                    raise ValueError("review_changed")
            self.changed()
            await self.task
            if self.error:
                raise ValueError("review_error")
            self.panel.hub.publish()

    def snapshot(self):
        items = []
        for uid, row in self.rows.items():
            source = row["source"]
            if row["kind"] == "smoke":
                state = self.panel.runtime.source_statuses.get(source)
                value = state.name if state else "MISSING"
                ids = [source] if not row["ended"] else []
            else:
                engine = self.panel.hazards[row["kind"]]
                value = engine.status.get(source, "unavailable")
                ids = engine.inputs.get(source, ()) if not row["ended"] else []
            readings = []
            for entity_id in ids:
                current = self.panel.hass.states.get(entity_id)
                readings.append(
                    {
                        "entity_id": entity_id,
                        "state": current.state if current else "unavailable",
                        "changed": current.last_changed.isoformat()
                        if current
                        else None,
                    }
                )
            items.append(
                {
                    "id": uid,
                    **{
                        k: row[k]
                        for k in (
                            "kind",
                            "name",
                            "source",
                            "started",
                            "ended",
                            "hold",
                            "seen",
                        )
                    },
                    "count": row.get("count", 1),
                    "value": value,
                    "readings": readings,
                }
            )
        return {
            "revision": self.revision,
            "groups": sorted(self.groups),
            "items": items,
            "error": self.error,
            "ready": self.running,
        }

    async def close(self):
        self.running = False
        if self.task:
            await self.task
