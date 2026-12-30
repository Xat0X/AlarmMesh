# Install and update AlarmMesh

[English quick guide](help.md) · [Nederlandse hulp](help.nl.md) · [Device lookup](device-research.md) · [Troubleshooting](troubleshooting.md)

**Before you start**, pick one device you can identify by room and confirm which entity reports its alarm. A wet/dry leak input is enough. If you only want room readings, choose **Start with indoor climate only** during setup. You can add alarms later under **Configure**.

[![Install AlarmMesh in Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xat0X&repository=AlarmMesh&category=integration)

AlarmMesh is listed in both the Home Assistant Marketplace and HACS. Use an administrator account and set up your detectors in their own Home Assistant integration first.

## Install from the catalog

| Your Home Assistant version | Where to find AlarmMesh |
| --- | --- |
| 2026.11 or later | Open **Settings → Marketplace**, search for **AlarmMesh**, open it and choose **Install**. |
| 2026.10.4 or a later 2026.10 patch, with HACS installed | Open **HACS**, search for **AlarmMesh**, open it and choose **Download**. |

The button at the top opens the listing in your own Home Assistant. If the Marketplace asks you to connect GitHub, follow its sign-in prompt. If the installer asks you to restart Home Assistant, do so before continuing.

If the Marketplace listing has a blank icon, you can still find **AlarmMesh** by name. The Marketplace fetches artwork from a separate index that syncs periodically. After installation, Home Assistant uses the images bundled with AlarmMesh. [How Marketplace icons work](https://github.com/home-assistant/brands#marketplace-icons)

### Already using AlarmMesh?

**Moving to 0.2.0 from 0.1.5 or a preview?** Use the regular update for this integration. Choose **0.2.0** in HACS if you previously selected a preview. You can turn off pre-releases to stay on the stable channel. Keep your existing entry. After restarting, check your saved rooms, groups, recipients and device actions in **Home → Silent practice**. Discovery of indoor climate readings does not enable climate actions. New groups start with linked sounding off. Review your previous choices before enabling anything else.

See the [English overview](../README.md) or [Dutch walkthrough](../README.nl.md) for a tour of the panel. The guides follow the current code on GitHub. If a feature is missing, compare your installed version with the [release notes](https://github.com/Xat0X/AlarmMesh/releases) and check for updates in your installer.

Back up your Home Assistant configuration before updating. Keep your existing integration. After the update, restart Home Assistant. Reload the panel with **Ctrl+F5** on Windows or reopen the Companion app. Compare the version at the bottom of the panel with the version you installed. If you added dashboard resources manually, [check the module URL](#household-alarms-and-local-evidence).

For a preview release, open **AlarmMesh** in HACS, choose **Redownload** and select an available version from the version list. Enable pre-releases if needed. Check the [release notes](https://github.com/Xat0X/AlarmMesh/releases) before you switch.

## Configure AlarmMesh

Choose only the alarm types you use. The models below are examples. For an input that is missing, open **Add custom alarm input** to check eligibility. A battery value, ppm reading or diagnostic flag cannot serve as a safety alarm.

1. Open **Settings → Devices & services → Add integration**, search for **AlarmMesh** and select it.
2. For smoke monitoring, select the smoke detector entities you want to monitor. Choose a Home Assistant binary sensor with the `smoke` device class, or the matching Zigbee2MQTT source below.
   - **Alecto SMART-SMOKE10** — select **Smoke state**.
   - **AVATTO ZSD20** — select **Smoke sensor state**.
   - **Sunricher SR-ZG9070A-SS** — select **Smoke alarm 1** and **Smoke alarm 2**. When creating a group, include both inputs so that a smoke report on either one is visible.
3. Under **Carbon monoxide (CO) detectors**, choose the local alarm from your device. The Nous E12, Heiman HS1CA-E and HS1CA-E-PLUS publish this alarm through Zigbee2MQTT. Other devices can appear when their integration provides a native CO alarm on a registered device. A ppm reading, a CO₂ sensor or a forwarded Matter alarm is not a local CO alarm. In **Detectors**, filter by **Smoke** or **Carbon monoxide (CO)**, or choose **All** for every selected detector. Open **Alarm groups** and choose **New CO group** under **New group** when more than one alarm type is available. Choose the CO detectors and Companion App phones for that group. Each CO alert opens its own incident. CO does not trigger a linked smoke siren.
4. Under **Water leak detectors**, choose the **Water leak** binary sensor of an Aqara SJCGQ11LM paired through Zigbee2MQTT. In **Alarm groups**, choose **New water leak group**. When several alarm types are available, open **New group** first. Choose the leak detectors and their phones. Leave **Close water valve** empty unless you intend to use this action. Check the valve name, room and entity ID before saving. Recovery never opens it. A wet report opens a leak incident. Each selected phone receives at most one notification request per incident, using its configured priority and sound. Tap it to open that incident. A dry report closes it. If the sensor goes offline while wet, the incident stays open until it reports dry. You can use AlarmMesh with just a leak sensor. [Zigbee2MQTT model guide](https://www.zigbee2mqtt.io/devices/SJCGQ11LM.html)
5. For heat, select a supported heat alarm under **Configure**. You can [choose sirens for a heat group or a smoke group](panel.md) if the devices support it.
6. Open **AlarmMesh** in the sidebar. Check that the detector names and areas are recognizable. Open **Home → Get started**, check one detector and use **Silent practice** to inspect its route without sending commands. To try an audible notification separately, choose **Home → Phones**, pick a phone and alarm type, then select **Test sound**. Confirm only when ready for a potentially loud test. Linked sounding, automatic valve closure and climate actions are off by default.

AlarmMesh supports one configuration entry. To change the selected detectors later, use **Configure** on that entry. If you rename a source entity ID, select its new ID there.

### Check the overview entities

| Detector state | Smoke overview | Source availability |
| --- | --- | --- |
| Every selected source explicitly reports clear | `off` | `complete` |
| At least one source reports smoke | `on` | Depends on whether every selected source is available |
| A source is unknown, unavailable or missing, and none reports smoke | `unavailable` | `incomplete` |

AlarmMesh is a supplementary tool. “No smoke reported” describes the readings available to Home Assistant. Keep certified smoke alarms in service and follow their manufacturer's instructions. For more on interpreting the readings, see the [simulated acceptance guide](mvp-acceptance.md) and [passive pilot](read-only-pilot.md).

## Update or uninstall

- **Marketplace** — Updates appear in **Settings → Updates**. To uninstall, remove the AlarmMesh configuration entry in **Settings → Devices & services**, then open **Settings → Marketplace → AlarmMesh → ⋮ → Uninstall**. Follow any restart prompt. [Marketplace instructions](https://www.home-assistant.io/integrations/marketplace/)
- **HACS** — Open AlarmMesh in HACS to download an offered update. To uninstall, remove the AlarmMesh configuration entry in **Settings → Devices & services**, then choose **⋮ → Remove** on the AlarmMesh page in HACS. Follow any restart prompt. [HACS repository dashboard](https://www.hacs.xyz/docs/use/repositories/dashboard/)

## Back up and recover

Before an owner-authorized update, create a known-good backup in **Settings >
System > Backups** and keep the emergency kit privately. Container's local
backups are under its own configuration's `backups/` directory. They include HA
settings and installed custom integrations, optionally history; they do not
preserve the Docker image or host. Use the supported backup upload/restore flow
on a separate suitable destination, then sign in with the restored account.
Never post archives, keys, account data or `.storage` in an issue.

The [actual disposable exercise](installer-acceptance.md) used an encrypted
HA-created archive and onboarding restore on exact **2026.11.1**, checking saved
selection, customized names/IDs and current simulation-source processing. It did
not test production recovery, a differing-version migration or HA OS/Supervisor.
Record the installed revision before updating and retain the backup until the
replacement is checked. Selecting an older installer revision is not a promise
that arbitrary later schemas can be downgraded.
([Official backup and restore procedure](https://www.home-assistant.io/common-tasks/general/backups/))

For developer installation in a disposable instance, see the [development guide](development.md). For detector selection or display issues, see [troubleshooting](troubleshooting.md).

## Household alarms and local evidence

For heat, gas, high water, manual help and expanded leak support, follow the [device selection, heat migration and household dashboard guide](household-alarms.md). Use **AlarmMesh → Settings → Default phones** to choose recipients for ungrouped detectors. Use **Home → Phones → Privacy and preferences** to manage lock-screen privacy. The household card reads the viewer’s Home Assistant states. Choose the detector’s alarm input in the card editor. Use the per-device report view to preview and download a local observation.

To register the dashboard cards, enable **Advanced mode** in your profile. Open **Settings → Dashboards → ⋮ → Resources**, add `/alarmmesh-assets/dashboard.js?v=0.2.0` as a **JavaScript module** for this build. Use your installed version after `?v=` and refresh the dashboard. If this module already exists, update its URL in place. Add the household card to a dashboard visible to its intended readers.

Tapping a smoke, CO, water or other AlarmMesh incident notification opens that incident for the signed-in user. Home Assistant controls which detector they can see. To set the destination of **Open dashboard** below the incident, enter a local path under **Home → Phones → Privacy and preferences**, for example `/dashboard-home/alarms`. An empty path returns to Home Assistant’s home screen.
