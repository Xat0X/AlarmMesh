"""Build a deterministic local test ZIP, never publish or choose release metadata."""

import argparse
import hashlib
import json
import subprocess
import zipfile
from pathlib import Path

INTEGRATION = "custom_components/alarmmesh"
FOUNDATION_FILES = frozenset(
    {
        "__init__.py",
        "binary_sensor.py",
        "config_flow.py",
        "const.py",
        "entity.py",
        "runtime.py",
        "sensor.py",
        "status.py",
        "manifest.json",
        "strings.json",
        "translations/en.json",
        "translations/nl.json",
        "brand/icon.png",
        "brand/icon@2x.png",
        "brand/logo.png",
        "brand/logo@2x.png",
        "brand/dark_logo.png",
        "brand/dark_logo@2x.png",
    }
)
PRE_CO_FILES = FOUNDATION_FILES | {
    "capabilities.py",
    "catalog.py",
    "catalog_data.py",
    "profiles.py",
    "linking.py",
    "linking_runtime.py",
    "groups.py",
    "automation.py",
    "notification_profiles.py",
    "phone_evidence.py",
    "care.py",
    "frontend/family.js",
    "frontend/dashboard.js",
    "effects.py",
    "self_test.py",
    "maintenance.py",
    "preview.py",
    "diagnostics.py",
    "activity.py",
    "reminders.py",
    "matter.py",
    "recovery.py",
    "zwave.py",
    "panel.py",
    "frontend/panel.js",
    "frontend/panel.css",
    "frontend/translations.js",
    "frontend/drafts.js",
}
PRE_REPORT_FILES = PRE_CO_FILES | {"carbon_monoxide.py"}
PRE_HAZARD_FILES = PRE_REPORT_FILES | {
    "device_reports.py",
    "frontend/device-reports.js",
}
PRE_CUSTOM_INPUT_FILES = PRE_HAZARD_FILES | {"hazards.py", "hazard_profiles.py"}
PRE_PHONE_INCIDENT_FILES = PRE_CUSTOM_INPUT_FILES | {
    "custom_inputs.py",
    "input_flow.py",
}
PRE_ALERT_TEXT_FILES = PRE_PHONE_INCIDENT_FILES | {
    "incident_view.py",
    "frontend/phone-incident.js",
    "frontend/phone-incident.css",
}
PRE_REDESIGN_FILES = PRE_ALERT_TEXT_FILES | {"alert_texts.py"}
PRE_CLIMATE_FILES = PRE_REDESIGN_FILES | {
    "frontend/ui.js",
    "frontend/components.css",
    "frontend/home.css",
    "frontend/incidents.js",
    "frontend/activity.js",
    "frontend/devices.js",
    "frontend/home.js",
    "frontend/groups.js",
    "frontend/phones.js",
    "frontend/groups.css",
    "frontend/phones.css",
}
PRE_DIRECT_FILES = PRE_CLIMATE_FILES | {"climate.py", "frontend/climate.js"}
PRE_HISTORY_FILES = PRE_DIRECT_FILES | {
    "climate_devices.py",
    "frontend/climate-tools.js",
}
PRE_REVIEW_FILES = PRE_HISTORY_FILES | {
    "climate_history.py",
    "frontend/climate-history.js",
    "frontend/climate-history.css",
}
PRE_HOME_CHECK_FILES = PRE_REVIEW_FILES | {"incident_review.py"}
PRE_GUIDE_FILES = PRE_HOME_CHECK_FILES | {
    "frontend/home-check.js",
    "frontend/home-check.css",
}
PRE_THEME_FILES = PRE_GUIDE_FILES | {"frontend/getting-started.js"}
PRE_PRACTICE_FILES = PRE_THEME_FILES | {"frontend/themes.css", "frontend/themes.js"}
PRE_REVIEW_TOOLS_FILES = PRE_PRACTICE_FILES | {
    "frontend/practice.js",
    "frontend/practice.css",
}
REQUIRED_FILES = PRE_REVIEW_TOOLS_FILES | {"frontend/review.js"}
CATALOG_FILES = PRE_CO_FILES - {
    "phone_evidence.py",
    "care.py",
    "frontend/family.js",
    "frontend/dashboard.js",
    "notification_profiles.py",
    "frontend/drafts.js",
    "matter.py",
    "recovery.py",
    "zwave.py",
    "activity.py",
    "reminders.py",
    "automation.py",
    "effects.py",
    "self_test.py",
    "maintenance.py",
    "preview.py",
    "diagnostics.py",
}
CATALOG_REVISION = "b2f3d719a86cffb0a533fa5650dce624fd2275f2"


