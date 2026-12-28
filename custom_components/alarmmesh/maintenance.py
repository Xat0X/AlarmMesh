"""Opt-in maintenance delivery. Never changes smoke, incidents or device states."""

import asyncio
import hashlib
import json
import re
from contextlib import suppress
from copy import deepcopy
from datetime import date, timedelta

from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, callback
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .automation import (
    AutomationError,
    recipients,
    send_notification,
    validate_notifications,
)
from .hazards import routed_phones
from .runtime import valid_source_ref
from .status import SourceStatus

KINDS = ("battery", "fault", "unavailable")
DELAYS = (5, 15, 30, 60, 120, 360, 720, 1440)
EXTRA = ("weekly", "phone_missing", "other_outage", "replacement")
MAX_NOTICES = 1024
DEFAULT = {
    "enabled": False,
    "recovery": False,
    "recipients": [],
    "battery": True,
    "fault": True,
    "unavailable": True,
    "delay": 15,
    **dict.fromkeys(EXTRA, False),
    "dates": {},
}
STATUSES = {"sending", "accepted", "failed", "blocked", "outcome_unknown"}
MAX_DEVICES = 256


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def valid_date(value):
    try:
        return (
            isinstance(value, str)
            and date.fromisoformat(value).isoformat() == value
            and "1970" <= value[:4] <= "2199"
        )
    except ValueError:
        return False


def validate_settings(value):
    if not isinstance(value, dict) or set(value) != set(DEFAULT):
        raise AutomationError("invalid_maintenance")
    validate_notifications({k: value[k] for k in ("enabled", "recovery", "recipients")})
    if (
        any(type(value[k]) is not bool for k in KINDS + EXTRA)
        or not isinstance(value["dates"], dict)
        or len(value["dates"]) > MAX_DEVICES
        or any(
            not isinstance(k, str)
            or not re.fullmatch("[a-f0-9]{64}", k)
            or not valid_date(v)
            for k, v in value["dates"].items()
        )
        or type(value["delay"]) is not int
        or value["delay"] not in DELAYS
    ):
        raise AutomationError("invalid_maintenance")
    if value["enabled"] and (
        not any(value[k] for k in KINDS + EXTRA)
        or value["replacement"]
        and not value["dates"]
        or not any(r["enabled"] for r in value["recipients"])
    ):
        raise AutomationError("invalid_maintenance")


def new_issue():
    return {"active": False, "baseline": False, "basis": [], "receipts": {}}


