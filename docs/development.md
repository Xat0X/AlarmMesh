# Development

## Supported development environment

Use Linux with Python 3.14 (Docker, a VS Code development container, or WSL).
Home Assistant development and this test suite run on Linux; native Windows
execution is not the supported validation path. Python on Windows may still be
used for editing or simple syntax checks.

The test harness is pinned to `pytest-homeassistant-custom-component==0.13.375`,
which pins `homeassistant==2026.10.4`. This is the tested baseline, not a claim
that every later Home Assistant version is already verified. `hacs.json` declares
the same minimum. Separate [technical compatibility checks](compatibility.md)
also verify exact **2026.11.1** without changing the harness or baseline. Update
the harness and minimum deliberately and rerun checks.
Direct developer tools are pinned; their transitive dependencies are not a full
lockfile. The devcontainer Python image follows the 3.14 tag.

## Complete local validation

From a clean checkout, run **PowerShell 7** with Git and Docker Desktop (Linux
containers), or PowerShell 7 on a Linux Docker host:

```powershell
pwsh -NoProfile -File ./dev/validate.ps1
```

This is the single complete validation route. It parses the PowerShell scripts,
runs focused wrapper-failure tests and Compose validation, installs the unchanged
requirements in Linux Python 3.14, runs Ruff lint/format and the full pytest
suite, runs official hassfest, then invokes the existing compatibility runner for
**2026.10.4** and **2026.11.1**. Independent checks continue after a failure, but
any failed check or cleanup makes the overall result FAIL and the process exit
nonzero. No execution-policy change is needed or made; use the supported shell
and do not bypass an organization policy.

The same route now also runs the packaged panel's DOM tests with exact
**Node 24.22.1**, `npm ci --ignore-scripts` and the committed
`dev/frontend/package-lock.json`. The sole direct frontend test dependency is
Linkedom 0.18.15. It is development-only; no Node/npm dependency, build output
generation or CDN belongs on the HA host. The product ships native ES modules
and CSS under `custom_components/alarmmesh/frontend/`. For a quick local pass:

```sh
npm ci --prefix dev/frontend --ignore-scripts --no-audit --no-fund
npm test --prefix dev/frontend
```

