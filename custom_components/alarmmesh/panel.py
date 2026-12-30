"""Authenticated push presentation, HA registry metadata and panel lifecycle."""

import json
import re
from collections.abc import Callable
from copy import deepcopy
from pathlib import Path
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import (
    EVENT_SERVICE_REGISTERED,
    EVENT_SERVICE_REMOVED,
    __version__,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers.event import async_track_state_change_event

from .activity import Activity
from .alert_texts import AlertTexts, normalize_text
from .automation import MAX_RECIPIENTS, AutomationError, recipients
from .capabilities import Capabilities
from .carbon_monoxide import (
    CarbonMonoxideIncidents,
    ProfileIncidents,
    WaterLeakIncidents,
)
from .care import CareJournal
from .catalog import CATALOG
from .climate import IndoorClimate
from .climate_history import PERIODS, history_for
from .device_reports import FEATURES, READINGS, RESULTS, SETTINGS, DeviceReports
from .diagnostics import support_report
from .effects import IncidentEffects
from .groups import GroupError, GroupStore
from .hazard_profiles import PROFILES, REVISION
from .hazards import (
    DEFAULT_URGENT,
    KINDS,
    PHONES,
    SNAPSHOT_KEYS,
    SOURCES,
    dashboard_path,
    fk_addresses,
    fk_device,
    fk_diagnostics,
    valve_choices,
)
from .incident_review import IncidentReview
from .incident_view import phone_incident
from .linking_runtime import LinkingRuntime
from .maintenance import Maintenance
from .matter import MatterSources
from .notification_profiles import check_profile, inherited_profile, sound_matches_kind
from .phone_evidence import PhoneEvidence
from .preview import (
    alarm_settings,
    group_preview,
    hazard_route,
    source_preview,
    whole_home_preview,
)
from .recovery import recover_groups, recovery_plan
from .reminders import Reminders
from .runtime import (
    AlarmMeshConfigEntry,
    incompatible_smoke_source,
    source_status_from_state,
)
from .self_test import SelfTests
from .status import SourceStatus, StatusResult, evaluate_status
from .zwave import invalid_source as invalid_zwave_source

DATA_HUB = "alarmmesh_panel"
ASSET_URL = "/alarmmesh-assets"


def result_dict(result: StatusResult) -> dict:
    """Expose stable semantic names; the browser never evaluates smoke."""
    return {
        "smoke": result.smoke_status.name,
        "availability": result.source_availability.name,
    }


def configuration_review(
    sources: list[dict], groups: list[dict], automation: dict
) -> dict:
    """Derive guidance from current validated metadata; never persist progress."""
    issues = []

    def issue(code, *, source=None, group=None, target=None, phase=None):
        issues.append(
            {
                "code": code,
                "source": source,
                "group": group,
                "target": target,
                "phase": phase,
            }
        )

    if not sources:
        issue("setupNoSources")
    for source in sources:
        if source["identity_changed"]:
            issue("source_identity_changed", source=source["entity_id"])
        if source["status"] not in {"SMOKE_REPORTED", "NO_SMOKE_REPORTED"}:
            issue("checkSourceUnavailable", source=source["entity_id"])
        if not source["area_id"]:
            issue("noRoom", source=source["entity_id"])
    for group in groups:
        for source in group["unselected"]:
            issue("storedSourceMissing", source=source, group=group["id"])
        for row in group["binding_checks"]:
            if not row["valid"]:
                issue(
                    row["reason"],
                    source=row["source"],
                    group=group["id"],
                    target=row["target"],
                )
        for row in group["script_checks"]:
            if not row["valid"]:
                issue(
                    "script_changed",
                    group=group["id"],
                    target=row["entity_id"],
                    phase=row["phase"],
                )
    for target in automation["missing_recipients"]:
        issue("recipient_unavailable", target=target)
    if automation["error"]:
        issue(automation["error"])
    bindings = [row for group in groups for row in group["binding_checks"]]
    actions = [row for group in groups for row in group["script_checks"]]
    enabled_linking = any(group["linking"]["enabled"] for group in groups)
    enabled_actions = any(group.get("actions", {}).get("enabled") for group in groups)
    notifications = automation["settings"]
    steps = [
        (
            "sources",
            "configured"
            if sources
            and all(
                s["status"] in {"SMOKE_REPORTED", "NO_SMOKE_REPORTED"}
                and not s["identity_changed"]
                for s in sources
            )
            else "needs_attention",
            len(sources),
        ),
        (
            "rooms",
            "configured"
            if sources and all(s["area_id"] for s in sources)
            else "needs_attention",
            sum(bool(s["area_id"]) for s in sources),
        ),
        (
            "groups",
            "needs_attention"
            if any(
                g["unselected"]
                or (g["linking"]["enabled"] or g.get("actions", {}).get("enabled"))
                and not g.get("origins", g["members"])
                for g in groups
            )
            else "configured"
            if groups
            else "disabled",
            len(groups),
        ),
        (
            "sounders",
            "needs_attention"
            if any(
                g["linking"]["enabled"]
                and any(not r["valid"] for r in g["binding_checks"])
                for g in groups
            )
            else "configured"
            if enabled_linking
            else "disabled"
            if bindings
            or any(s["capability"]["status"] != "detection_only" for s in sources)
            else "not_supported",
            len(bindings),
        ),
        (
            "notifications",
            "needs_attention"
            if notifications["enabled"]
            and any(
                r["enabled"] and r["service"] in automation["missing_recipients"]
                for r in notifications["recipients"]
            )
            else "configured"
            if notifications["enabled"]
            else "disabled",
            len(notifications["recipients"]),
        ),
        (
            "scripts",
            "needs_attention"
            if enabled_actions and any(not r["valid"] for r in actions if r["enabled"])
            else "configured"
            if enabled_actions
            else "disabled",
            len(actions),
        ),
        ("check", "needs_attention" if issues else "configured", len(issues)),
    ]
    return {
        "steps": [
            {"id": key, "status": status, "count": count}
            for key, status, count in steps
        ],
        "issues": issues,
    }


class PanelHub:
    """One HA-process transport; subscribers survive entry reload, not stale data."""

    def __init__(self) -> None:
        self.controller: PanelController | None = None
        self.listeners: set[Callable] = set()
        self._publishing = False
        self._admin_view: dict | None = None

    @callback
    def publish(self, *_args) -> None:
        if self.controller is not None:
            self.controller.activity.capture(self.controller)
            self.controller.followup.capture()
        # Multiple tabs share one read during this synchronous broadcast only.
        # Phone incident listeners still compute their own permission-filtered view.
        previous = self._publishing
        self._publishing = True
        self._admin_view = None
        try:
            for listener in tuple(self.listeners):
                listener()
        finally:
            self._admin_view = None
            self._publishing = previous

    def admin_view(self) -> dict:
        if not self._publishing:
            return self.snapshot()
        if self._admin_view is None:
            self._admin_view = self.snapshot()
        return self._admin_view

    def snapshot(self) -> dict:
        if self.controller is None:
            return {"available": False}
        return self.controller.snapshot()


class PanelController:
    """Entry-owned view of the same runtime, plus organizational group storage."""

    def __init__(self, hass: HomeAssistant, entry: AlarmMeshConfigEntry, hub: PanelHub):
        self.hass, self.entry, self.hub = hass, entry, hub
        self.runtime = entry.runtime_data
        self.groups = GroupStore(hass, entry.entry_id)
        self.matter_sources = MatterSources(hass, entry)
        self.activity = Activity(hass, entry, hub.publish)
        self.linking = LinkingRuntime(
            hass, entry, self.groups, hub.publish, self.activity.sounder_event
        )
        self.effects = IncidentEffects(
            hass, entry, self.linking, self.groups, hub.publish
        )
        self.co = CarbonMonoxideIncidents(hass, entry, self.effects, hub.publish)
        self.water = WaterLeakIncidents(hass, entry, self.effects, hub.publish)
        self.hazards = {
            "co": self.co,
            "water": self.water,
            **{
                kind: ProfileIncidents(hass, entry, self.effects, hub.publish, kind)
                for kind in KINDS[2:]
            },
        }
        heat = self.hazards["heat"]
        self.linking.heat = heat
        heat.sound_changed = self.linking.changed
        heat.is_feedback = self.linking.is_feedback
        self.groups.heat_targets = lambda: set(heat.watched)
        self.selftests = SelfTests(hass, entry, self.linking, hub.publish)
        self.maintenance = Maintenance(hass, entry, self.linking, hub.publish)
        for kind, engine in self.hazards.items():
            if kind != "heat":
                engine.sound_changed = self.maintenance.changed
        self.effects.record_activity = self.activity.record
        self.device_reports = DeviceReports(hass, entry.entry_id)
        self.climate = IndoorClimate(self)
        self.alert_texts = AlertTexts(hass, entry.entry_id)
        self.effects.alert_text = lambda kind, ref: self.alert_texts.text(
            self, kind, ref
        )
        self.care = CareJournal(hass, entry)
        self.phone_evidence = PhoneEvidence(hass, entry, self.effects, hub.publish)
        self.effects.phone_evidence = self.phone_evidence
        self.reminders = Reminders(
            hass, entry, self.linking, hub.publish, self.activity
        )
        self.followup = IncidentReview(self)
        self.integration_version = "unknown"
        self.linking.effects_changed = self._outputs_changed
        self.linking.independent_test_source = self.selftests.independent_source
        self.unsubscribers: list[Callable] = []
        self.script_unsubscribe = None
        self.frankever = []
        self.valve_candidates = None

    async def async_start(self) -> None:
        self.integration_version = await self.hass.async_add_executor_job(
            lambda: json.loads((Path(__file__).parent / "manifest.json").read_text())[
                "version"
            ]
        )
        await self.groups.async_load()
        await self.matter_sources.load()
        await self.effects.load()
        await self.selftests.load()
        await self.maintenance.load()
        await self.activity.load()
        await self.care.load()
        await self.device_reports.load()
        await self.alert_texts.load()
        await self.climate.load()
        await self.phone_evidence.load()
        await self.reminders.load()
        self.unsubscribers.append(self.runtime.async_add_observer(self.hub.publish))
        for event in (
            er.EVENT_ENTITY_REGISTRY_UPDATED,
            dr.EVENT_DEVICE_REGISTRY_UPDATED,
            ar.EVENT_AREA_REGISTRY_UPDATED,
            EVENT_SERVICE_REGISTERED,
            EVENT_SERVICE_REMOVED,
        ):
            self.unsubscribers.append(
                self.hass.bus.async_listen(event, self._registry_changed)
            )
        self.unsubscribers.append(
            self.hass.bus.async_listen(
                fr.EVENT_FLOOR_REGISTRY_UPDATED, self.hub.publish
            )
        )
        await panel_custom.async_register_panel(
            self.hass,
            "alarmmesh",
            "alarmmesh-panel",
            sidebar_title="AlarmMesh",
            sidebar_icon="mdi:smoke-detector",
            module_url=f"{ASSET_URL}/panel.js?v=0.2.0-beta.23",
            require_admin=True,
        )
        await panel_custom.async_register_panel(
            self.hass,
            "alarmmesh-incident",
            "alarmmesh-phone-incident",
            module_url=f"{ASSET_URL}/phone-incident.js?v=0.2.0-beta.23",
            require_admin=False,
        )
        self.hub.controller = self
        self.selftests.watch_external(self.activity.record)
        self._watch_scripts()
        self.activity.capture(self)
        for detector in self.hazards.values():
            await detector.start()
        restored = self.effects.episodes.get("notifications")
        if restored and restored["phase"] == "start":
            self.linking.restored_route = restored
        self.linking.start()
        self.maintenance.start()
        await self.followup.start()
        self.reminders.start()
        self.climate.watch()
        self.hub.publish()

    @callback
    def _outputs_changed(self):
        self.effects.changed()
        self.maintenance.changed()
        self.reminders.changed()

    @callback
    def _registry_changed(self, *_args):
        changed = False
        for source, status in self.runtime.source_statuses.items():
            entity = er.async_get(self.hass).async_get(source)
            if source.startswith("sensor.") or (entity and entity.platform == "mqtt"):
                current = source_status_from_state(
                    self.hass, source, self.hass.states.get(source)
                )
                if current is not status:
                    self.runtime.source_statuses[source] = current
                    changed = True
            elif status is not SourceStatus.UNKNOWN and (
                incompatible_smoke_source(
                    self.hass, entity, self.hass.states.get(source)
                )
                or invalid_zwave_source(self.hass, source)
            ):
                self.runtime.source_statuses[source] = SourceStatus.UNKNOWN
                changed = True
        if changed:
            self.runtime.async_set_result(
                evaluate_status(self.runtime.source_statuses.values())
            )
            self.runtime.async_notify_observers()
        for detector in self.hazards.values():
            detector.refresh()
        self.linking.refresh_watch()
        self._watch_scripts()
        self.climate.watch()
        self.selftests.check_identity()
        self.selftests.watch_external(self.activity.record)
        self.reminders.changed()
        self.maintenance.changed()
        self.hub.publish()

    def _watch_scripts(self):
        if self.script_unsubscribe:
            self.script_unsubscribe()
            self.script_unsubscribe = None
        ids = []
        self.frankever = list(fk_addresses(self.hass))
        self.valve_candidates = []
        registry = er.async_get(self.hass)
        for entity in registry.entities.values():
            if entity.domain == "script":
                ids.append(entity.entity_id)
                continue
            if entity.domain == "valve":
                self.valve_candidates.append(entity.entity_id)
            elif address := fk_device(self.hass, entity):
                self.valve_candidates.append(entity.entity_id)
                pos = registry.async_get_entity_id(
                    "sensor", "mqtt", f"{address}_position_zigbee2mqtt"
                )
                if pos:
                    ids.append(pos)
            else:
                continue
            ids.append(entity.entity_id)
        for _, address in self.frankever:
            pos = registry.async_get_entity_id(
                "sensor", "mqtt", f"{address}_position_zigbee2mqtt"
            )
            if pos and pos not in ids:
                ids.append(pos)
        if ids:
            self.script_unsubscribe = async_track_state_change_event(
                self.hass, ids, self.hub.publish
            )

    async def async_close(self) -> None:
        await self.device_reports.close()
        await self.care.close()
        await self.async_pause()
        await self.selftests.close()
        await self.maintenance.close()
        await self.reminders.close()
        await self.effects.close()
        await self.phone_evidence.close()
        await self.linking.close()
        await self.groups.async_close()
        await self.followup.close()
        await self.activity.close()
        await self.matter_sources.close()
        if self.script_unsubscribe:
            self.script_unsubscribe()
            self.script_unsubscribe = None
        for unsubscribe in self.unsubscribers:
            unsubscribe()
        self.unsubscribers.clear()
        if self.hub.controller is self:
            self.hub.controller = None
            frontend.async_remove_panel(self.hass, "alarmmesh")
            frontend.async_remove_panel(self.hass, "alarmmesh-incident")
            self.hub.publish()

    async def async_pause(self):
        await self.climate.pause()
        for detector in self.hazards.values():
            await detector.pause()
        await self.reminders.pause()
        await self.maintenance.pause()
        await self.linking.pause()
        await self.effects.pause()
        await self.selftests.pause()
        await self.activity.pause()

    def snapshot(self) -> dict:
        """Resolve entity area before device area; don't infer device capabilities."""
        entities = er.async_get(self.hass)
        devices = dr.async_get(self.hass)
        areas = ar.async_get(self.hass)
        sources = []
        rooms: dict[str | None, dict] = {}
        for entity_id in self.runtime.source_entity_ids:
            entity = entities.async_get(entity_id)
            device = (
                devices.async_get(entity.device_id)
                if entity and entity.device_id
                else None
            )
            area_id = (
                entity.area_id
                if entity and entity.area_id
                else device.area_id
                if device
                else None
            )
            area = areas.async_get_area(area_id) if area_id else None
            state = self.hass.states.get(entity_id)
            name = (
                (entity.name if entity else None)
                or (state.attributes.get("friendly_name") if state else None)
                or (entity.original_name if entity else None)
                or entity_id
            )
            status = self.runtime.source_statuses[entity_id]
            room_id = area.id if area else None
            source = {
                "entity_id": entity_id,
                "name": name,
                "device_id": device.id if device else None,
                "status": status.name,
                "identity_changed": self.linking.capabilities.source_identity_changed(
                    entity_id
                ),
                "ha_state": state.state if state else None,
                "area_id": room_id,
                "area_name": area.name if area else None,
                "model": (
                    (device.model or device.model_id)
                    if entity and entity.platform in {"matter", "zwave_js"}
                    else (device.model_id or device.model)
                )
                if device
                else None,
                "manufacturer": device.manufacturer if device else None,
                "device_name": (device.name_by_user or device.name) if device else None,
                "groups": [
                    g["id"] for g in self.groups.groups if entity_id in g["members"]
                ],
                "capability": self.linking.capabilities.describe(entity_id),
                "selftest": self.selftests.describe(entity_id),
                "reminder_identity": self.reminders.identity(entity_id),
            }
            sources.append(source)
            room = rooms.setdefault(
                room_id, {"id": room_id, "name": source["area_name"], "members": []}
            )
            room["members"].append(entity_id)

        def summary(members: list[str]) -> dict:
            return result_dict(
                evaluate_status(
                    [
                        self.runtime.source_statuses.get(member, SourceStatus.MISSING)
                        for member in members
                    ]
                )
            )

        for room in rooms.values():
            room["result"] = summary(room["members"])
        automation = self.effects.snapshot()
        heat_targets = {
            entity_id: self.linking.capabilities.describe(entity_id)
            for entity_id in self.groups.heat_targets()
        }
        groups = [
            {
                **group,
                "group_stop_choices": self.linking.group_stop_choices(group),
                "result": summary(group["members"]),
                "unselected": [
                    member
                    for member in group["members"]
                    if member not in self.runtime.source_entity_ids
                ],
                "linking_status": "disabled"
                if not group["linking"]["enabled"]
                else "review_needed"
                if not set(group["members"]) <= set(self.runtime.source_entity_ids)
                or any(
                    self.linking.capabilities.resolve(b) is None
                    for b in group["linking"]["bindings"]
                )
                else "enabled",
            }
            for group in self.groups.groups
        ]
        for group in groups:
            group["binding_checks"] = []
            for binding in group["linking"]["bindings"]:
                source = next(
                    (s for s in sources if s["entity_id"] == binding["source"]), None
                )
                valid = (
                    binding["source"] in group["members"]
                    and source is not None
                    or binding["source"] in heat_targets
                ) and self.linking.capabilities.resolve(binding) is not None
                reason = (
                    source["capability"]["reason"]
                    if source and source["capability"]["status"] != "linkable"
                    else "control_changed"
                )
                group["binding_checks"].append(
                    {**binding, "valid": valid, "reason": None if valid else reason}
                )
            group["script_checks"] = [
                {
                    **binding,
                    "phase": phase,
                    "enabled": group["actions"]["enabled"],
                    "valid": any(
                        s["entity_id"] == binding["entity_id"]
                        and s["identity"] == binding["identity"]
                        for s in automation["scripts"]
                    ),
                }
                for phase in ("start", "recovery")
                for binding in group.get("actions", {}).get(phase, [])
            ]
        maintenance = self.maintenance.snapshot()
        review = configuration_review(sources, groups, automation)
        if self.matter_sources.error:
            review["issues"].append(
                {"code": self.matter_sources.error, "purpose": "matter"}
            )
            review["steps"][-1].update(
                status="needs_attention", count=len(review["issues"])
            )
        maintenance_problems = []
        if maintenance["error"]:
            maintenance_problems.append(
                {"code": maintenance["error"], "purpose": "maintenance"}
            )
        for target in maintenance["missing_recipients"]:
            if maintenance["settings"]["enabled"] and any(
                r["service"] == target and r["enabled"]
                for r in maintenance["settings"]["recipients"]
            ):
                maintenance_problems.append(
                    {
                        "code": "recipient_unavailable",
                        "target": target,
                        "purpose": "maintenance",
                    }
                )
        if maintenance_problems:
            review["issues"].extend(maintenance_problems)
            review["steps"][-1].update(
                status="needs_attention", count=len(review["issues"])
            )
        hazards = {
            SNAPSHOT_KEYS[k]: engine.snapshot() for k, engine in self.hazards.items()
        }
        for source in sources:
            source["alert_text"] = self.alert_texts.view(
                self, "smoke", source["entity_id"]
            )
        for kind in self.hazards:
            for source in hazards[SNAPSHOT_KEYS[kind]]["sources"]:
                source["alert_text"] = self.alert_texts.view(self, kind, source["key"])
                if kind == "heat" and (
                    inputs := self.hazards["heat"].inputs.get(source["key"])
                ):
                    source["entity_id"] = inputs[0]
                    source["capability"] = heat_targets.get(inputs[0])
        floors = fr.async_get(self.hass)
        for source in [
            *sources,
            *(row for item in hazards.values() for row in item["sources"]),
        ]:
            area = (
                areas.async_get_area(source["area_id"]) if source["area_id"] else None
            )
            floor = (
                floors.async_get_floor(area.floor_id)
                if area and area.floor_id
                else None
            )
            source["floor"] = (
                {"id": floor.floor_id, "name": floor.name, "level": floor.level}
                if floor
                else None
            )
        valve_issues = []
        valves = valve_choices(self.hass, valve_issues, self.valve_candidates)
        return {
            "available": True,
            "entry_id": self.entry.entry_id,
            "title": self.hass.config.location_name,
            "result": result_dict(self.runtime.result),
            "usable": sum(
                s["status"] in {"SMOKE_REPORTED", "NO_SMOKE_REPORTED"} for s in sources
            ),
            "sources": sources,
            "rooms": list(rooms.values()),
            "groups": groups,
            "valve_issues": valve_issues,
            "valve_diagnostics": fk_diagnostics(self.hass, self.frankever),
            "valve_choices": valves,
            "hazard_groups": deepcopy(self.entry.options.get("hazard_groups", [])),
            "routing_revision": self.entry.options.get("routing_revision", 0),
            "phone_preferences": {
                "profiles": deepcopy(
                    self.entry.options.get("hazard_phone_profiles", {})
                ),
                "inherited": {
                    kind: {
                        target: inherited_profile(
                            self.entry.options,
                            kind,
                            self.effects.phone_profile(target),
                            meta,
                        )
                        for target, meta in automation.get("phone_metadata", {}).items()
                    }
                    for kind in KINDS
                    if hazards[SNAPSHOT_KEYS[kind]]["sources"]
                },
                "private_alerts": self.entry.options.get("private_alerts", False),
                "urgent_kinds": list(
                    self.entry.options.get("urgent_kinds", DEFAULT_URGENT)
                ),
                "phone_dashboard": self.entry.options.get("phone_dashboard", ""),
            },
            "revision": self.groups.revision,
            "group_creation_id": True,
            "panel_version": self.integration_version,
            "followup": self.followup.snapshot(),
            "climate": self.climate.snapshot(),
            "care_log": deepcopy(self.care.rows),
            "care_error": self.care.damaged,
            "incident": self.linking.snapshot(),
            **hazards,
            "automation": automation,
            "selftest": deepcopy(self.selftests.record),
            "maintenance": maintenance,
            "activity": self.activity.snapshot(),
            "phone_evidence": self.phone_evidence.snapshot(),
            "reminders": self.reminders.snapshot(),
            "review": review,
            "alert_texts": self.alert_texts.snapshot(),
            "matter_revision": self.matter_sources.revision,
            "matter_error": self.matter_sources.error,
        }


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/incident_review",
        vol.Required("operation"): vol.In(["hold", "auto", "seen", "close", "retry"]),
        vol.Required("target"): vol.All(str, vol.Length(min=1, max=128)),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_followup(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.followup.apply(msg)
    except ValueError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"])


async def async_prepare(hass: HomeAssistant) -> PanelHub:
    """Register static, credential-free code/commands once per HA process."""
    if DATA_HUB not in hass.data:
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    ASSET_URL, str(Path(__file__).parent / "frontend"), False
                ),
                StaticPathConfig(
                    "/alarmmesh-brand", str(Path(__file__).parent / "brand"), True
                ),
            ]
        )
        hass.data[DATA_HUB] = PanelHub()
        websocket_api.async_register_command(hass, ws_subscribe)
        websocket_api.async_register_command(hass, ws_group)
        websocket_api.async_register_command(hass, ws_followup)
        websocket_api.async_register_command(hass, ws_hazard_routing)
        websocket_api.async_register_command(hass, ws_group_stop)
        websocket_api.async_register_command(hass, ws_catalog)
        websocket_api.async_register_command(hass, ws_settings)
        websocket_api.async_register_command(hass, ws_phone_preview)
        websocket_api.async_register_command(hass, ws_test)
        websocket_api.async_register_command(hass, ws_maintenance)
        websocket_api.async_register_command(hass, ws_preview)
        websocket_api.async_register_command(hass, ws_care)
        websocket_api.async_register_command(hass, ws_device_report)
        websocket_api.async_register_command(hass, ws_route)
        websocket_api.async_register_command(hass, ws_alarm_settings)
        websocket_api.async_register_command(hass, ws_phone_observation)
        websocket_api.async_register_command(hass, ws_current)
        websocket_api.async_register_command(hass, ws_phone_incident)
        websocket_api.async_register_command(hass, ws_recovery)
        websocket_api.async_register_command(hass, ws_diagnostics)
        websocket_api.async_register_command(hass, ws_reminder)
        websocket_api.async_register_command(hass, ws_group_copy)
        websocket_api.async_register_command(hass, ws_matter_review)
        websocket_api.async_register_command(hass, ws_climate)
        websocket_api.async_register_command(hass, ws_climate_display)
        websocket_api.async_register_command(hass, ws_appearance)
        websocket_api.async_register_command(hass, ws_climate_visibility)
        websocket_api.async_register_command(hass, ws_climate_history)
        websocket_api.async_register_command(hass, ws_alert_text)
        websocket_api.async_register_command(hass, ws_alert_text_preview)
    return hass.data[DATA_HUB]


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/device_report",
        vol.Required("operation"): vol.In(("read", "save", "delete")),
        vol.Required("kind"): vol.In(("smoke", *KINDS)),
        vol.Required("source"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("identity"): vol.All(str, vol.Match(r"^[0-9a-f]{64}\Z")),
        vol.Optional("context"): vol.All(str, vol.Match(r"^[0-9a-f]{64}\Z")),
        vol.Optional("report_id"): vol.All(str, vol.Match(r"^[0-9a-f]{32}\Z")),
        vol.Optional("feature"): vol.In(FEATURES),
        vol.Optional("result"): vol.In(RESULTS),
        vol.Optional("reading"): vol.In(READINGS),
        vol.Optional("test_setting"): vol.In(SETTINGS),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_device_report(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        result = await controller.device_reports.request(controller, msg)
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): "alarmmesh/subscribe"})
@websocket_api.require_admin
@callback
def ws_subscribe(hass, connection, msg):
    """HA owns authentication, subscription cancellation and reconnect transport."""
    hub = hass.data[DATA_HUB]

    @callback
    def send():
        if connection.user is not None and connection.user.is_admin:
            connection.send_event(msg["id"], hub.admin_view())
        else:
            connection.send_event(msg["id"], {"available": False})

    hub.listeners.add(send)
    connection.subscriptions[msg["id"]] = lambda: hub.listeners.discard(send)
    connection.send_result(msg["id"])
    send()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/group",
        vol.Required("operation"): vol.In(["create", "update", "delete"]),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
        vol.Optional("group_id"): vol.All(str, vol.Length(min=32, max=32)),
        vol.Optional("creation_id"): vol.All(str, vol.Match(r"^[a-f0-9]{32}\Z")),
        vol.Optional("name"): vol.All(str, vol.Length(max=256)),
        vol.Optional("members"): vol.All(
            [vol.All(str, vol.Length(max=255))], vol.Length(max=256)
        ),
        vol.Optional("linking"): dict,
        vol.Optional("confirmed"): bool,
        vol.Optional("origins"): [str],
        vol.Optional("actions"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_group(hass, connection, msg):
    """Only administrators may mutate; reject stale or invalid requests."""
    hub = hass.data[DATA_HUB]
    if (controller := hub.controller) is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.groups.async_mutate(msg, controller.runtime.source_entity_ids)
    except GroupError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"revision": controller.groups.revision})
    controller.linking.changed()
    hub.publish()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/group_stop",
        vol.Required("group_id"): vol.All(str, vol.Length(min=32, max=32)),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("start_ids"): vol.All(
            [vol.All(str, vol.Length(min=1, max=64))], vol.Length(min=1, max=256)
        ),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_group_stop(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    result = await controller.linking.stop_group(
        msg["group_id"], msg["revision"], set(msg["start_ids"])
    )
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): "alarmmesh/catalog"})
@websocket_api.require_admin
@callback
def ws_catalog(hass, connection, msg):
    """Static offline evidence, fetched once; never grants execution authority."""
    connection.send_result(
        msg["id"], {**CATALOG, "hazard_profiles": PROFILES, "hazard_revision": REVISION}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/settings",
        vol.Required("revision"): int,
        vol.Required("notifications"): dict,
        vol.Optional("confirmed", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_settings(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None or controller.linking._paused:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.effects.settings.save(
            msg["notifications"],
            msg["revision"],
            msg["confirmed"],
            before_save=controller.effects.prepare_settings,
        )
    except (AutomationError, OSError) as err:
        code = (
            str(err) if isinstance(err, AutomationError) else "automation_storage_error"
        )
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(
        msg["id"], {"revision": controller.effects.settings.revision}
    )
    controller.effects.changed()
    controller.maintenance.changed()
    controller.hub.publish()


SOUND_TEST = {
    vol.Required("profile"): dict,
    vol.Required("kind"): vol.In(("smoke", *KINDS)),
    vol.Required("voice"): bool,
}


def _alarm_active(controller):
    if controller.linking.active:
        return True
    for engine in controller.hazards.values():
        snapshot = engine.snapshot()
        if any(row["status"] == "active" for row in snapshot["incidents"]) or any(
            row["state"] == "on" for row in snapshot["sources"]
        ):
            return True
    return False


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/notification_preview",
        vol.Optional("sound_test"): SOUND_TEST,
        vol.Required("target"): vol.All(str, vol.Length(max=255)),
        vol.Required("request_id"): vol.Match(r"^[a-f0-9]{32}$"),
    }
)
@websocket_api.require_admin
@callback
def ws_phone_preview(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "not_loaded")
        return
    try:
        effects = controller.effects
        sound_test = msg.get("sound_test")
        if sound_test and _alarm_active(controller):
            raise AutomationError("sound_test_blocked")
        target = msg["target"]
        plan = (
            effects.sound_plan(target, sound_test)
            if sound_test
            else effects.phone_plan(target, test=True)
        )
        confirmation = effects.confirmation(target, msg["request_id"], sound_test)
        if not confirmation:
            raise AutomationError("recipient_unavailable")
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(
        msg["id"],
        {
            **plan,
            "confirmation": confirmation,
            "context": effects.confirmation(msg["target"]),
            "request_id": msg["request_id"],
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/test",
        vol.Optional("sound_test"): SOUND_TEST,
        vol.Required("kind"): vol.In(["notification", "script", "selftest"]),
        vol.Required("target"): vol.All(str, vol.Length(max=255)),
        vol.Optional("identity", default=""): vol.All(str, vol.Length(max=64)),
        vol.Required("confirmed"): bool,
        vol.Required("request_id"): vol.All(str, vol.Length(min=32, max=32)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_test(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        sound_test = msg.get("sound_test")
        if sound_test and msg["kind"] != "notification":
            raise AutomationError("invalid_request")
        if sound_test and _alarm_active(controller):
            raise AutomationError("sound_test_blocked")

        def authorized():
            return (
                connection.user is not None
                and connection.user.is_admin
                and (not sound_test or not _alarm_active(controller))
            )

        if msg["kind"] == "selftest":
            if not re.fullmatch("[a-f0-9]{32}", msg["request_id"]):
                raise AutomationError("invalid_request")
            result = await controller.selftests.start(
                msg["target"],
                msg["identity"],
                msg["confirmed"],
                authorized,
                msg["request_id"],
            )
        else:
            if msg["kind"] == "notification" and not msg["identity"]:
                raise AutomationError("notification_confirmation_stale")
            result = await controller.effects.manual(
                msg["kind"],
                msg["target"],
                msg["identity"],
                msg["confirmed"],
                msg["request_id"],
                authorized,
                sound_test=sound_test,
            )
    except (AutomationError, OSError) as err:
        code = (
            str(err) if isinstance(err, AutomationError) else "automation_storage_error"
        )
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/maintenance_settings",
        vol.Required("revision"): int,
        vol.Required("settings"): dict,
        vol.Required("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_maintenance(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.maintenance.save(
            msg["settings"], msg["revision"], msg["confirmed"]
        )
    except (AutomationError, OSError) as err:
        code = (
            str(err)
            if isinstance(err, AutomationError)
            else "maintenance_storage_error"
        )
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], {"revision": controller.maintenance.revision})
    controller.hub.publish()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/preview",
        vol.Required("group_id"): str,
        vol.Required("source"): str,
    }
)
@websocket_api.require_admin
@callback
def ws_preview(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        result = group_preview(controller, msg["group_id"], msg["source"])
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): "alarmmesh/diagnostics"})
@websocket_api.require_admin
@callback
def ws_diagnostics(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    connection.send_result(
        msg["id"],
        support_report(
            controller.snapshot(), controller.integration_version, __version__
        ),
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/reminder",
        vol.Required("operation"): vol.In({"save", "snooze", "handle", "delete"}),
        vol.Required("source"): vol.All(str, vol.Length(max=255)),
        vol.Required("revision"): int,
        vol.Required("value"): dict,
        vol.Required("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_reminder(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.reminders.save(
            msg["operation"],
            msg["source"],
            msg["revision"],
            msg["value"],
            msg["confirmed"],
        )
    except (AutomationError, OSError) as err:
        code = (
            str(err) if isinstance(err, AutomationError) else "reminder_storage_error"
        )
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], {"revision": controller.reminders.revision})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/climate",
        vol.Required("source"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("rule"): vol.Any(None, dict),
        vol.Required("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_climate(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.climate.save(
            msg["source"], msg["rule"], msg["revision"], msg["confirmed"]
        )
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"revision": controller.climate.revision})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/appearance",
        vol.Optional("revision"): vol.All(int, vol.Range(min=0)),
        vol.Optional("theme"): vol.In(("aurora", "classic", "dune", "graphite")),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_appearance(hass, connection, msg):
    """Versioned colour preference. Independent of shared visibility and room layout."""
    panel = hass.data[DATA_HUB].controller
    if not panel or ("theme" in msg) != ("revision" in msg):
        connection.send_error(msg["id"], "display_unavailable", "Unavailable")
        return
    try:
        item = await panel.climate.display_layout(
            "theme:" + connection.user.id,
            {"theme": msg["theme"]} if "theme" in msg else None,
            msg.get("revision"),
        )
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(
        msg["id"], {"theme": item["layout"].get("theme"), "revision": item["revision"]}
    )