class Maintenance:
    """Bounded ledger per device/problem/recipient, one delivery task and timer."""

    def __init__(self, hass, entry, linking, publish):
        self.hass, self.entry, self.linking, self.publish = (
            hass,
            entry,
            linking,
            publish,
        )
        self.store = Store(
            hass, 1, f"alarmmesh.maintenance.{entry.entry_id}", atomic_writes=True
        )
        self.value, self.revision, self.records = deepcopy(DEFAULT), 0, {}
        self.lock = asyncio.Lock()
        self.closed, self.paused, self.fault = False, True, None
        self.task, self.cancel_timer = None, None
        self.since, self.samples = {}, {}
        self.notices, self.waiting, self.pending, self.next_checks = {}, {}, {}, []
        self.weekly_from = None
        self.dirty = False
        self.startup_unsubscribe = None

    @property
    def panel(self):
        return self.entry.runtime_data.panel

    def _payload(self, value=None, revision=None):
        weekly = self.weekly_from
        if value is not None:
            if not (value["enabled"] and value["weekly"]):
                weekly = None
            elif weekly is None:
                weekly = dt_util.utcnow()
        # Leave installations using only legacy options readable by beta.13.
        settings = deepcopy(self.value if value is None else value)
        if (
            not any(settings[k] for k in EXTRA)
            and not settings["dates"]
            and settings["delay"] <= 60
        ):
            return {
                "schema": 1,
                "revision": self.revision if revision is None else revision,
                "settings": {
                    k: v for k, v in settings.items() if k not in EXTRA and k != "dates"
                },
                "records": deepcopy(self.records),
            }
        return {
            "schema": 2,
            "weekly_from": weekly.isoformat() if weekly else None,
            "notices": deepcopy(self.notices),
            "revision": self.revision if revision is None else revision,
            "settings": settings,
            "records": deepcopy(self.records),
        }

    async def _persist(self):
        try:
            async with self.lock:
                await self.store.async_save(self._payload())
        except Exception:
            self.fault = "maintenance_storage_error"
            raise

    @staticmethod
    def _validate_issue(issue):
        if (
            not isinstance(issue, dict)
            or set(issue) != {"active", "baseline", "basis", "receipts"}
            or type(issue["active"]) is not bool
            or type(issue["baseline"]) is not bool
            or not isinstance(issue["basis"], list)
            or not set(issue["basis"]) <= {"percent", "binary"}
            or not isinstance(issue["receipts"], dict)
            or len(issue["receipts"]) > 20
        ):
            raise ValueError
        validate_notifications(
            {
                "enabled": False,
                "recovery": False,
                "recipients": [
                    {"service": service, "enabled": False}
                    for service in issue["receipts"]
                ],
            }
        )
        for receipt in issue["receipts"].values():
            if (
                not isinstance(receipt, dict)
                or not set(receipt) <= {"problem", "recovery"}
                or any(status not in STATUSES for status in receipt.values())
            ):
                raise ValueError
            for phase, status in receipt.items():
                if status == "sending":
                    receipt[phase] = "outcome_unknown"

    async def load(self):
        try:
            data = await self.store.async_load()
            if data is None:
                return
            if (
                isinstance(data, dict)
                and type(data.get("schema")) is int
                and data["schema"] == 1
            ):
                if set(data) != {"schema", "revision", "settings", "records"} or set(
                    data["settings"]
                ) != set(DEFAULT) - set(EXTRA) - {"dates"}:
                    raise ValueError
                data = {
                    **data,
                    "schema": 2,
                    "settings": {**deepcopy(DEFAULT), **data["settings"]},
                    "notices": {},
                    "weekly_from": None,
                }
            if (
                not isinstance(data, dict)
                or set(data)
                != {
                    "schema",
                    "revision",
                    "settings",
                    "records",
                    "weekly_from",
                    "notices",
                }
                or not isinstance(data["notices"], dict)
                or len(data["notices"]) > MAX_NOTICES
                or type(data["schema"]) is not int
                or data["schema"] != 2
                or type(data["revision"]) is not int
                or data["revision"] < 0
                or not isinstance(data["records"], dict)
                or len(data["records"]) > MAX_DEVICES
            ):
                raise ValueError
            validate_settings(data["settings"])
            for key, record in data["records"].items():
                if (
                    not isinstance(key, str)
                    or len(key) != 64
                    or not isinstance(record, dict)
                    or set(record) != {"identity", "sources", "issues"}
                    or not isinstance(record["identity"], str)
                    or len(record["identity"]) != 64
                    or not isinstance(record["sources"], list)
                    or not 1 <= len(record["sources"]) <= 256
                    or any(not valid_source_ref(s) for s in record["sources"])
                    or not isinstance(record["issues"], dict)
                    or set(record["issues"]) != set(KINDS)
                ):
                    raise ValueError
                for issue in record["issues"].values():
                    self._validate_issue(issue)
            for key, issue in data["notices"].items():
                if not re.fullmatch("[a-f0-9]{64}", key):
                    raise ValueError
                self._validate_issue(issue)
            when = data["weekly_from"]
            weekly = dt_util.parse_datetime(when) if when is not None else None
            if (when is not None and (not weekly or not weekly.tzinfo)) or bool(
                weekly
            ) != bool(data["settings"]["enabled"] and data["settings"]["weekly"]):
                raise ValueError
            self.weekly_from = weekly
            self.notices = data["notices"]
            self.value, self.revision, self.records = (
                data["settings"],
                data["revision"],
                data["records"],
            )
        except Exception:
            # This optional feature fails closed; never overwrite damaged storage
            # or prevent read-only smoke monitoring from loading.
            self.fault = "maintenance_storage_error"

    async def save(self, value, revision, confirmed):
        if self.closed or self.paused or self.fault:
            raise AutomationError(self.fault or "not_loaded")
        validate_settings(value)
        devices = self._detectors() if value["dates"] else {}
        if any(
            self.value["dates"].get(k) != v
            and (k not in devices or not devices[k].get("known", True))
            for k, v in value["dates"].items()
        ):
            raise AutomationError("invalid_maintenance")
        available = {r["service"] for r in recipients(self.hass)}
        old = {r["service"] for r in self.value["recipients"]}
        if any(r["service"] not in available | old for r in value["recipients"]):
            raise AutomationError("recipient_unavailable")
        if value["enabled"] and confirmed is not True:
            raise AutomationError("automation_confirmation_required")
        async with self.lock:
            if type(revision) is not int or revision != self.revision:
                raise AutomationError("conflict")
            payload = self._payload(value, self.revision + 1)
            await self.store.async_save(payload)
            self.weekly_from = (
                dt_util.parse_datetime(payload["weekly_from"])
                if payload.get("weekly_from")
                else None
            )
            old_delay = self.value["delay"]
            was_enabled = self.value["enabled"]
            self.value, self.revision = deepcopy(value), self.revision + 1
            if old_delay != value["delay"] or not was_enabled:
                self.since.clear()
                self.waiting.clear()
            if not value["enabled"]:
                self.waiting.clear()
                self.pending.clear()
                self.next_checks.clear()
        if not self.value["enabled"]:
            self.since.clear()
            if self.cancel_timer:
                self.cancel_timer()
                self.cancel_timer = None
            if self.task:
                task = self.task
                task.cancel()
                with suppress(asyncio.CancelledError):
                    await task
            await self._persist()
            self.publish()
            return
        self.changed()

    def _sample(self):
        cap = self.linking.capabilities
        samples, missing = {}, []
        for source in self.entry.runtime_data.source_entity_ids:
            entity, device, origin, model, vendor, _ = cap.metadata(source)
            if entity is None:
                missing.append(source)
                continue
            key = digest(
                [device.id if device else entity.id, entity.config_entry_id, origin]
            )
            row = samples.setdefault(
                key,
                {
                    "sources": [],
                    "identities": [],
                    "battery": [],
                    "fault": [],
                    "unavailable": [],
                    "verified": True,
                    "usable": True,
                },
            )
            row["sources"].append(source)
            row["identities"].append(
                [entity.id, entity.unique_id, entity.config_entry_id, model, vendor]
            )
            valid = not cap.source_identity_changed(source)
            row["verified"] &= valid
            row["usable"] &= self.entry.runtime_data.source_statuses.get(source) in {
                SourceStatus.SMOKE_REPORTED,
                SourceStatus.NO_SMOKE_REPORTED,
            }
            health = cap.details(source)["maintenance"]
            row["battery"].append(health)
            row["fault"].append(health["fault"])
            row["unavailable"].append(
                self.entry.runtime_data.source_statuses.get(source)
                not in {SourceStatus.SMOKE_REPORTED, SourceStatus.NO_SMOKE_REPORTED}
                if valid
                else None
            )
        for source in missing:
            old = next(
                (k for k, r in self.records.items() if source in r["sources"]),
                digest(["missing", source]),
            )
            row = samples.setdefault(
                old,
                {
                    "sources": [],
                    "identities": [],
                    "battery": [],
                    "fault": [],
                    "unavailable": [],
                    "verified": False,
                    "usable": False,
                },
            )
            row["sources"].append(source)
            row["unavailable"].append(True)
            row["verified"] = False
            row["usable"] = False
        for row in samples.values():
            row["identity"] = (
                digest(sorted(row.pop("identities"))) if row["verified"] else None
            )
        return samples

    def _condition(self, kind, sample, issue):
        if kind == "unavailable":
            return (
                True
                if True in sample["unavailable"]
                else False
                if sample["verified"]
                and sample["unavailable"]
                and all(v is False for v in sample["unavailable"])
                else None
            )
        if not sample["verified"] or not sample["usable"]:
            return None
        if kind == "fault":
            return (
                True
                if True in sample["fault"]
                else False
                if sample["fault"] and all(v is False for v in sample["fault"])
                else None
            )
        values = sample["battery"]
        percent = min(
            (v["battery_percent"] for v in values if v["battery_percent"] is not None),
            default=None,
        )
        binary = (
            True
            if any(v["battery_low"] is True for v in values)
            else False
            if values and all(v["battery_low"] is False for v in values)
            else None
        )
        evidence = {
            "percent": None if percent is None else percent <= 20,
            "binary": binary,
        }
        positives = [key for key, value in evidence.items() if value is True]
        if positives:
            issue["basis"] = sorted(set(issue["basis"]) | set(positives))
            return True
        basis = issue["basis"] or [
            key for key, value in evidence.items() if value is not None
        ]
        return False if basis and all(evidence[key] is False for key in basis) else None

    def _detectors(self):
        """Stable registry identities, never match replacement dates by label."""
        rows = {}
        runtime = self.entry.runtime_data
        for source in runtime.source_entity_ids:
            cap = self.linking.capabilities
            entity = cap.metadata(source)[0]
            if entity is None or cap.source_identity_changed(source):
                continue
            key = digest(["smoke", entity.id, entity.unique_id, entity.config_entry_id])
            state = self.hass.states.get(source)
            name = state.attributes.get("friendly_name") if state else None
            rows[key] = {
                "kind": "smoke",
                "name": str(name or source)[:160],
                "ref": source,
            }
        for kind, engine in self.panel.hazards.items():
            for ref in engine.keys:
                entity = engine.representative(ref)
                name, area = engine._label(ref, entity)
                rows[digest([kind, ref])] = {
                    "kind": kind,
                    "name": str(name or (entity.entity_id if entity else kind))[:160],
                    "area": area,
                    "ref": ref,
                    "known": entity is not None,
                }
        return rows

    def _missing_phones(self):
        available = {r["service"] for r in recipients(self.hass)}
        chosen = {r["service"] for r in self.value["recipients"] if r["enabled"]}
        smoke = self.panel.effects.settings.value
        if smoke["enabled"] and self.entry.runtime_data.source_entity_ids:
            chosen.update(r["service"] for r in smoke["recipients"] if r["enabled"])
        for kind, engine in self.panel.hazards.items():
            for ref in engine.keys:
                chosen.update(routed_phones(self.entry.options, kind, ref))
        return chosen - available

    def _calendar(self):
        now = dt_util.now()
        monday = now.date() - timedelta(days=now.weekday())
        slot = now.replace(hour=9, minute=0, second=0, microsecond=0) - timedelta(
            days=now.weekday()
        )
        return now, monday, slot

    def _plan(self):
        """Reconcile delivery receipts before evaluating timers."""
        self.next_checks = []
        self.pending = {}
        cfg = self.value
        if not any(cfg[k] for k in EXTRA):
            self.waiting.clear()
            self.notices.clear()
            return
        now, monday, slot = self._calendar()
        utc = dt_util.utcnow()
        next_waiting = {}
        events = {}

        def observe(kind, token, active, label, delayed=False, recover=False):
            key = digest([kind, token])
            prior = self.notices.get(key)
            if not active and not (prior and prior["receipts"] and recover):
                return
            issue = prior or new_issue()
            if active and not issue["active"]:
                issue = new_issue()
            issue["active"] = active
            if active:
                issue["baseline"] = False
            if len(events) >= MAX_NOTICES:
                self.fault = "maintenance_source_limit"
                return
            events[key] = issue
            if active and delayed:
                start = self.waiting.get(key, utc)
                next_waiting[key] = start
                due = start + timedelta(minutes=cfg["delay"])
                if due > utc:
                    self.next_checks.append(due)
                    return
            self.pending[key] = (kind, label)

        if cfg["weekly"]:
            due = slot if now < slot else slot + timedelta(days=7)
            self.next_checks.append(dt_util.as_utc(due))
            if (
                now >= slot
                and now.date() == monday
                and self.weekly_from
                and dt_util.as_utc(slot) >= self.weekly_from
            ):
                observe("weekly", monday.isoformat(), True, "")
        if cfg["phone_missing"]:
            for service in sorted(self._missing_phones()):
                observe("phone_missing", service, True, service, delayed=True)
        if cfg["other_outage"] or cfg["replacement"]:
            rows = self._detectors()
            for token, row in rows.items():
                if row["kind"] != "smoke" and cfg["other_outage"]:
                    status = self.panel.hazards[row["kind"]].status.get(row["ref"])
                    observe(
                        "other_outage",
                        token,
                        status not in ("on", "off"),
                        row["name"],
                        delayed=True,
                        recover=True,
                    )
                date_text = cfg["dates"].get(token)
                if cfg["replacement"] and date_text and row.get("known", True):
                    due_date = date.fromisoformat(date_text)
                    if (due_date - now.date()).days <= 30:
                        observe(
                            "replacement",
                            [token, date_text],
                            True,
                            (row["name"], date_text),
                        )
            if cfg["replacement"] and cfg["dates"]:
                self.next_checks.append(
                    dt_util.as_utc(
                        now.replace(hour=0, minute=0, second=0, microsecond=0)
                        + timedelta(days=1)
                    )
                )
        self.notices = events
        self.waiting = next_waiting

    def _summary(self, nl):
        statuses = list(self.entry.runtime_data.source_statuses.values())
        others = [
            engine.status.get(ref)
            for engine in self.panel.hazards.values()
            for ref in engine.keys
        ]
        missing = sum(
            s not in {SourceStatus.NO_SMOKE_REPORTED, SourceStatus.SMOKE_REPORTED}
            for s in statuses
        )
        missing += sum(s not in ("on", "off") for s in others)
        issues = [r["issues"] for r in self.records.values()]
        battery = sum(r["battery"]["active"] for r in issues)
        fault = sum(r["fault"]["active"] for r in issues)
        phones = len(self._missing_phones())
        total = len(statuses) + len(others)
        if nl:
            return (
                f"Weekoverzicht · {total} melders. "
                f"Zonder bruikbare status: {missing}. Lage batterij: {battery}. "
                f"Storingen: {fault}. Ontbrekende telefoonroutes: {phones}."
            )
        return (
            f"Weekly summary · {total} detectors. "
            f"No usable state: {missing}. Low battery: {battery}. "
            f"Faults: {fault}. Missing phone routes: {phones}."
        )

    def _notice_text(self, kind, label, phase, nl):
        if kind == "weekly":
            return self._summary(nl)
        private = self.entry.options.get("private_alerts", False)
        if kind == "replacement":
            name, when = label
            title = ("Melder" if nl else "Detector") if private else name
            return (
                f"{title} · "
                + (
                    "Ingestelde vervangingsdatum"
                    if nl
                    else "Scheduled replacement date"
                )
                + f" {when}."
            )
        if kind == "phone_missing":
            return (
                "Telefoonroute ontbreekt in Home Assistant."
                if nl
                else "Phone route missing in Home Assistant."
            ) + ("" if private else " " + label.removeprefix("mobile_app_"))
        prefix = "" if private else f"{label} · "
        if phase == "recovery":
            return prefix + (
                "Home Assistant meldt weer een bruikbare status."
                if nl
                else "Home Assistant reports a usable state again."
            )
        return prefix + (
            "Geen bruikbare status in Home Assistant."
            if nl
            else "No usable state in Home Assistant."
        )

    def _observe(self, startup=False):
        self.samples = self._sample()
        if len(self.samples) > MAX_DEVICES:
            self.fault = "maintenance_source_limit"
            return
        self.records = {k: r for k, r in self.records.items() if k in self.samples}
        now = dt_util.utcnow()
        for key, sample in self.samples.items():
            record = self.records.get(key)
            if (
                record is None
                or sample["identity"] is not None
                and record["identity"] != sample["identity"]
            ):
                # A replacement starts a new identity, never recovery of the old one.
                record = {
                    "identity": sample["identity"]
                    or digest(["missing", sample["sources"]]),
                    "sources": sample["sources"],
                    "issues": {kind: new_issue() for kind in KINDS},
                }
                self.records[key] = record
            record["sources"] = sample["sources"]
            for kind, issue in record["issues"].items():
                probe = deepcopy(issue)
                if not issue["active"]:
                    probe["basis"] = []
                value = self._condition(kind, sample, probe)
                if value is True and not issue["active"]:
                    basis = probe["basis"]
                    issue = new_issue()
                    issue.update(
                        active=True,
                        baseline=startup and kind != "unavailable",
                        basis=basis,
                    )
                    record["issues"][kind] = issue
                elif value is False and issue["active"]:
                    issue["active"] = False
                    issue["baseline"] = startup
                elif value is True:
                    issue["basis"] = probe["basis"]
                if startup and value is True and kind != "unavailable":
                    issue["baseline"] = True
                if kind == "unavailable":
                    if value is True:
                        self.since.setdefault(key, now)
                    else:
                        self.since.pop(key, None)
        self.since = {k: v for k, v in self.since.items() if k in self.samples}

    def start(self):
        if (
            self.value["enabled"]
            and not self.fault
            and self.hass.state is not CoreState.running
        ):
            self.startup_unsubscribe = self.hass.bus.async_listen_once(
                EVENT_HOMEASSISTANT_STARTED, self._started
            )
            return
        self._started()

    @callback
    def _started(self, *_args):
        self.startup_unsubscribe = None
        if self.closed:
            return
        self.paused = False
        if self.value["enabled"] and not self.fault:
            self._observe(startup=True)
            # Ignore a recovery that happened while HA was stopped.
            for issue in self.notices.values():
                if issue["active"]:
                    issue["baseline"] = True
        self.changed()

    @callback
    def changed(self, *_args):
        if self.closed or self.paused or self.fault or not self.value["enabled"]:
            return
        self._observe()
        if self.fault:
            return
        self._plan()
        self.dirty = True
        if self.task is None or self.task.done():
            task = self.entry.async_create_background_task(
                self.hass, self._run(), "AlarmMesh maintenance"
            )
            self.task = None if task.done() else task

    def _smoke(self):
        return (
            bool(self.linking.active)
            or any(
                "on" in engine.status.values()
                or any(row["status"] == "active" for row in engine.rows)
                for engine in self.panel.hazards.values()
            )
            or SourceStatus.SMOKE_REPORTED
            in self.entry.runtime_data.source_statuses.values()
        )

    def _allowed(self, key, kind, issue, target, phase):
        if (
            self.closed
            or self.paused
            or self.linking._paused
            or self.fault
            or self._smoke()
            or not self.value["enabled"]
            or not self.value[kind]
            or not any(
                r["service"] == target and r["enabled"]
                for r in self.value["recipients"]
            )
        ):
            return False
        if kind in EXTRA:
            return (
                self.notices.get(key) is issue
                and self.pending.get(key, (None,))[0] == kind
                and issue["active"] == (phase == "problem")
                and (
                    phase == "problem"
                    or (self.value["recovery"] and not issue["baseline"])
                )
                and target in {r["service"] for r in recipients(self.hass)}
            )
        record = self.records.get(key)
        sample = self._sample().get(key)
        if (
            not record
            or record["issues"][kind] is not issue
            or not sample
            or sample["identity"] is not None
            and sample["identity"] != record["identity"]
        ):
            return False
        condition = self._condition(kind, sample, deepcopy(issue))
        if phase == "recovery":
            return (
                self.value["recovery"]
                and not issue["baseline"]
                and not issue["active"]
                and condition is False
            )
        return (
            issue["active"]
            and not issue["baseline"]
            and condition is True
            and (
                kind != "unavailable"
                or key in self.since
                and dt_util.utcnow()
                >= self.since[key] + timedelta(minutes=self.value["delay"])
            )
        )

    def message(self, record, kind, phase):
        nl = self.hass.config.language.startswith("nl")
        if kind in EXTRA:
            return {
                "title": "AlarmMesh · " + ("Onderhoud" if nl else "Maintenance"),
                "message": self._notice_text(kind, record, phase, nl),
                "data": {
                    "url": "/alarmmesh?view=maintenance",
                    "clickAction": "/alarmmesh?view=maintenance",
                },
            }
        source = record["sources"][0]
        state = self.hass.states.get(source)
        name = state.attributes.get("friendly_name", source) if state else source
        name = (
            ("Melder" if nl else "Detector")
            if self.entry.options.get("private_alerts")
            else str(name)[:160]
        )
        label = {
            "battery": "Lage batterij" if nl else "Low battery",
            "fault": "Apparaatstoring" if nl else "Device problem",
            "unavailable": "Broninformatie onbeschikbaar"
            if nl
            else "Source information unavailable",
        }[kind]
        return {
            "title": "AlarmMesh · " + ("Onderhoud" if nl else "Maintenance"),
            "message": f"{name}: {label}. "
            + (
                (
                    "Herstel van de beschikbare waarde gemeld. "
                    if nl
                    else "Available value reports recovery. "
                )
                if phase == "recovery"
                else ""
            )
            + (
                "Geen rookmelding of gezondheidsbewijs. Bezorging niet bevestigd."
                if nl
                else "Not smoke or health proof. Phone delivery is unconfirmed."
            ),
            "data": {
                "url": "/alarmmesh?view=maintenance",
                "clickAction": "/alarmmesh?view=maintenance",
            },
        }

    async def _deliver(self, key, kind, issue, target, phase):
        if not self._allowed(key, kind, issue, target, phase):
            return
        receipt = issue["receipts"].setdefault(target, {})
        if phase in receipt:
            return
        if len(issue["receipts"]) > 20:
            issue["receipts"].pop(target, None)
            return
        receipt[phase] = "sending"
        await self._persist()
        self.publish()  # Observe the persisted request separately from its outcome.
        if not self._allowed(key, kind, issue, target, phase):
            receipt[phase] = "blocked"
            await self._persist()
            return
        try:
            # Separate single-worker lane reserves all incident executor slots.
            async with asyncio.timeout(10):
                await send_notification(
                    self.hass,
                    target,
                    self.message(
                        self.pending[key][1] if kind in EXTRA else self.records[key],
                        kind,
                        phase,
                    ),
                )
        except asyncio.CancelledError:
            receipt[phase] = "outcome_unknown"
            self.publish()
            raise
        except Exception:
            receipt[phase] = "failed"
        else:
            receipt[phase] = "accepted"
        await self._persist()

    def _schedule(self):
        if self.cancel_timer:
            self.cancel_timer()
            self.cancel_timer = None
        if (
            self.closed
            or self.paused
            or self.fault
            or not self.value["enabled"]
            or self._smoke()
        ):
            return
        now = dt_util.utcnow()
        due = [
            start + timedelta(minutes=self.value["delay"])
            for key, start in self.since.items()
            if self.value["unavailable"]
            and start + timedelta(minutes=self.value["delay"]) > now
            and self.records[key]["issues"]["unavailable"]["active"]
        ]
        due.extend(self.next_checks)
        if due:
            self.cancel_timer = async_call_later(
                self.hass, max(0.1, (min(due) - now).total_seconds()), self.changed
            )

    async def _run(self):
        try:
            while self.dirty and not self.closed and not self.paused and not self.fault:
                self.dirty = False
                await self._persist()
                for key, record in tuple(self.records.items()):
                    for kind, issue in tuple(record["issues"].items()):
                        phase = "problem" if issue["active"] else "recovery"
                        for recipient in self.value["recipients"]:
                            if (
                                phase == "recovery"
                                and issue["receipts"]
                                .get(recipient["service"], {})
                                .get("problem")
                                != "accepted"
                            ):
                                continue
                            await self._deliver(
                                key, kind, issue, recipient["service"], phase
                            )
                for key, (kind, _) in tuple(self.pending.items()):
                    issue = self.notices.get(key)
                    if not issue:
                        continue
                    phase = "problem" if issue["active"] else "recovery"
                    for recipient in self.value["recipients"]:
                        target = recipient["service"]
                        if (
                            phase == "recovery"
                            and issue["receipts"].get(target, {}).get("problem")
                            != "accepted"
                        ):
                            continue
                        await self._deliver(key, kind, issue, target, phase)
                self.publish()
        except asyncio.CancelledError:
            raise
        except Exception:
            self.fault = "maintenance_storage_error"
            self.publish()
        finally:
            self.task = None
            self._schedule()

    def snapshot(self):
        rows = []
        for key, record in self.records.items():
            for kind, issue in record["issues"].items():
                if not issue["active"] and not issue["receipts"]:
                    continue
                reason = (
                    "disabled"
                    if not self.value["enabled"] or not self.value[kind]
                    else "maintenance_baseline"
                    if issue["baseline"]
                    else "maintenance_smoke_priority"
                    if self._smoke()
                    else "maintenance_waiting"
                    if kind == "unavailable"
                    and key in self.since
                    and dt_util.utcnow()
                    < self.since[key] + timedelta(minutes=self.value["delay"])
                    else "maintenance_current"
                )
                sample = self.samples.get(key)
                condition = (
                    self._condition(kind, sample, deepcopy(issue)) if sample else None
                )
                if issue["baseline"] and not issue["active"]:
                    reason = "maintenance_startup_recovery"
                if self.startup_unsubscribe:
                    reason = "maintenance_starting"
                elif self.paused:
                    reason = "execution_paused"
                elif condition is None and reason == "maintenance_current":
                    reason = "maintenance_unknown"
                elif len(issue["receipts"]) >= 20 and any(
                    r["enabled"] and r["service"] not in issue["receipts"]
                    for r in self.value["recipients"]
                ):
                    reason = "maintenance_recipient_limit"
                elif (
                    not issue["active"]
                    and not self.value["recovery"]
                    and reason == "maintenance_current"
                ):
                    reason = "maintenance_recovery_off"
                rows.append(
                    {
                        "sources": record["sources"],
                        "kind": kind,
                        "active": issue["active"],
                        "reason": reason,
                        "receipts": deepcopy(issue["receipts"]),
                    }
                )
        available = {r["service"] for r in recipients(self.hass)}
        return {
            "settings": {**deepcopy(self.value), "revision": self.revision},
            "issues": rows,
            "devices": self._detectors(),
            "missing_routes": sorted(self._missing_phones()),
            "today": dt_util.now().date().isoformat(),
            "notices": [
                {
                    "kind": kind,
                    "label": label,
                    "active": self.notices[key]["active"],
                    "receipts": deepcopy(self.notices[key]["receipts"]),
                }
                for key, (kind, label) in self.pending.items()
                if key in self.notices
            ],
            "missing_recipients": [
                r["service"]
                for r in self.value["recipients"]
                if r["service"] not in available
            ],
            "error": self.fault,
            "paused": self.paused,
        }

    async def pause(self):
        self.paused = True
        if self.startup_unsubscribe:
            self.startup_unsubscribe()
            self.startup_unsubscribe = None
        if self.cancel_timer:
            self.cancel_timer()
            self.cancel_timer = None
        if self.task:
            task = self.task
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        if self.records and not self.fault:
            await self._persist()

    async def close(self):
        self.closed = True
        await self.pause()
