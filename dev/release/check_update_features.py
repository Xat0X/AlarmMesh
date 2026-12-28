"""Published-catalog upgrade and current-setting restart checks; mock outputs only."""

import json
from copy import deepcopy

from homeassistant.config_entries import ConfigEntryState


async def settle(hass, entry):
    for _ in range(12):
        await hass.async_block_till_done()
        panel = entry.runtime_data.panel
        tasks = [
            t
            for t in (
                panel.linking._task,
                panel.effects._task,
                getattr(getattr(panel, "maintenance", None), "task", None),
            )
            if t is not None
        ]
        if not tasks:
            return
        for task in tasks:
            await task
    raise AssertionError("Mock outputs did not settle")


async def check_family_history(panel, source, phase, root, helper, require, checks):
    """Keep beta.8 self-test evidence and the user's voluntary report across changes."""
    baseline = root / "family-history.json"
    read = {"operation": "read", "kind": "smoke", "source": source}
    if phase == "seed" and panel.integration_version == "0.1.3-beta.8":
        await helper("catalog_test", True)
        await helper("catalog_test", False)
        view = await panel.device_reports.request(panel, read)
        saved = await panel.device_reports.request(
            panel,
            {
                **read,
                "operation": "save",
                "context": view["context"],
                "identity": view["identity"],
                "report_id": "b" * 32,
                "feature": "smoke_alarm",
                "result": "worked",
                "reading": "as_expected",
                "test_setting": "simulator",
            },
        )
        events = [
            row
            for row in panel.activity.snapshot()["events"]
            if row["source"] == source and row["result"] == "test_observed"
        ]
        require(
            len(events) == len(saved["reports"]) == 1, "Missing beta.8 seed history"
        )
        baseline.write_text(json.dumps([events[0], saved["reports"]]), encoding="utf-8")
    elif baseline.exists():
        event, reports = json.loads(baseline.read_text(encoding="utf-8"))
        view = await panel.device_reports.request(panel, read)
        hits = [
            row
            for row in panel.activity.snapshot()["events"]
            if row["id"] == event["id"]
        ]
        if phase == "fresh":
            require(not hits and not view["reports"], "History leaked into fresh data")
        else:
            require(
                hits == [event] and view["reports"] == reports, "Family history changed"
            )
        checks.append("beta8_external_selftest_and_voluntary_report_" + phase)