_display_id = vol.All(str, vol.Length(min=1, max=255))
_display_list = vol.All([_display_id], vol.Length(max=1000), vol.Unique())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/climate_display",
        vol.Optional("revision"): vol.All(int, vol.Range(min=0)),
        vol.Optional("layout"): {
            vol.Optional("names"): vol.All(
                {_display_id: vol.All(str, vol.Length(min=1, max=32))},
                vol.Length(max=1000),
            ),
            vol.Optional("first"): vol.In(("temperature", "humidity", "co2")),
            vol.Optional("favorites"): _display_list,
            vol.Optional("order"): _display_list,
        },
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_climate_display(hass, connection, msg):
    """The authenticated account is the only possible owner."""
    controller = hass.data[DATA_HUB].controller
    if not controller:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        result = await controller.climate.display_layout(
            connection.user.id, msg.get("layout"), msg.get("revision")
        )
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/climate_visibility",
        vol.Required("source"): vol.Any(
            vol.All(str, vol.Length(min=1, max=255)),
            vol.All(
                [vol.All(str, vol.Length(min=1, max=255))], vol.Length(min=1, max=1000)
            ),
        ),
        vol.Required("visible"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_climate_visibility(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.climate.set_home_visibility(msg["source"], msg["visible"])
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/climate_history",
        vol.Required("source"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("hours"): vol.In(PERIODS),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_climate_history(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is not None:
        try:
            result = await history_for(controller.climate, msg["source"], msg["hours"])
        except ValueError:
            pass
        else:
            if hass.data.get(DATA_HUB) and hass.data[DATA_HUB].controller is controller:
                connection.send_result(msg["id"], result)
                return
    connection.send_error(msg["id"], "not_loaded", "Climate sensor unavailable")


ALERT_TEXT_KINDS = ("smoke", *KINDS)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/alert_text",
        vol.Required("kind"): vol.In(ALERT_TEXT_KINDS),
        vol.Required("source"): vol.All(str, vol.Length(max=255)),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("text"): vol.All(str, vol.Length(max=500)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_alert_text(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        revision = await controller.alert_texts.save(
            controller, msg["kind"], msg["source"], msg["revision"], msg["text"]
        )
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"revision": revision})
    hass.data[DATA_HUB].publish()


def alert_text_preview(controller, kind, ref, words):
    """Build the alert exactly as a phone would receive it for an active alarm."""
    if kind == "smoke":
        if ref not in controller.runtime.source_entity_ids:
            raise AutomationError("alert_text_source")
        episode = {"id": "preview", "phase": "start", "origins": [ref]}
        message = controller.effects.message(episode, example=True, custom={ref: words})
    else:
        engine = controller.hazards[kind]
        if ref not in engine.keys:
            raise AutomationError("alert_text_source")
        name, area = engine._label(ref, engine.representative(ref))
        message = engine.alert_message("preview", name or ref, area, "active", words)
    return {
        "title": message["title"],
        "message": message["message"],
        "private": bool(controller.entry.options.get("private_alerts")),
        "opens_incident": True,
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/alert_text_preview",
        vol.Required("kind"): vol.In(ALERT_TEXT_KINDS),
        vol.Required("source"): vol.All(str, vol.Length(max=255)),
        vol.Required("text"): vol.All(str, vol.Length(max=500)),
    }
)
@websocket_api.require_admin
@callback
def ws_alert_text_preview(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        preview = alert_text_preview(
            controller, msg["kind"], msg["source"], normalize_text(msg["text"])
        )
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], preview)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/group_copy",
        vol.Required("group_id"): str,
        vol.Required("revision"): int,
        vol.Required("name"): vol.All(str, vol.Length(max=64)),
        vol.Required("members"): vol.All([str], vol.Length(max=256)),
        vol.Required("origins"): vol.All([str], vol.Length(max=256)),
        vol.Required("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_group_copy(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None or controller.linking._paused:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    if msg["confirmed"] is not True:
        connection.send_error(
            msg["id"],
            "automation_confirmation_required",
            "Confirm the organizational copy",
        )
        return
    try:
        await controller.groups.async_mutate(
            {**msg, "operation": "copy"}, controller.runtime.source_entity_ids
        )
    except (GroupError, OSError) as err:
        code = str(err) if isinstance(err, GroupError) else "invalid_storage"
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], {"revision": controller.groups.revision})
    controller.hub.publish()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/matter_review",
        vol.Required("source"): str,
        vol.Required("identity"): str,
        vol.Required("revision"): int,
        vol.Required("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_matter_review(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None or controller.linking._paused:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        await controller.matter_sources.review(
            msg["source"], msg["identity"], msg["revision"], msg["confirmed"]
        )
    except (AutomationError, OSError) as err:
        code = (
            str(err)
            if isinstance(err, AutomationError)
            else "matter_identity_storage_error"
        )
        connection.send_error(msg["id"], code, code)
        return
    controller.activity.record(
        "configuration", "configuration", "changed", source=msg["source"]
    )
    controller.linking.changed()
    controller.hub.publish()
    connection.send_result(msg["id"], {"revision": controller.matter_sources.revision})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/route",
        vol.Optional("kind"): vol.In(KINDS),
        vol.Required("source"): str,
        vol.Optional("other_sources"): vol.All([str], vol.Length(max=1)),
    }
)
@websocket_api.require_admin
@callback
def ws_route(hass, connection, msg):
    controller = hass.data[DATA_HUB].controller
    if controller is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        others = msg.get("other_sources", [])
        if any(s not in controller.runtime.source_entity_ids for s in others):
            raise AutomationError("invalid_preview")
        if "kind" in msg:
            if others:
                raise AutomationError("invalid_preview")
            kind, source = msg["kind"], msg["source"]
            result = hazard_route(controller, kind, source)
            result["notification_preview"] = alert_text_preview(
                controller,
                kind,
                source,
                controller.alert_texts.text(controller, kind, source),
            )
        else:
            result = source_preview(controller, msg["source"], others)
            result["notification_preview"]["private"] = bool(
                controller.entry.options.get("private_alerts")
            )
            if others:
                result["combined_preview"] = controller.effects.message(
                    {
                        "origins": [msg["source"], *others],
                        "phase": "start",
                        "id": "preview",
                    },
                    example=True,
                )
                result["combined_preview"]["private"] = result["notification_preview"][
                    "private"
                ]
    except AutomationError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/recovery",
        vol.Required("source"): str,
        vol.Optional("target"): str,
        vol.Optional("groups"): [str],
        vol.Optional("token"): str,
        vol.Optional("confirmed"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_recovery(hass, connection, msg):
    panel = hass.data[DATA_HUB].controller
    if panel is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        if "target" in msg:
            if msg.get("confirmed") is not True:
                raise AutomationError("test_confirmation_required")
            await recover_groups(
                panel,
                msg["source"],
                msg["target"],
                msg.get("groups", []),
                msg.get("token"),
            )
            panel.hub.publish()
        result = (
            {"saved": True, "revision": panel.groups.revision}
            if "target" in msg
            else recovery_plan(panel, msg["source"])
        )
    except (AutomationError, OSError) as err:
        code = str(err) if isinstance(err, AutomationError) else "error"
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/phone_incident",
        vol.Required("incident"): vol.All(str, vol.Length(min=1, max=80)),
    }
)
@callback
def ws_phone_incident(hass, connection, msg):
    """Push one incident within the viewer's entity permissions."""
    hub = hass.data[DATA_HUB]
    previous = object()

    @callback
    def send():
        nonlocal previous
        value = phone_incident(hub.controller, connection.user, msg["incident"])
        if value != previous:
            previous = value
            connection.send_event(msg["id"], value)

    hub.listeners.add(send)
    connection.subscriptions[msg["id"]] = lambda: hub.listeners.discard(send)
    connection.send_result(msg["id"])
    send()