These tests exercise the actual component's navigation, safe text rendering,
push/disconnect lifecycle, group forms/conflicts and Dutch/English context.
Linkedom has no layout engine/native modal implementation: it is not proof of
phone/tablet layout, contrast or native keyboard focus. Use the separate
[panel simulation](panel.md#local-simulation-and-evidence) for those observations.
The Python fixture substitutes only the missing upstream UI-wheel filesystem
root in the pip HA harness; real HTTP routes, panel registration, WebSocket auth,
HA registries and group storage remain in use. Official image runs use their
real bundled frontend and now check **30 runtime + 43 driver** scenarios, including authenticated
panel subscription/group mutations, asset serving, persistent groups, verified
mock control profiles, mixed-provider failure isolation and linking cleanup.
The [linking simulation](linked-sounding.md#reproduce-the-simulation) uses mock
HA action handlers and registry metadata, never an MQTT/ZHA driver or radio.

The first run needs network access for container images and Python dependencies.
Generated `validation-result.json`, per-version sanitized summaries, JUnit XML and
private logs remain in ignored `config/validation/<run-id>/`. Compatibility runs
have their own fresh ignored configuration and internal network. Only exact
run-owned containers/networks are removed. Neither the existing web acceptance
instance nor other projects are used. Review logs locally; only sanitized
compatibility summaries are suitable for CI artifacts. A run's JSON identifies
its HEAD commit and individual checks; it is not a published release.

The existing CI test/hassfest jobs remain; an independent `fail-fast: false`
matrix now calls that same compatibility runner with exact versions. The matrix
uses read-only source/tool mounts, fresh configuration, no published port and
per-run internal networking. Only an explicitly new summary file in runner temp
is uploaded, even after failure; storage, accounts, databases and raw logs are
excluded. Hosted execution for exact a300d39 (244 tests) and bbd767a (249 tests)
was verified on 2026-11-12, including both downloaded compatibility artifacts for
each commit. See the [current acceptance matrix](acceptance-matrix.md).
New local changes still require their own separately authorized hosted run.

The baseline/hassfest containers receive a read-only export of Git-visible files,
including local review changes, rather than the entire working directory. Ignored
web accounts/configuration and `.git` are not mounted. The export stays under the
ignored validation run for local reproduction; it is never a CI upload target.

For a quick subset while editing, open the supplied development container or run
on Linux:

```sh
python3.14 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m ruff check .
.venv/bin/python -m ruff format --check .
.venv/bin/python -m pytest
```

In the supplied container, the environment and dependencies are created by
`postCreateCommand`; run the last three checks from a terminal. No Home Assistant
server starts automatically. For the complete Docker route, use `dev/validate.ps1`
above rather than mounting a working directory containing ignored account data.

## What the checks establish

Tests run real Home Assistant flow and entry APIs using the custom-integration
fixtures: opening and confirming the form, empty entry data, duplicate rejection,
two open dialogs, setup, unload, reload, removal, and the two read-only overview
entities. Tests cover local source changes, availability, stable entity identity,
disabled entities and setup-failure cleanup. AlarmMesh creates no devices or
services. Packaging and translation tests supplement these.
Network sockets are disabled during tests except Unix sockets required by the
local test runtime. No test controls hardware.

The earlier baseline had 235 tests. Seven packaged-image/HA serving tests and
two failure/privacy tests brought a300d39 to **244 tests**, confirmed on GitHub.
bbd767a adds five package-integrity cases, for **249 tests**. All 244
existing tests and assertions, including the 79 pure status tests, remain unchanged.
The new local interface adds backend and packaging regressions after that dated
249-test baseline; its actual final count and results are recorded separately in
the [acceptance matrix](acceptance-matrix.md). Old hosted CI does not cover this code.
Wrapper fault checks
add configuration failure, stale-report rejection, cleanup failure and an
existing output path without requiring Docker or another testing dependency.
Passing pytest on 2026.10.4 is not evidence for another HA version; the complete
route runs both image-based checks separately.

For release preparation, [package/file-update checks](release-package.md) reuse
the same simulation YAML and real HA APIs in additional disposable process runs.
They supplement the single standard validation route with package, replacement
and stopped-file recovery evidence; they are not an alternate pytest system or
installer/HA-backup acceptance. Current outcomes are recorded only in the matrix.

## Restart and failure regression coverage

The earlier suites already cover initial smoke, missing/reappearing sources,
single selection changes, overview identity/customizations, repeated reloads,
and recovery from failures injected into either overview platform's setup.
`tests/test_resilience.py` adds focused step-5 cases without changing production
code or weakening the existing assertions:

| Area | Additional fixture proof |
| --- | --- |
| Restart | Stop one HA instance, read saved config entries and registry through base bootstrap in a new HA instance, preserve custom names/IDs, and use current source states |
| Source registry | Rename/remove an actual simulated HA entity, keep the selected ID fixed as `MISSING`, then explicitly select the new ID through options |
| Options | Repeated swaps and switch-back, save an unavailable source using registry metadata, and reject/cancel edits during active smoke without interrupting tracking |
| Disabled lifecycle | Disable/re-enable the integration; reload with both overviews disabled, then let HA's existing re-enable delay reload them |
| Unload boundary | Change a source during platform teardown; check no old-runtime updates or duplicate processing after unload/reload |
| Failed unload | Inject both False and an exception in a platform's unload, assert `FAILED_UNLOAD` and its reason, retain only the surviving platform, and recover in a new storage-bootstrapped HA instance |
| Unchanged reports | Advance fixture time without changing a source; no arbitrary stale-report threshold turns an explicit off report into a fault |

HA 2026.10.4 rejects in-process reload from `FAILED_UNLOAD`. The regression tests
assert that restriction, rather than forcing entry state or patching HA's recovery
policy. Resolving the fault and restarting HA is the tested recovery route. The
new-instance tests are restart simulations using storage/setup fixtures, not real
process restarts. Manual UI and physical-device validation remain separate and
were not performed for this step.

The GitHub workflow runs lint, format, tests, and official hassfest on push or PR.
Hassfest checks Home Assistant metadata and translations independently of pytest.
To run the official custom-integration validator locally with Docker:

```powershell
docker run --rm --mount "type=bind,source=$($PWD.Path),target=/github/workspace,readonly" ghcr.io/home-assistant/hassfest:latest
```

These checks prove the foundation contract, not real alarm behavior. A manual UI
check in an isolated Home Assistant instance is still useful to inspect translated
texts and remove/re-add the integration; it is separate from automated tests.

## Local Home Assistant files

For a reproducible isolated UI test, use the [MVP acceptance guide and result
list](mvp-acceptance.md). Public examples and guarded start/stop commands are in
`dev/mvp-acceptance/`. The web container publishes only `127.0.0.1:8124` and mounts
the repository integration read-only. Runtime/account data stays under the
already ignored `config/mvp-acceptance/`. Technical checks, a real container
restart and manual UI acceptance are reported separately. Onboarding requires
the user's account input. After user onboarding, the twelve UI scenarios were
executed on 2026-11-11; the guide records observations and remaining scope limits.

`mvp-acceptance.ps1 -Action Check` defaults to **2026.10.4** and accepts an explicit
`-HaVersion 2026.11.1`. Only those two versions are allowed; the version parameter
does not change the web environment. Each technical run uses a new ignored
`config/compatibility/<version>/<run-id>/`, a dedicated internal network, no web
port and read-only product code. It never reads the web instance's account or
storage. Commands, scenarios and reports are in [compatibility](compatibility.md).
For a script syntax check without Docker:

```powershell
$parseErrors = $null
[System.Management.Automation.Language.Parser]::ParseFile(
    (Resolve-Path 'dev/mvp-acceptance/mvp-acceptance.ps1'),
    [ref]$null, [ref]$parseErrors) | Out-Null
if ($parseErrors) { throw ($parseErrors | Out-String) }
```

Use the [installation guide](installation.md) for Marketplace versus older HACS
installation. The [pilot register](read-only-pilot.md) separates user reports from
simulated checks and defines passive follow-up; no live access is part of these
developer commands.

Keep any disposable Home Assistant instance configuration in the ignored `config/`
directory. Never commit `.storage`, credentials, `secrets.yaml`, logs, databases,
or real device/account data. The development container does not mount a live
Home Assistant configuration or expose hardware. LF line endings are normalized
by `.gitattributes` for Windows/Linux collaboration.


## Device catalog and realistic driver checks

[Device support and current evidence](device-compatibility.md) records the complete
inventory method, canonical/variant counts and provider-specific limits. The
reviewed snapshot is `dev/catalog/review.json`; `python dev/catalog/build.py`
generates the runtime literal and model index. `--check` and the catalog regression
tests reject stale output. The development-only `extract.cjs` reproduces the
website filter from pinned official sources; run it only in an ignored research
folder and review differences before changing capabilities.

The single validation route also runs the real HA MQTT/offline ZHA driver phase
on both exact compatibility versions. Official Mosquitto 2.0.22 is development
software, not an installed integration dependency. Its container has no published
port, owns no credentials, uses only synthetic topics on the run's internal
network, and is removed with the run. No coordinator, production broker, radio or
real source is used. Inspect `driver-result.json` separately from mock registry
results. Local tracebacks stay ignored; a failed assertion or cleanup fails the
whole run. Existing web environments remain untouched.

For the separate 16-detector catalog UI fixture:

```powershell
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Mode Catalog -Port 8130 -Action Start
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Mode Catalog -Port 8130 -Action Status
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Mode Catalog -Port 8130 -Action Stop
```

Use only those clearly labelled helpers; no cloud/account connection is needed.
The fixture is mock provider metadata/actions, not the real MQTT driver phase.
It starts with all helpers off. After a review return helpers off and leave
linking off. Runtime/account data stays ignored under `config/catalog-ui/`.
The launcher's existing bridge has outbound access, not LAN-firewall semantics.
Visual access may require user onboarding; never substitute DOM tests for actual
phone/tablet/theme/keyboard observations. The completed representative native UI
review and its limits are recorded in the device support guide.


The current incident-feature working tree uses the same validation route, adding
mock phone/script/self-test regressions and preserving all pre-existing tests.
[Incident evidence and simulation](incident-features.md) records the exact final
counts, ignored local reports and current UI-host limitation; DOM tests are not
visual acceptance. Use `-Mode Incidents -Port 8131` with the existing panel launcher
for the separate event-only/mock-phone instance. No product dependencies changed.

## Household incident layout

From the repository root, run `node dev/frontend/check-household-layout.cjs` with Playwright and Chromium available. Optionally set `ALARMMESH_PLAYWRIGHT` to an installed Playwright module and `ALARMMESH_CHROMIUM` to the local browser executable. This fixture binds only to loopback, blocks external browser requests, and uses synthetic readings. It checks navigation, page errors and width in Dutch and English, light and dark, at 320, 390, 768 and 1280 pixels. It writes results under `config/screens`.

For readback in the actual **Incidents** simulator, use a dedicated signed-in
Playwright profile. Set `ALARMMESH_SIM_PROFILE` to that directory, never a
personal browser profile. Close the other browser using the profile first.
Set `ALARMMESH_PLAYWRIGHT` to the installed Playwright directory. The test
resolves both paths before launch. In a disposable simulator, configure the
two groups described in the [panel guide](panel.md#lokale-proefopstelling--local-simulator).
Name the leak group **Bijkeuken**, the heat group **Wasruimte** and the
simulated smoke siren **Hal**. Run `node dev/frontend/check-group-routes.cjs`
from the repository root. It uses the local Incidents run file, checks the
simulation name, opens each route through its review page and closes
without saving. It checks Home, both editors and both reviews in Dutch
and English, light and dark, at 390, 720 and 1366 pixels. Use the default
HA theme for this test. The browser restores language and light/dark mode.

To check two overlapping phone alerts, run the simulator's pytest environment with `tests/test_water_leaks.py -k two_phone_alarms --basetemp=<new-empty-directory>`. The four cases capture the actual notification links and simulated Home Assistant readings for both phone platforms, with and without the household dashboard. Pass the same directory to `node dev/frontend/check-household-layout.cjs <directory>` to replay the links at phone width. Screenshots and results are written to `config/screens`.

## Beta 26 visual regression tests

Use a memory-limited local Chromium process with Playwright. Set `ALARMMESH_PLAYWRIGHT` to an installed Playwright module if needed. For screenshots, point `ALARMMESH_SIM_ICONS` at a local JSON map of MDI names to SVG paths from the simulator. The browser fixture intercepts requests, serves the packaged UI from disk and uses synthetic data. Reports and PNGs stay under the ignored `config/beta26/<stage>` directory.

```powershell
$views = "home,devices,detector,groups,water,heat,smoke,phones,sound,logbook,maintenance,settings,practice,active,incident,phoneincident,alarmedit,family,empty,faults,small,large,rooms,catalog,support,diagnostics,lowbattery,otheronly,nogroups,nophones,valve,valvelog,largegroups,editor,care,privacy"
$allViews = "$views,devicephones,android,phonepreview,heatdetails,flat,nofloor,unassigned,studio,single,phoneoff,grouproute,scrollalarm"
node dev/frontend/check-redesign.cjs --stage=refine-after --strict=1 --reach=1 --palette=ha --report=results "--screens=$allViews"
node dev/frontend/check-redesign.cjs --stage=refine-interactions --checks=1 --perf=1 --reach=1 --noshots=1 --screens=home --widths=320,390,430,620,768,1366 --strict=1 --palette=ha --report=results
node dev/frontend/check-redesign.cjs --stage=zoom --zoom=2 --widths=720,1024,1366,1920 --noshots=1 --strict=1 --palette=ha
node dev/frontend/check-redesign.cjs --stage=text --text=200 --widths=320,390,768,1366 --noshots=1 --strict=1 --palette=ha
node dev/frontend/check-redesign.cjs --stage=sidebar --sidebar=240 --widths=720,768,1024,1366,1920 --noshots=1 --strict=1 --palette=ha
```

For the final UX comparison, extract the tracked `custom_components/alarmmesh` tree from `f07c7a8` into `config/beta26/refine/base/` preserving its path. Keep the two captures in different directories. Run the same browser command with `--stage=refine-before --initial=1 --palette=ha --report=results` and the following views.

```powershell
$compare = "phones,devicephones,phoneoff,groups,largegroups,grouproute,small,studio,flat,nofloor,unassigned,home,single,active,alarmedit,incident,scrollalarm,faults,devices"
node dev/frontend/check-redesign.cjs --stage=refine-before --initial=1 --palette=ha --report=results "--screens=$compare"
node dev/frontend/check-redesign.cjs --stage=refine-edges --widths=480,540,621,699,700,900,1250,1440 --noshots=1 --strict=1 --reach=1 --palette=ha --report=results
node dev/frontend/check-redesign.cjs --stage=refine-drop --widths=1366 --height=920 --checks=1 --screens=home --noshots=1 --strict=1 --reach=1 --palette=ha --report=results
```

Add `--reach=1` to each layout run to bring every enabled control in the mobile page's scrollable area into view and hit-test it at three heights where it fits. The interaction run also exercises the alarm shortcut, focus during a refresh, manual scrolling away from an input, safe insets and a reduced viewport for keyboard entry. The 1366 × 920 case checks all three points on the detector that takes focus when an arriving alarm removes its practice button. See the [refinement measurements](beta26-ux-refinement.md).

For beta 25 baseline images, extract `custom_components/alarmmesh` at commit `4b0bae3` below `config/beta26/review/snapshot/` with the repository directory structure intact. Use `--stage=before --palette=ha "--screens=$views"`. Baseline findings are recorded separately. Each zoom case uses half the CSS viewport and a device scale of two. The sidebar test reserves the requested width. Inspect representative images of both themes and compare the actual Home Assistant simulator too. See the [design review](beta26-ux-review.md) for what the checks cover.

For the installation test, run the following from the clean candidate commit, using local simulator images and synthetic devices. Each ephemeral Home Assistant container is limited to 1 GiB on an internal network. The script creates a package from Git, checks the previous release, upgrade, restart, fresh installation and file restore, and records its evidence under `config/update-checks/`.

```powershell
./dev/release/check-update.ps1 -HaVersion 2026.10.4 -PreviousRevision 0.1.3-beta.25 -CommittedCandidate
./dev/release/check-update.ps1 -HaVersion 2026.11.1 -PreviousRevision 0.1.3-beta.25 -CommittedCandidate
```

### Indoor climate simulator

Run `tests/test_climate.py` with the Home Assistant test fixtures. For
browser coverage run `node dev/frontend/check-climate.cjs` in the isolated
browser simulator with ALARMMESH_PLAYWRIGHT and ALARMMESH_CHROMIUM set as
for the household layout checks. All requests are intercepted. The test
includes a climate-only home, a mixed home, overnight hours, confirmation,
a reading update during editing and silent practice.
