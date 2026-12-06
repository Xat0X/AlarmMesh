"""Voluntary local observations with an allowlisted share preview."""

import asyncio
import hashlib
import json
import re
from datetime import datetime
from uuid import UUID

from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .automation import AutomationError
from .catalog import CATALOG
from .diagnostics import PROVIDERS, version
from .hazard_profiles import PROFILES
from .hazards import KINDS, mqtt_profile

FEATURES = {
    *(f"{k}_{phase}" for k in KINDS for phase in ("alarm", "clear")),
    "smoke_alarm",
    "smoke_clear",
    "co_alarm",
    "co_clear",
    "water_alarm",
    "water_clear",
    "linked_start",
    "linked_stop",
    "self_test",
}
RESULTS = {"worked", "partial", "failed", "untested"}
READINGS = {"not_checked", "as_expected", "different", "no_feedback"}
MODELS = (
    {
        entry["model"]
        for entry in [*CATALOG["entries"], *CATALOG.get("matter_entries", [])]
    }
    | {row[1] for row in PROFILES}
    | {"unknown"}
)
SETTINGS = {"unspecified", "physical_device", "simulator"}
MAX_REPORTS = 500


def report_context(panel, kind, ref):
    """Resolve current source and local identity independently of the submitted form."""
    registry = er.async_get(panel.hass)
    entity = registry.async_get(ref)
    capabilities = panel.linking.capabilities
    if kind == "smoke":
        if (
            not entity
            or entity.disabled_by
            or ref not in panel.runtime.source_entity_ids
            or entity.entity_id != ref
            or capabilities.source_identity_changed(ref)
        ):
            raise AutomationError("report_source")
        _, _, provider, _, _, catalog = capabilities.metadata(ref)
        model = catalog["model"] if catalog else "unknown"
        features = ["smoke_alarm", "smoke_clear"]
        controls = capabilities.describe(ref)["controls"]
        if controls:
            features.append("linked_start")
        if any(control["safe_stop"] for control in controls):
            features.append("linked_stop")
        if panel.selftests.describe(ref)["available"]:
            features.append("self_test")
    elif kind in KINDS:
        engine = panel.hazards[kind]
        entity = engine.representative(ref)
        if ref not in engine.keys or not engine.matches(panel.hass, entity):
            raise AutomationError("report_source")
        profile = mqtt_profile(panel.hass, entity, kind)
        model = profile[1] if profile else "unknown"
        provider = "zigbee2mqtt" if profile else entity.platform
        features = [kind + "_alarm", kind + "_clear"]
    else:
        raise AutomationError("report_source")
    identity = hashlib.sha256(
        json.dumps(
            [
                kind,
                ref if ref.startswith("pair:") else entity.id,
                kind if ref.startswith("pair:") else entity.unique_id,
                entity.platform,
                entity.config_entry_id,
                entity.device_id,
            ]
        ).encode()
    ).hexdigest()
    profile = {
        "format": 1,
        "hazard": kind,
        "model": model,
        "provider": provider if provider in PROVIDERS else "unknown",
        "alarmmesh_version": version(panel.integration_version),
        "evidence": "user_report",
    }
    return identity, profile, features


class DeviceReports:
    def __init__(self, hass, entry_id):
        self.store = Store(
            hass, 1, f"alarmmesh.device_reports.{entry_id}", atomic_writes=True
        )
        self.rows = []
        self.lock = asyncio.Lock()
        self.damaged = False
        self.closed = False

    async def load(self):
        try:
            data = await self.store.async_load()
            if data is None:
                return
            if not isinstance(data, list) or len(data) > MAX_REPORTS:
                raise ValueError
            ids = set()
            for row in data:
                if (
                    set(row) != {"id", "identity", "created", "share"}
                    or UUID(row["id"]).hex != row["id"]
                    or row["id"] in ids
                ):
                    raise ValueError
                ids.add(row["id"])
                if (
                    not re.fullmatch("[a-f0-9]{64}", row["identity"])
                    or not datetime.fromisoformat(row["created"]).tzinfo
                ):
                    raise ValueError
                share = row["share"]
                if (
                    set(share)
                    != {
                        "format",
                        "hazard",
                        "model",
                        "provider",
                        "alarmmesh_version",
                        "evidence",
                        "feature",
                        "result",
                        "reading",
                        "test_setting",
                    }
                    or type(share["format"]) is not int
                    or share["format"] != 1
                    or share["evidence"] != "user_report"
                    or share["hazard"] not in {"smoke", *KINDS}
                    or share["model"] not in MODELS
                    or share["provider"] not in PROVIDERS | {"unknown"}
                    or version(share["alarmmesh_version"]) != share["alarmmesh_version"]
                    or share["feature"] not in FEATURES
                    or share["result"] not in RESULTS
                    or share["reading"] not in READINGS
                    or share["test_setting"] not in SETTINGS
                ):
                    raise ValueError
            self.rows = data
        except Exception:
            self.damaged = True

    async def request(self, panel, msg):
        async with self.lock:
            if self.closed or panel.hub.controller is not panel:
                raise AutomationError("not_loaded")
            if self.damaged:
                raise AutomationError("report_storage")
            identity, profile, features = report_context(
                panel, msg["kind"], msg["source"]
            )
            context = hashlib.sha256(
                json.dumps([identity, profile, features]).encode()
            ).hexdigest()
            op = msg["operation"]
            if op != "read":
                if msg.get("identity") != identity or not msg.get("report_id"):
                    raise AutomationError("report_source")
                prior = next(
                    (r for r in self.rows if r["id"] == msg["report_id"]), None
                )
                if prior and prior["identity"] != identity:
                    raise AutomationError("report_conflict")
                if op == "save":
                    if (
                        msg.get("context") != context
                        or msg.get("feature") not in features
                        or msg.get("result") not in RESULTS
                        or msg.get("reading") not in READINGS
                        or msg.get("test_setting") not in SETTINGS
                    ):
                        raise AutomationError("report_changed")
                    share = dict(
                        profile,
                        feature=msg["feature"],
                        result=msg["result"],
                        reading=msg["reading"],
                        test_setting=msg["test_setting"],
                    )
                    if prior and prior["share"] != share:
                        raise AutomationError("report_conflict")
                    if not prior:
                        if len(self.rows) >= MAX_REPORTS:
                            raise AutomationError("report_full")
                        await self._save(
                            [
                                *self.rows,
                                {
                                    "identity": identity,
                                    "id": msg["report_id"],
                                    "created": dt_util.utcnow().isoformat(),
                                    "share": share,
                                },
                            ]
                        )
                elif prior:
                    await self._save([r for r in self.rows if r["id"] != prior["id"]])
            return {
                "identity": identity,
                "context": context,
                "profile": profile,
                "features": features,
                "reports": [
                    {k: r[k] for k in ("id", "created", "share")}
                    for r in reversed(self.rows)
                    if r["identity"] == identity
                ],
            }

    async def _save(self, rows):
        await self.store.async_save(rows)
        self.rows = rows

    async def close(self):
        self.closed = True
        async with self.lock:
            pass