@websocket_api.websocket_command({vol.Required("type"): "alarmmesh/current"})
@websocket_api.require_admin
@callback
def ws_current(hass, connection, msg):
    panel = hass.data[DATA_HUB].controller
    connection.send_result(
        msg["id"], panel.snapshot() if panel else {"available": False}
    )


@websocket_api.websocket_command(
    {vol.Required("type"): "alarmmesh/alarm_settings", vol.Optional("whole_home"): bool}
)
@websocket_api.require_admin
@callback
def ws_alarm_settings(hass, connection, msg):
    panel = hass.data[DATA_HUB].controller
    if panel is None:
        connection.send_error(msg["id"], "not_loaded", "not_loaded")
        return
    connection.send_result(
        msg["id"],
        whole_home_preview(panel) if msg.get("whole_home") else alarm_settings(panel),
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/phone_observation",
        vol.Required("request_id"): vol.Match(r"^[a-f0-9]{32}$"),
        vol.Required("revision"): int,
        vol.Required("received"): vol.Any(None, bool),
        vol.Required("heard"): vol.Any(None, bool),
        vol.Required("simulation"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_phone_observation(hass, connection, msg):
    panel = hass.data[DATA_HUB].controller
    if panel is None or panel.linking._paused or panel.effects.closed:
        connection.send_error(msg["id"], "not_loaded", "not_loaded")
        return
    try:
        changed = await panel.phone_evidence.observe(
            msg["request_id"],
            msg["revision"],
            msg["received"],
            msg["heard"],
            msg["simulation"],
            lambda: bool(
                connection.user
                and connection.user.is_admin
                and not panel.linking._paused
                and not panel.effects.closed
            ),
        )
        if changed:
            row = next(
                r
                for r in panel.phone_evidence.rows
                if r["request_id"] == msg["request_id"]
            )
            panel.activity.record(
                "configuration",
                "phone_observation",
                "user_observed",
                target=row["target"],
                correlation=row["request_id"],
            )
    except (AutomationError, OSError) as err:
        code = (
            str(err) if isinstance(err, AutomationError) else "phone_evidence_storage"
        )
        connection.send_error(msg["id"], code, code)
        return
    connection.send_result(msg["id"], panel.phone_evidence.snapshot())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/care",
        vol.Required("source"): str,
        vol.Required("record"): {
            vol.Required(key): str for key in ("id", "identity", "date", "kind", "note")
        },
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_care(hass, connection, msg):
    hub = hass.data[DATA_HUB]
    panel = hub.controller
    if panel is None:
        connection.send_error(msg["id"], "not_loaded", "not_loaded")
        return
    try:
        await panel.care.append(
            msg["record"],
            lambda: (
                hub.controller is panel
                and not panel.effects.closed
                and not panel.linking._paused
                and connection.user.is_admin
                and panel.reminders.identity(msg["source"]) == msg["record"]["identity"]
            ),
        )
    except (AutomationError, OSError) as err:
        code = str(err) if isinstance(err, AutomationError) else "error"
        connection.send_error(msg["id"], code, code)
        return
    hub.publish()
    connection.send_result(msg["id"], {"saved": msg["record"]["id"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "alarmmesh/hazard_routing",
        vol.Required("operation"): vol.In(
            ("create", "update", "delete", "defaults", "preferences")
        ),
        vol.Required("revision"): vol.All(int, vol.Range(min=0)),
        vol.Optional("kind"): vol.In(KINDS),
        vol.Optional("group_id"): vol.All(str, vol.Length(min=32, max=32)),
        vol.Optional("name"): vol.All(str, vol.Length(max=64)),
        vol.Optional("members"): vol.All([str], vol.Length(max=256)),
        vol.Optional("phones"): vol.All([str], vol.Length(max=MAX_RECIPIENTS)),
        vol.Optional("phone_profiles"): vol.All(
            {str: dict}, vol.Length(max=MAX_RECIPIENTS)
        ),
        vol.Optional("sirens"): vol.All([dict], vol.Length(max=256)),
        vol.Optional("valves"): vol.All([dict], vol.Length(max=32)),
        vol.Optional("private_alerts"): bool,
        vol.Optional("phone_dashboard"): str,
        vol.Optional("urgent_kinds"): [vol.In(KINDS)],
    }
)
@websocket_api.require_admin
@callback
def ws_hazard_routing(hass, connection, msg):
    hub = hass.data[DATA_HUB]
    if (panel := hub.controller) is None:
        connection.send_error(msg["id"], "not_loaded", "AlarmMesh is not loaded")
        return
    try:
        revision = save_hazard_routing(hass, panel.entry, msg)
    except ValueError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"revision": revision})
    hub.publish()


def save_hazard_routing(hass, entry, msg):
    changes = routing_changes(hass, entry.options, msg)
    revision = msg["revision"] + 1
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, **changes, "routing_revision": revision}
    )
    if msg.get("kind") == "heat":
        entry.runtime_data.panel.linking.changed()
    return revision


