# <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/main/custom_components/alarmmesh/brand/icon.png" width="36" alt=""> AlarmMesh for Home Assistant

**Which detector went off, where is it, and who gets the alert?**

A leak under the dishwasher and a heat alarm upstairs need different responses. AlarmMesh keeps both incidents visible, opens the right one when you tap a notification, and lets you check who would hear about each one **before anything happens**.

[Install AlarmMesh](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xat0X&repository=AlarmMesh&category=integration) · [Nederlandse rondleiding](https://github.com/Xat0X/AlarmMesh/blob/main/README.nl.md) · [Check your detector](https://github.com/Xat0X/AlarmMesh/blob/main/docs/device-research.md) · [Releases](https://github.com/Xat0X/AlarmMesh/releases)

![AlarmMesh Home in dark mode. Fifteen detectors are reporting across three floors, with shortcuts to Silent practice, Phones and Maintenance.](https://raw.githubusercontent.com/Xat0X/AlarmMesh/main/assets/screenshots/overview.png)

*Example home with simulated devices. The screens and features shown here are from [0.1.3-beta.30](https://github.com/Xat0X/AlarmMesh/releases/tag/0.1.3-beta.30). The stable release may look different.*

## Try one detector first

1. **Start with a device you already use.** You need Home Assistant 2026.10.4 or newer, administrator access and a supported alarm input. Set it up in its own integration first. A single leak sensor is enough.
2. **Install AlarmMesh** from Marketplace or HACS. To try the version pictured here, select **0.1.3-beta.30** in HACS. Restart Home Assistant, then open **Settings → Devices & services → Add integration → AlarmMesh**. Select the input under its alarm type. [Installation and updates](https://github.com/Xat0X/AlarmMesh/blob/main/docs/installation.md)
3. **Open Home → Silent practice.** Choose the detector. Follow the route to see which phones, sirens or actions would take part and which are off. This walkthrough sends no messages or commands.

You can start with monitoring alone. Linked sirens and automatic water shutoff are off by default.

## Follow an alarm through the house

<img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/main/assets/screenshots/silent-practice.png" width="31%" alt="Silent practice shows two phones for a simulated heat alarm in the laundry room."> <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/main/assets/screenshots/incident.png" width="31%" alt="Home shows two separate incidents, heat in the laundry room and a leak in the kitchen."> <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/main/assets/screenshots/logbook.png" width="31%" alt="Logbook shows when the dishwasher sensor reported a leak and when it reported dry.">

**Before an alarm**, check the route with your household. **During an alarm**, open the detector, room and time from the alert. **Afterwards**, use the Logbook to find the original report, any actions Home Assistant requested and the feedback it received. An accepted command does not prove a phone rang or a valve closed.

## Make it fit your home

- **One view across brands.** Browse by floor, room or detector for smoke, carbon monoxide (CO), heat, combustible gas, leaks, high water and manual help buttons. Missing readings stay visible. A sensor going offline does not clear a leak.
- **Different recipients for different situations.** Send a utility room leak to the people who can respond. Choose phones per group for non-smoke alarms and defaults for ungrouped detectors. All smoke groups share one phone list.
- **Recognizable notifications.** Add a short line such as “Behind the washing machine, next to the drain.” Preview it, hide room names on the lock screen and choose iPhone sounds or Android notification channels. **Test sound** sends a real test to the chosen Companion App phone only after confirmation. Permissions and phone settings affect delivery and sound.
- **Optional device actions.** Let supported sirens sound together for smoke or heat, run selected Home Assistant scripts for smoke, or ask a compatible water valve to close on a leak. AlarmMesh never reopens the valve on recovery.
- **Everyday upkeep.** Check battery reports and unavailable detectors, schedule reminders and record maintenance. Give household members a dashboard card that respects their Home Assistant access.

## Will my devices work?

Start with the exact **model and connection**. Zigbee2MQTT, ZHA, Matter and Z-Wave JS can expose different controls. Reading an alarm, starting a siren and stopping it are separate capabilities. For example, AlarmMesh can read a supported Matter smoke alarm without offering remote siren control.

For a **Nous E12** on Zigbee2MQTT, open **Settings → Devices & services → AlarmMesh → Configure → Carbon monoxide (CO) detectors** and choose the alarm input. If your model is missing, check the [selection guide and custom inputs](https://github.com/Xat0X/AlarmMesh/blob/main/docs/device-research.md) before creating a custom alarm input.

**AlarmMesh supplements certified alarms.** A clear reading only describes what Home Assistant currently reports. Devices, networks and notifications can fail. Keep certified alarms in service and never rely on AlarmMesh alone for safety.

## Explore further

[Household setup](https://github.com/Xat0X/AlarmMesh/blob/main/docs/household-alarms.md) · [Panel guide (NL/EN)](https://github.com/Xat0X/AlarmMesh/blob/main/docs/panel.md) · [Phone settings (NL)](https://github.com/Xat0X/AlarmMesh/blob/main/docs/phone-alerts.md) · [Smoke detector catalog](https://github.com/Xat0X/AlarmMesh/blob/main/docs/device-catalog.md) · [Linked sirens](https://github.com/Xat0X/AlarmMesh/blob/main/docs/linked-sounding.md) · [Troubleshooting](https://github.com/Xat0X/AlarmMesh/blob/main/docs/troubleshooting.md)

[Report an issue](https://github.com/Xat0X/AlarmMesh/issues) · [Changelog](https://github.com/Xat0X/AlarmMesh/blob/main/CHANGELOG.md) · [Contribute](https://github.com/Xat0X/AlarmMesh/blob/main/docs/development.md) · [MIT license](https://github.com/Xat0X/AlarmMesh/blob/main/LICENSE)

Created with ❤️ by [Xat0X](https://github.com/Xat0X).