def git(repo: Path, *arguments: str) -> bytes:
    """Read repository data without changing refs, index or working files."""
    return subprocess.run(
        ["git", "-C", str(repo), *arguments], capture_output=True, check=True
    ).stdout


def validate_files(
    files: dict[str, bytes],
    *,
    legacy: bool = False,
    catalog: bool = False,
    pre_co: bool = False,
    pre_reports: bool = False,
    pre_hazards: bool = False,
    pre_custom_inputs: bool = False,
    pre_phone_incident: bool = False,
    pre_alert_texts: bool = False,
    pre_redesign: bool = False,
    pre_climate: bool = False,
    pre_direct: bool = False,
    pre_history: bool = False,
    pre_review: bool = False,
    pre_home_check: bool = False,
    pre_guide: bool = False,
    pre_themes: bool = False,
    pre_practice: bool = False,
    pre_review_tools: bool = False,
) -> dict:
    """Fail closed on missing/unreviewed files and wrong installation metadata."""
    expected = (
        FOUNDATION_FILES
        if legacy
        else CATALOG_FILES
        if catalog
        else PRE_CO_FILES
        if pre_co
        else PRE_REPORT_FILES
        if pre_reports
        else PRE_HAZARD_FILES
        if pre_hazards
        else PRE_CUSTOM_INPUT_FILES
        if pre_custom_inputs
        else PRE_PHONE_INCIDENT_FILES
        if pre_phone_incident
        else PRE_ALERT_TEXT_FILES
        if pre_alert_texts
        else PRE_REDESIGN_FILES
        if pre_redesign
        else PRE_CLIMATE_FILES
        if pre_climate
        else PRE_DIRECT_FILES
        if pre_direct
        else PRE_HISTORY_FILES
        if pre_history
        else PRE_REVIEW_FILES
        if pre_review
        else PRE_HOME_CHECK_FILES
        if pre_home_check
        else PRE_GUIDE_FILES
        if pre_guide
        else PRE_THEME_FILES
        if pre_themes
        else PRE_PRACTICE_FILES
        if pre_practice
        else PRE_REVIEW_TOOLS_FILES
        if pre_review_tools
        else REQUIRED_FILES
    )
    if (legacy and catalog) or set(files) != expected:
        raise ValueError(
            "Integration file inventory differs from the reviewed allowlist"
        )
    manifest = json.loads(files["manifest.json"])
    if (
        manifest.get("domain") != "alarmmesh"
        or manifest.get("config_flow") is not True
        or manifest.get("single_config_entry") is not True
        or manifest.get("requirements") != []
        or manifest.get("dependencies", [])
        != ([] if legacy else ["frontend", "http", "websocket_api"])
        or not all(
            manifest.get(key)
            for key in (
                "name",
                "version",
                "documentation",
                "issue_tracker",
                "codeowners",
            )
        )
    ):
        raise ValueError("Invalid or unexpected AlarmMesh manifest")
    if json.loads(files["translations/en.json"]) != json.loads(files["strings.json"]):
        raise ValueError("English translation and source strings differ")
    json.loads(files["translations/nl.json"])
    return manifest


