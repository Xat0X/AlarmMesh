"""Check packaging and the texts shipped with the custom integration."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "custom_components" / "alarmmesh"


def test_packaging_metadata() -> None:
    """HACS receives exactly one self-contained integration with matching domain."""
    manifest = json.loads((INTEGRATION / "manifest.json").read_text("utf-8"))
    hacs = json.loads((ROOT / "hacs.json").read_text("utf-8"))
    integrations = [
        path.name
        for path in (ROOT / "custom_components").iterdir()
        if path.is_dir() and not path.name.startswith("__")
    ]
    assert integrations == ["alarmmesh"]
    assert manifest["domain"] == INTEGRATION.name
    assert manifest["categories"] == [
        "security_safety.smoke_co_alarms",
        "water.meters_leak_detection",
    ]
    assert manifest["config_flow"] is True
    assert manifest["single_config_entry"] is True
    assert manifest["requirements"] == []
    assert all(
        manifest[key]
        for key in ("name", "version", "documentation", "issue_tracker", "codeowners")
    )
    assert hacs["render_readme"] is True
    assert not hacs.get("content_in_root", False)


def test_translation_keys() -> None:
    """Every language supplies source selection, options and validation texts."""
    strings = json.loads((INTEGRATION / "strings.json").read_text("utf-8"))
    english = json.loads((INTEGRATION / "translations" / "en.json").read_text("utf-8"))
    assert english == strings
    for path in (INTEGRATION / "translations").glob("*.json"):
        translated = json.loads(path.read_text("utf-8"))
        assert translated["title"] == "AlarmMesh"
        assert translated["config"]["step"]["user"]["title"]
        assert translated["config"]["step"]["user"]["description"]
        assert translated["config"]["abort"]["already_configured"]
        for flow, step in (("config", "user"), ("options", "init")):
            form = translated[flow]["step"][step]
            assert form["title"]
            assert form["description"]
            assert form["data"]["source_entity_ids"]
            assert form["data_description"]["source_entity_ids"]
            for key in ("water_sources", "water_phones"):
                assert form["data"][key] and form["data_description"][key]
            assert (
                form["data"]["confirm_level_contact"]
                and form["data_description"]["level_sources"]
            )
            expected_errors = {
                "no_sources",
                "invalid_sources",
                "invalid_co_phones",
                "invalid_water_phones",
                "invalid_heat_phones",
                "invalid_gas_phones",
                "invalid_level_phones",
                "invalid_manual_phones",
                "heat_overlap",
                "heat_move",
                "confirm_water",
                "confirm_level_contact",
                "water_level_overlap",
                "invalid_dashboard",
                "invalid_urgency",
                "duplicate_sources",
                "unknown_entity",
                "wrong_domain",
                "wrong_device_class",
                "own_source",
                "duplicate_input",
            }
            if flow == "config":
                expected_errors.update(
                    translated["config_subentries"]["alarm_input"]["error"]
                )
            assert set(translated[flow]["error"]) == expected_errors
            assert all(translated[flow]["error"].values())
