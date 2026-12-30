# <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/0.2.0-beta.23/custom_components/alarmmesh/brand/icon.png" width="44" alt=""> AlarmMesh for Home Assistant

**If the dishwasher leaks tonight, who gets the alert? What if their phone is offline?**

AlarmMesh is a free, open-source integration that brings your fire and water detectors into one view. Choose the people who need to know, then follow the route from the kitchen sensor to their phones without waking anyone. You can do this across brands without building a separate automation for every detector.

[Install with HACS or Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xat0X&repository=AlarmMesh&category=integration) · [Quick guide](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/help.md) · [Check your device](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/device-research.md) · [Nederlands](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/README.nl.md)

![Home shows 15 detectors on three floors. Each room has its own readings, with shortcuts to Silent practice, Phones and Maintenance.](https://raw.githubusercontent.com/Xat0X/AlarmMesh/0.2.0-beta.23/assets/screenshots/overview.png)

*Home on a desktop, using the Aurora theme. All examples use simulated homes. This tour covers the 0.2 series. [Check which features your release includes](https://github.com/Xat0X/AlarmMesh/releases).*

## What changes for your household?

**Before anything happens**, open **Home → Silent practice**. Pick a detector and see who would get the alert, which sirens could join in and which actions would be skipped. Follow the route step by step or see it all at once. No phone, siren, valve or script is activated.

**When an alarm comes in**, the room and detector take priority. Tap the notification to open that incident. If the dryer reports heat while the dishwasher reports a leak, you can follow both separately.

**Afterwards**, search the **Logbook**. See when the leak was reported, what Home Assistant was asked to do and when the sensor reported dry. A sensor going offline cannot clear a leak. An accepted request alone cannot tell you that someone heard an alert or that a valve closed.

<img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/0.2.0-beta.23/assets/screenshots/silent-practice.png" width="31%" alt="Silent practice traces a dryer heat alarm to two phones."> <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/0.2.0-beta.23/assets/screenshots/incident.png" width="31%" alt="Two separate incidents in the laundry room and kitchen."> <img src="https://raw.githubusercontent.com/Xat0X/AlarmMesh/0.2.0-beta.23/assets/screenshots/logbook.png" width="31%" alt="The logbook shows when the dishwasher sensor reported wet and dry.">

## Would anyone still get an alert?

In one example home, **nine detectors have a phone route. All nine depend on the same phone.** Open **Silent practice → Whole home → Simulate an outage** and select that phone. The number of detectors with a phone route drops from nine to zero. The actual settings stay in place.

Use **Dependencies** to find shared destinations, **Why this alert?** to trace a recipient back to a group or default, and **Two alarms** to see what still needs the same siren or valve after one incident clears. Revisit changed routes after replacing a phone. [See the illustrated walkthrough](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/help.md#check-what-happens-if-a-phone-is-offline)

## Choose what you need

### Home and detectors

- **Home** groups rooms by floor. Pin favourite rooms on each floor, switch between cards and a compact list, or search for a room, device or task. Missing readings stay visible.
- Open **Detectors** for smoke, heat, carbon monoxide (CO), combustible gas, leaks, high water and manual alarm buttons. The custom input wizard checks your signal and explains any limitations.
- **Maintenance** brings together battery reports, connection problems, reminders and device checks. Record observations per function. Supported self-tests require separate confirmation.

### Phones, sirens and valves

- **Alarm groups** let you review the route before saving. Smoke groups share one phone list. Other alarm types use group recipients or defaults for ungrouped detectors. A phone in overlapping groups gets one request per incident.
- In **Phones**, review settings by phone or alarm. Add a location hint such as “Behind the dishwasher, on the left.” Choose the priority, iPhone sound or Android channel and speech options. Preview messages and hide private details. **Test sound** sends a real, potentially loud test to one phone after confirmation.
- Link compatible sirens for smoke or heat, run selected scripts for smoke, or request closure of a supported water valve on a leak. In **Water valves**, compare the latest reported position with earlier feedback. Recovery never reopens a valve.

### Indoor climate and dashboards

- **Detectors → Climate** shows CO₂, temperature, humidity, PM1, PM2.5, PM10, VOC/TVOC and VOC or NOx indices where available. View trends, choose readings for Home, practise rules and optionally notify a phone, run a script or control a compatible fan, dehumidifier or AC.
- Use the **Household** dashboard card for selected detectors or the administrator card for incidents. The panel works in English and Dutch on phones, tablets and desktops, with four themes, light and dark modes and reduced motion.

**CO and CO₂ serve different purposes.** A CO alarm belongs with safety detectors. CO₂ is an indoor climate reading. Hiding a reading on Home leaves the sensor and its rules running.

### When something changes

Replace a phone or detector one step at a time, compare room readings over up to 30 days and check expected actions against recorded results in an incident report. [See how to follow up](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/help.md#after-a-change-at-home)

## Start with one detector

1. **Check the input.** Use an administrator account on Home Assistant 2026.10.4 or newer. First connect the detector through its existing integration. Zigbee2MQTT, ZHA, Matter, Z-Wave JS and other supported inputs vary by model and connection. A detector may report an alarm without allowing remote siren control.
2. **Install AlarmMesh.** Find it in HACS or Marketplace where available. Restart Home Assistant, then open **Settings → Devices & services → Add integration → AlarmMesh**. Select the alarm input. To explore climate alone, leave the lists empty and choose **Start with indoor climate only**.
3. **Open Home → Get started** in the AlarmMesh sidebar panel. Check the room, choose recipients if needed and run **Silent practice**. Linked sounding, automatic valve closure and climate actions are off by default. You can use AlarmMesh just to follow reports.

[Install and update](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/installation.md) · [Panel guide](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/panel.md) · [Household, dashboard and climate](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/household-alarms.md) · [Sirens](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/linked-sounding.md) · [Troubleshooting](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/troubleshooting.md)

**Keep certified alarms in service.** AlarmMesh depends on the readings Home Assistant receives. Devices, connections and notifications can fail. Never rely on AlarmMesh alone for safety.

[Report an issue](https://github.com/Xat0X/AlarmMesh/issues) · [Changelog](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/CHANGELOG.md) · [Contribute](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/docs/development.md) · [MIT license](https://github.com/Xat0X/AlarmMesh/blob/0.2.0-beta.23/LICENSE)

Created with ❤️ by [Xat0X](https://github.com/Xat0X).