def write_zip(
    files: dict[str, bytes],
    path: Path,
    *,
    legacy: bool = False,
    catalog: bool = False,
    pre_co: bool = False,
    pre_reports: bool = False,
    pre_hazards: bool = False,
    pre_custom_inputs: bool = False,
    pre_phone_incident: bool = False,
    pre_alert_texts: bool = False,
    pre_redesign: bool = False,
    pre_climate: bool = False,
    pre_direct: bool = False,
    pre_history: bool = False,
    pre_review: bool = False,
    pre_home_check: bool = False,
    pre_guide: bool = False,
    pre_themes: bool = False,
    pre_practice: bool = False,
    pre_review_tools: bool = False,
) -> str:
    """Use fixed metadata/order and stored bytes for cross-platform repeatability."""
    validate_files(
        files,
        legacy=legacy,
        catalog=catalog,
        pre_co=pre_co,
        pre_reports=pre_reports,
        pre_hazards=pre_hazards,
        pre_custom_inputs=pre_custom_inputs,
        pre_phone_incident=pre_phone_incident,
        pre_alert_texts=pre_alert_texts,
        pre_redesign=pre_redesign,
        pre_climate=pre_climate,
        pre_direct=pre_direct,
        pre_history=pre_history,
        pre_review=pre_review,
        pre_home_check=pre_home_check,
        pre_guide=pre_guide,
        pre_themes=pre_themes,
        pre_practice=pre_practice,
        pre_review_tools=pre_review_tools,
    )
    with zipfile.ZipFile(path, "x", compression=zipfile.ZIP_STORED) as archive:
        for name, content in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content)
    with zipfile.ZipFile(path) as archive:
        if archive.testzip() is not None or set(archive.namelist()) != set(files):
            raise ValueError("Written package failed archive validation")
        if any(archive.read(name) != content for name, content in files.items()):
            raise ValueError("Written package differs from source")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(repo: Path, output: Path, revision: str | None = None) -> dict:
    """Inventory only Git-visible reviewed files, or bytes from an exact commit."""
    repo = repo.resolve()
    output = output.resolve()
    relative_output = output.relative_to(repo).as_posix()
    # A fixed ignored root prevents artifacts accidentally becoming repository data.
    if not relative_output.startswith("config/release-packages/"):
        raise ValueError(
            "Output must be a new directory under config/release-packages/"
        )
    subprocess.run(
        ["git", "-C", str(repo), "check-ignore", "-q", "--", relative_output],
        check=True,
    )
    commit = (
        git(repo, "rev-parse", "--verify", f"{revision or 'HEAD'}^{{commit}}")
        .decode()
        .strip()
    )
    if revision:
        paths = git(repo, "ls-tree", "-rz", "--name-only", commit, "--", INTEGRATION)
    else:
        paths = git(
            repo,
            "ls-files",
            "-z",
            "--cached",
            "--others",
            "--exclude-standard",
            "--",
            INTEGRATION,
        )
    files = {}
    for encoded in paths.split(b"\0"):
        if not encoded:
            continue
        source_name = encoded.decode("utf-8")
        name = source_name.removeprefix(INTEGRATION + "/")
        if name not in REQUIRED_FILES:
            raise ValueError("Unreviewed file in integration inventory")
        if revision:
            files[name] = git(repo, "show", f"{commit}:{source_name}")
        else:
            source = repo / source_name
            if source.is_symlink() or not source.resolve().is_relative_to(
                repo / INTEGRATION
            ):
                raise ValueError("Symlink or escaped integration source")
            files[name] = source.read_bytes()
    # Explicit old inventory is allowed only for an exact historical Git build.
    # Working-tree builds must always contain the complete reviewed panel payload.
    legacy = bool(revision and set(files) == FOUNDATION_FILES)
    catalog = bool(revision and commit == CATALOG_REVISION)
    pre_co = bool(
        revision
        and set(files) == PRE_CO_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "b6531fd42bc0e41192739b6bc589e7b315f85d86",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_reports = bool(
        revision
        and set(files) == PRE_REPORT_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "ae2c7513c152ea6c9613a94c36ad0837618e2165",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_hazards = bool(
        revision
        and set(files) == PRE_HAZARD_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "976140b1cccba1b03014adfcf0e36a9ea7d0e922",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_custom_inputs = bool(
        revision
        and set(files) == PRE_CUSTOM_INPUT_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.1.3-beta.16",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_phone_incident = bool(
        revision
        and set(files) == PRE_PHONE_INCIDENT_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.1.3-beta.17",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_alert_texts = bool(
        revision
        and set(files) == PRE_ALERT_TEXT_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.1.3-beta.23",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_redesign = bool(
        revision
        and set(files) == PRE_REDESIGN_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.1.3-beta.25",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_climate = bool(
        revision
        and set(files) == PRE_CLIMATE_FILES
        and subprocess.run(
            ["git", "-C", str(repo), "merge-base", "--is-ancestor", commit, "0.1.5"],
            check=False,
        ).returncode
        == 0
    )
    pre_direct = bool(
        revision
        and set(files) == PRE_DIRECT_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.2",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_history = bool(
        revision
        and set(files) == PRE_HISTORY_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.3",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_review = bool(
        revision
        and set(files) == PRE_REVIEW_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.7",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_home_check = bool(
        revision
        and set(files) == PRE_HOME_CHECK_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.11",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_guide = bool(
        revision
        and set(files) == PRE_GUIDE_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.12",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_themes = bool(
        revision
        and set(files) == PRE_THEME_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.17",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_practice = bool(
        revision
        and set(files) == PRE_PRACTICE_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.21",
            ],
            check=False,
        ).returncode
        == 0
    )
    pre_review_tools = bool(
        revision
        and set(files) == PRE_REVIEW_TOOLS_FILES
        and subprocess.run(
            [
                "git",
                "-C",
                str(repo),
                "merge-base",
                "--is-ancestor",
                commit,
                "0.2.0-beta.22",
            ],
            check=False,
        ).returncode
        == 0
    )
    manifest = validate_files(
        files,
        legacy=legacy,
        catalog=catalog,
        pre_co=pre_co,
        pre_reports=pre_reports,
        pre_hazards=pre_hazards,
        pre_custom_inputs=pre_custom_inputs,
        pre_phone_incident=pre_phone_incident,
        pre_alert_texts=pre_alert_texts,
        pre_redesign=pre_redesign,
        pre_climate=pre_climate,
        pre_direct=pre_direct,
        pre_history=pre_history,
        pre_review=pre_review,
        pre_home_check=pre_home_check,
        pre_guide=pre_guide,
        pre_themes=pre_themes,
        pre_practice=pre_practice,
        pre_review_tools=pre_review_tools,
    )
    output.mkdir(parents=True, exist_ok=False)
    archive = output / "alarmmesh.zip"
    digest = write_zip(
        files,
        archive,
        legacy=legacy,
        catalog=catalog,
        pre_co=pre_co,
        pre_reports=pre_reports,
        pre_hazards=pre_hazards,
        pre_custom_inputs=pre_custom_inputs,
        pre_phone_incident=pre_phone_incident,
        pre_alert_texts=pre_alert_texts,
        pre_redesign=pre_redesign,
        pre_climate=pre_climate,
        pre_direct=pre_direct,
        pre_history=pre_history,
        pre_review=pre_review,
        pre_home_check=pre_home_check,
        pre_guide=pre_guide,
        pre_themes=pre_themes,
        pre_practice=pre_practice,
        pre_review_tools=pre_review_tools,
    )
    changes = (
        []
        if revision
        else git(repo, "status", "--porcelain", "--untracked-files=all")
        .decode()
        .splitlines()
    )
    inventory = {
        "classification": (
            "local test package; not a published or distribution-approved release"
        ),
        "base_commit": commit,
        "source": "git revision" if revision else "Git-visible working files",
        "local_changes": changes,
        "manifest_version": manifest["version"],
        "layout": "integration-root ZIP; extract into custom_components/alarmmesh/",
        "package": archive.name,
        "sha256": digest,
        "files": [
            {
                "path": name,
                "size": len(content),
                "sha256": hashlib.sha256(content).hexdigest(),
            }
            for name, content in sorted(files.items())
        ],
    }
    (output / "inventory.json").write_text(
        json.dumps(inventory, indent=2) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "package": str(archive.relative_to(repo)),
                "sha256": digest,
                "files": len(files),
            }
        )
    )
    return inventory


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument(
        "--revision", help="Optional earlier Git commit, resolved to a full SHA"
    )
    args = parser.parse_args()
    build(Path(__file__).resolve().parents[2], args.output, args.revision)