def routing_changes(hass, options, msg):
    """Validate a single edit against the current configuration before applying it."""
    if msg["revision"] != options.get("routing_revision", 0):
        raise ValueError("routing_changed")
    op = msg["operation"]
    if op == "preferences":
        if not {"private_alerts", "urgent_kinds", "phone_dashboard"} <= msg.keys():
            raise ValueError("invalid_preferences")
        if not set(msg["urgent_kinds"]) <= set(KINDS):
            raise ValueError("invalid_preferences")
        path = msg["phone_dashboard"].strip()
        if path and not dashboard_path(path):
            raise ValueError("invalid_dashboard")
        return {
            "phone_dashboard": path,
            "urgent_kinds": list(dict.fromkeys(msg["urgent_kinds"])),
            "private_alerts": msg["private_alerts"],
        }
    kind = msg.get("kind")
    if kind not in KINDS:
        raise ValueError("invalid_group")
    groups = list(options.get("hazard_groups", ()))
    group = next(
        (g for g in groups if g["id"] == msg.get("group_id") and g["kind"] == kind),
        None,
    )
    if op in ("update", "delete") and group is None:
        raise ValueError("routing_changed")
    if op == "delete":
        return {"hazard_groups": [g for g in groups if g["id"] != group["id"]]}
    previous = (
        options.get(PHONES[kind], ())
        if op == "defaults"
        else (group or {}).get("phones", ())
    )
    valid_phones = {p["service"] for p in recipients(hass)}.union(previous)
    if "phones" in msg and set(msg["phones"]) <= valid_phones:
        phones = list(dict.fromkeys(msg["phones"]))
    else:
        raise ValueError("recipient_unavailable")
    defaults = options.get("hazard_phone_profiles", {})
    old_profiles = (
        defaults.get(kind, {})
        if op == "defaults"
        else (group or {}).get("phone_profiles", {})
    )
    profiles = {target: p for target, p in old_profiles.items() if target in phones}
    if "phone_profiles" in msg:
        profiles = msg["phone_profiles"]
        if not isinstance(profiles, dict) or not profiles.keys() <= set(phones):
            raise ValueError("invalid_phone_profile")
        for target, profile in profiles.items():
            if profile == old_profiles.get(target) and target in old_profiles:
                continue
            check_profile(hass, target, profile)
            if not sound_matches_kind(profile, kind):
                raise ValueError("invalid_phone_sound")
    if op == "defaults":
        changes = {PHONES[kind]: phones}
        if profiles or kind in defaults:
            changes["hazard_phone_profiles"] = {**defaults, kind: profiles}
        return changes
    members = list(dict.fromkeys(msg.get("members", ())))
    name = msg.get("name", "").strip()
    allowed_members = set(options.get(SOURCES[kind], ())).union(
        (group or {}).get("members", ())
    )
    if not name or not members or not set(members) <= allowed_members:
        raise ValueError("invalid_group")
    if not group and len(groups) >= 128:
        raise ValueError("too_many_groups")
    saved = {
        "id": group["id"] if group else uuid4().hex,
        "kind": kind,
        "name": name,
        "members": members,
        "phones": phones,
    }
    if "sirens" in msg or (group and "sirens" in group):
        old = (group or {}).get("sirens", [])
        sirens = msg.get("sirens", old)
        GroupStore.validate_link_shape({"enabled": bool(sirens), "bindings": sirens})
        capabilities = Capabilities(hass)
        selected = set(options.get("source_entity_ids", ()))
        if kind != "heat" or any(
            (b["source"] not in selected or capabilities.resolve(b) is None)
            and (b not in old or members != group["members"])
            for b in sirens
        ):
            raise ValueError("control_changed")
        if sirens:
            saved["sirens"] = deepcopy(sirens)
    if "valves" in msg or (group and "valves" in group):
        old = (group or {}).get("valves", [])
        valves = msg.get("valves", old)
        choices = [item["binding"] for item in valve_choices(hass)]
        if kind != "water" or any(
            v not in choices and (v not in old or members != group["members"])
            for v in valves
        ):
            raise ValueError("valve_changed")
        if len({v["target"] for v in valves}) != len(valves):
            raise ValueError("valve_changed")
        if valves:
            saved["valves"] = deepcopy(valves)
    if profiles:
        saved["phone_profiles"] = profiles
    if group:
        groups[groups.index(group)] = saved
    else:
        groups.append(saved)
    return {"hazard_groups": groups}