async def check_features(hass, entry, phase, root, helper, require, checks):
    from custom_components.alarmmesh.capabilities import Capabilities

    panel = entry.runtime_data.panel
    fixtures = hass.data["alarmmesh_simulation"]["fixtures"]
    a, b = (fixtures[n]["source"] for n in "ab")
    await check_family_history(panel, a, phase, root, helper, require, checks)
    if phase in {"fresh", "update"} and "weekly" in panel.maintenance.value:
        require(
            not any(
                panel.maintenance.value[k]
                for k in (
                    "weekly",
                    "replacement",
                    "phone_missing",
                    "other_outage",
                    "dates",
                )
            ),
            "New maintenance notices must stay off",
        )
        checks.append("smart_maintenance_opt_in_only")
    saved_path = root / "published-groups.json"
    journal_path = root / "baseline-journal.json"
    if phase == "seed" and hasattr(panel, "care"):
        row = {
            "id": "a" * 32,
            "identity": panel.reminders.identity(a),
            "date": "2026-11-18",
            "kind": "battery",
            "note": "SIMULATION",
        }
        await panel.care.append(row, lambda: True)
        journal_path.write_text(json.dumps(row), encoding="utf-8")
    # Preserve a real non-default voice and identity-bound detector text in
    # every release that supports them. Earlier packages still use the old seed.
    text_path = root / "published-alert-text.txt"
    if phase == "seed" and hasattr(panel, "alert_texts"):
        words = "SIMULATION ONLY · upstairs hallway"
        await panel.alert_texts.save(
            panel, "smoke", a, panel.alert_texts.revision, words
        )
        text_path.write_text(words, encoding="utf-8")
    elif phase == "fresh":
        require(not panel.alert_texts.items, "Fresh installation inherited alarm text")
        require(
            not panel.snapshot().get("hazard_groups"),
            "Fresh installation inherited hazard group actions",
        )
        checks.append("fresh_install_has_no_text_or_hazard_group_actions")
    elif phase in {"restore", "update", "restart"} and text_path.exists():
        require(
            panel.alert_texts.text(panel, "smoke", a)
            == text_path.read_text(encoding="utf-8"),
            "Personal alarm text lost or detached from its detector",
        )
        checks.append("retained_personal_alarm_text_for_original_identity")
    phones_path = root / "published-phones.json"
    if phase == "seed" and hasattr(panel, "care"):
        from custom_components.alarmmesh.notification_profiles import receiver_metadata

        service = "mobile_app_simulated_phone_a"
        metadata = receiver_metadata(hass, service)
        profile = {
            "version": 1,
            "origin": metadata["origin"],
            "platform": "ios",
            "identity": metadata["identity"],
            "critical": True,
            "sound": (
                "US-EN-Alexa-Smoke-Detected-Generic.wav"
                if hasattr(panel, "alert_texts")
                else "default"
            ),
            "sound_source": "bundled",
            "volume": 0.65,
        }
        await panel.effects.settings.save(
            {
                "enabled": False,
                "recovery": False,
                "recipients": [
                    {"service": service, "enabled": True, "profile": profile}
                ],
            },
            panel.effects.settings.revision,
            True,
        )
        phones_path.write_text(
            json.dumps(panel.effects.settings.value), encoding="utf-8"
        )
    elif phase in {"restore", "update"} and phones_path.exists():
        require(
            panel.effects.settings.value == json.loads(phones_path.read_text()),
            "Published receiver selection, critical sound or volume changed",
        )
        checks.append("published_phone_profile_and_disabled_automatic_output_preserved")
    if phase == "fresh":
        require(not panel.care.rows, "Fresh installation inherited a journal")
    elif phase != "seed" and journal_path.exists():
        row = json.loads(journal_path.read_text(encoding="utf-8"))
        require(panel.care.rows == [row], "Journal missing, changed or duplicated")
        require(panel.reminders.identity(a) == row["identity"], "Detector changed")
        checks.append("retained_exact_single_maintenance_row_and_detector_identity")
    if phase == "seed":
        controls = Capabilities(hass).describe(a)["controls"]
        require(len(controls) == 1, "Mock PLUS control missing")
        binding = {
            k: controls[0][k] for k in ("source", "target", "profile", "identity")
        }
        await panel.groups.async_mutate(
            {
                "operation": "create",
                "revision": panel.groups.revision,
                "name": "SIMULATION saved explicit linking",
                "members": [a, b],
                "linking": {"enabled": True, "bindings": [binding]},
                "confirmed": True,
            },
            entry.runtime_data.source_entity_ids,
        )
        # A is already locally alarming, so this stored target is never commanded.
        saved_path.write_text(
            json.dumps(panel.groups.groups, indent=2), encoding="utf-8"
        )
        checks.append("published_groups_names_and_explicit_mapping_seeded_via_api")
        return
    if phase == "restore":
        require(
            panel.groups.groups == json.loads(saved_path.read_text()),
            "Published group restore changed",
        )
        checks.append("stopped_catalog_snapshot_restores_explicit_group_configuration")
        return

    from custom_components.alarmmesh.automation import script_target

    if phase in {"fresh", "update"}:
        require(
            not panel.effects.settings.value["enabled"],
            "Notifications enabled without choice",
        )
        require(panel.selftests.record is None, "Unexpected restored device test")
        require(
            all(
                not g.get("actions", {}).get("enabled", False)
                for g in panel.groups.groups
            ),
            "Scripts auto-enabled",
        )
        checks.append("new_notifications_actions_and_tests_default_off")
        if hasattr(panel, "followup"):
            require(not panel.followup.groups, "Review enabled without choice")
            require(not panel.climate.rules, "Unexpected automatic climate rule")
            checks.append("review_and_climate_rules_default_off")
        if phase == "fresh":
            require(not panel.groups.groups, "Fresh package reused groups")
            return
        require(
            panel.groups.groups == json.loads(saved_path.read_text()),
            "Upgrade changed explicit catalog choices",
        )
        checks.append("catalog_to_current_preserves_group_id_name_members_and_linking")
        group = panel.groups.groups[0]

        def binding(phase):
            script = script_target(hass, "script.incident_simulated_" + phase)
            require(script is not None, "Actual event-only script missing")
            return {k: script[k] for k in ("entity_id", "identity")}

        await panel.groups.async_mutate(
            {
                "operation": "update",
                "group_id": group["id"],
                "revision": panel.groups.revision,
                "name": group["name"],
                "members": group["members"],
                "origins": [b],
                "linking": group["linking"],
                "confirmed": True,
                "actions": {
                    "enabled": True,
                    "start": [binding("start"), binding("recovery")],
                    "recovery": [binding("recovery")],
                },
            },
            entry.runtime_data.source_entity_ids,
        )
        await panel.effects.settings.save(
            {
                "enabled": True,
                "recovery": True,
                "recipients": [
                    next(
                        (
                            r
                            for r in panel.effects.settings.value["recipients"]
                            if r["service"] == "mobile_app_simulated_phone_" + n
                        ),
                        {"service": "mobile_app_simulated_phone_" + n, "enabled": True},
                    )
                    for n in "ab"
                ],
            },
            panel.effects.settings.revision,
            True,
        )
        checkpoint = json.loads((root / "checkpoint.json").read_text())
        maintenance = panel.maintenance
        require(not maintenance.value["enabled"], "Maintenance enabled by upgrade")
        await maintenance.save(
            {
                **deepcopy(maintenance.value),
                "enabled": True,
                "fault": False,
                "unavailable": False,
                "recipients": [
                    {"service": "mobile_app_simulated_phone_a", "enabled": True}
                ],
            },
            maintenance.revision,
            True,
        )
        await helper("mvp_battery_low", True)
        await settle(hass, entry)
        require(
            any(
                row["receipts"].get("mobile_app_simulated_phone_a", {}).get("problem")
                == "accepted"
                for row in maintenance.snapshot()["issues"]
            ),
            "Maintenance checkpoint receipt missing",
        )
        if hasattr(panel, "followup"):
            await panel.followup.apply(
                {
                    "operation": "hold",
                    "target": group["id"],
                    "revision": panel.followup.revision,
                }
            )
        checkpoint["maintenance"] = deepcopy(maintenance.value)
        checkpoint.update(
            smoke="off",
            availability="complete",
            groups=deepcopy(panel.groups.groups),
            notifications=deepcopy(panel.effects.settings.value),
        )
        (root / "features-checkpoint.json").write_text(
            json.dumps(checkpoint, indent=2), encoding="utf-8"
        )
        checks.append(
            "current_receivers_and_scripts_explicitly_configured_via_supported_stores"
        )
        return

    checkpoint = json.loads((root / "features-checkpoint.json").read_text())
    require(
        panel.groups.groups == checkpoint["groups"],
        "Current groups/scripts changed after new process",
    )
    require(
        panel.effects.settings.value == checkpoint["notifications"],
        "Receivers changed after new process",
    )
    require(not panel.effects.episodes, "Idle restart invented an incident")
    require(
        panel.maintenance.value == checkpoint["maintenance"],
        "Maintenance settings changed after process restart",
    )
    await settle(hass, entry)
    require(
        hass.states.get("sensor.incident_simulated_requests").state == "0",
        "Process restart replayed maintenance",
    )
    checks.append("real_process_restart_preserves_maintenance_receipts_without_replay")
    await panel.maintenance.save(
        {**deepcopy(panel.maintenance.value), "enabled": False},
        panel.maintenance.revision,
        False,
    )
    await helper("mvp_battery_low", False)
    checks.append(
        "real_process_restart_preserves_origins_linking_receivers_and_script_order"
    )
    if hasattr(panel, "followup"):
        require(
            panel.followup.groups == {panel.groups.groups[0]["id"]},
            "Manual closure preference lost after restart",
        )
    await helper("mvp_b_smoke", True)
    await settle(hass, entry)
    episode = panel.effects.episodes["notifications"]
    require(
        len(episode["receipts"]) == 2
        and all(r["status"] == "accepted" for r in episode["receipts"].values()),
        "Mock phone delivery requests",
    )
    group_episode = panel.effects.episodes[panel.groups.groups[0]["id"]]
    require(
        len(group_episode["receipts"]) == 2
        and all(
            r["kind"] == "script" and r["status"] == "accepted"
            for r in group_episode["receipts"].values()
        ),
        "Event-only start script not requested",
    )
    requests = hass.states.get("sensor.incident_simulated_requests").attributes[
        "requests"
    ]
    require(
        [r["target"] for r in requests if r["kind"] == "script"]
        == ["start", "recovery"],
        "Event-only script start order changed",
    )
    before = hass.states.get("sensor.incident_simulated_requests").state
    if hasattr(panel, "followup"):
        review = panel.followup
        uid = next(k for k, r in review.rows.items() if r["source"] == b)
        await review.apply(
            {"operation": "seen", "target": uid, "revision": review.revision}
        )
        require(not review.rows[uid]["ended"], "Seen cleared a live alarm")
    retired = panel
    require(
        await hass.config_entries.async_reload(entry.entry_id),
        "Current feature reload failed",
    )
    await settle(hass, entry)
    require(
        hass.states.get("sensor.incident_simulated_requests").state == before,
        "Reload replayed mock notifications/scripts",
    )
    require(
        retired.effects.closed and retired.selftests.closed,
        "Retired output handlers live",
    )
    await helper("mvp_b_smoke", False)
    await settle(hass, entry)
    require(
        entry.runtime_data.panel.effects.episodes["notifications"]["phase"]
        == "recovery",
        "Explicit source recovery missing",
    )
    if hasattr(panel, "followup"):
        review = entry.runtime_data.panel.followup
        require(
            review.rows[uid]["ended"] and review.rows[uid]["seen"],
            "Review did not survive the reload and recovery",
        )
        await review.apply(
            {"operation": "close", "target": uid, "revision": review.revision}
        )
        require(uid not in review.rows, "Recovered review still open")
        checks.append("review_restart_seen_reload_and_close_after_recovery")
    checks.append("mock_incident_reload_without_replay_and_explicit_recovery")


async def check_corrupt_storage(hass, entry, require, checks):
    panel = entry.runtime_data.panel
    require(
        not panel.groups.groups and not panel.effects.settings.value["enabled"],
        "Re-add did not reset entry-owned choices",
    )
    store = panel.groups.store
    await store.async_save({"schema": 999, "revision": 0, "groups": []})
    before = hass.states.get("sensor.incident_simulated_requests").state
    await hass.config_entries.async_reload(entry.entry_id)
    require(
        entry.state is ConfigEntryState.SETUP_ERROR,
        "Corrupt storage was treated as usable",
    )
    require(
        hass.states.get("sensor.incident_simulated_requests").state == before,
        "Corruption dispatched mock output",
    )
    await store.async_remove()  # Only this disposable entry, through HA's Store API.
    require(
        await hass.config_entries.async_reload(entry.entry_id),
        "Recovery after corrupt test store failed",
    )
    require(
        not entry.runtime_data.panel.effects.settings.value["enabled"],
        "Storage recovery enabled notifications",
    )
    checks.append(
        "missing_and_corrupt_entry_store_fail_closed_then_supported_api_recovery"
    )
