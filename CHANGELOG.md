# Changelog

## 0.2.0 — 2026-12-30

- Follow smoke, heat, carbon monoxide, combustible gas, water leaks, high water and manual alarms by room and floor. Active incidents take priority. Review recovery and compare expected actions with recorded feedback.
- Explore **Indoor climate** for CO₂, humidity, temperature, particles and supported air quality readings. Compare rooms, choose what appears on Home and practise rules silently. Notifications and compatible device actions are optional.
- Use **Silent practice** to walk through one detector or check the whole home. Simulate an outage, compare two alarms and see why a phone would receive an alert. Check dependencies and changed routes without sending commands.
- Review linked sirens, water valve positions, phone profiles and recipients. A request alone cannot confirm physical activation or delivery. A leak recovery never reopens a valve.
- Personalise the updated English and Dutch panel with favourite rooms, four colour themes and reduced motion. Review replacement devices, maintenance and the illustrated guides.
- This stable release includes the behaviour of 0.2.0-beta.23. Linked sounding, automatic valve closure and climate actions remain off by default. Existing choices are preserved. See [installation and updates](docs/installation.md) for dashboard resources and refresh instructions.

## 0.2.0-beta.23 — 2026-12-30

- Refresh the AlarmMesh icon and wordmarks, both language tours, installer guidance and in-panel help. Add illustrated examples of silent practice, climate and whole-home checks.
- Simulate loss of one or more phones, sirens or valves across the home. Compare each detector’s remaining destinations and open the original route.
- Review dependencies, including a single shared phone, unavailable destinations, conflicting profiles and missing test records. Intentional choices stay separate.
- Open **Why this alert?** from a detector or phone to see the effective settings and how overlapping groups affect delivery requests.
- Revisit a changed drill even when the number of phones stays the same. New local records compare phone choices, sound, priority, sirens, valves and extra actions.
- Practise two alarm types or two water leaks together. Clear either detector first to check which requests remain relevant.
- **Water valves** keeps the latest reported position, earlier closure reports and linked leak detectors together. A request alone cannot establish closure.
- Navigate back to the same selection and scroll position. Active alarms take priority. Linked sound and climate actions remain off by default.

## 0.2.0-beta.22 — 2026-12-30

- Follow a silent drill on your own floors. Open a room for the detector details or switch to **List** without restarting the walkthrough.
- Try **What if something goes offline?** to remove a source, phone, siren or valve from the exercise. Add a second detector of the same kind to see shared destinations and separate incidents. These changes last only in the open drill.
- Individual drills and the whole-home check use the same route assessment across all seven alarm types. The phone preview includes the reason, text, urgency and sound or channel when available. Privacy preferences still apply.
- Water incidents show a close request separately from position feedback. The current FK-BV05 percentage appears only with a matching position source. Recovery never reopens a valve.
- Review opened, viewed and completed drills and changes in destination counts on this device. Choose automatic, reduced or disabled motion in **Settings → Colour theme and motion**.
- Linked sound and climate actions remain off by default. A drill sends no commands or notifications. Physical operation and phone delivery require separate checks.

## 0.2.0-beta.21 — 2026-12-30

- Choose **Full route** to see a silent smoke drill at a glance, or **Step by step** to follow the source, siren start requests, phone notifications and any extra actions. Pause, go back, skip ahead or replay without sending commands.
- Follow the same guided view in other silent drills. An unavailable receiver stays visible without an animated signal. The sequence illustrates the route and does not predict timing or confirm activation.
- Keep the current destination in view on small screens. With reduced motion enabled, the guide starts with manual navigation.
- Highlight a newly pinned room and route changes in the group review. Active alarms still take priority over practice.

## 0.2.0-beta.20 — 2026-12-30

- Keep all four mobile navigation buttons visible when the available screen space changes, including after closing the keyboard, switching views or rotating the phone.
- Preserve the reader's scroll position when a status update refreshes a list after scrolling past the search box.
- Open Climate from Home or the Climate tab in Detectors. Unavailable readings appear as a count on the tab. A pinned Home shortcut replaces the extra link next to floors.
- Check how many readings appear on Home, arrange readings separately from floors, and open configured climate rules in a filtered view.
- Simplify detector counts, clarify ungrouped lists and distinguish cancelling a sound test from closing the editor.

## 0.2.0-beta.19 — 2026-12-30

- Whole-home check groups follow-up tasks and links to the affected controls.
- Review phone and detector replacements one change at a time, with explicit confirmation and compatibility checks.
- Incident reports compare retained alarm-time destinations and recorded results. Download a private report or copy an anonymous comparison.
- Local silent drill history shows route changes and optional on-screen reminders after 30 days.
- Arrange Home with three density options, floor ordering, favourite rooms, shortcuts and optional account colour sync.
- Compare daily readings across rooms for up to 30 days. Review hidden sensors with enabled rules and potential action overlaps.
- Avoid rebuilding settings for isolated numeric updates. Exercise reconnection and larger synthetic installations with 100, 250 and 500 sensors.

## 0.2.0-beta.18 — 2026-12-30

- Settings now offers four colour themes with live previews. Aurora is the default, with Dune & Pine, Graphite & Gold and Classic available for each account in the current browser or app. All four follow Home Assistant light and dark mode, including dashboard cards and the phone incident view.
- Home gives active incidents priority and groups frequent tasks in a compact navigation area. Keyboard users can jump directly to the page content.
- Detector details show the configured route with less repetition. Groups, phone settings, maintenance, incident details and the logbook share clearer labels and controls.
- Organise Home separates visibility for everyone from personal favourites, ordering and optional account sync. Resetting a layout has its own explanation.
- Light and dark themes share spacing, focus and status conventions across phone, tablet and desktop. Existing alarm behaviour and opt-in defaults are unchanged.

## 0.2.0-beta.17 — 2026-12-29

- Whole-home check separates missing destinations from intentional local choices and opens the affected settings directly.
- A detector shows a clickable route to groups, phones, sounders, scripts and water valves. The group review compares effective profiles and flags last-phone and priority changes.
- Personalise room readings with favourites, ordering and optional account sync. Filter shared visibility by metric. Load a 24-hour mini chart on demand.
- Recognised FrankEver FK-BV05 devices have read-only diagnostics and an anonymous report.
- Filter the logbook by floor, room and alarm type. Inspect elapsed times and copy an anonymous incident timeline.
- Linking, valve closure and climate actions remain off by default. Simulator evidence covers software behaviour only.

## 0.2.0-beta.16 — 2026-12-28

- Home highlights missing readings and unavailable destinations, with a separate list of detectors without phone alerts. Live incidents take priority.
- Review added, removed and retained destinations before saving or deleting an alarm group. Overlapping groups and fallback recipients are included.
- Experimental FrankEver FK-BV05 support for standard Zigbee2MQTT discovery. Requires a recognised main switch and a paired position reading. Close only, explicitly selected by the user.
- Follow phone requests, valve feedback and recovery on the incident timeline. An accepted request is not proof of delivery.
- Organise indoor climate across filtered pages, set local short names and choose which measurement appears first. Recent changes can display a direction without loading history.
- Linking, automatic valve closure and climate actions remain off by default. Existing choices are preserved.

## 0.2.0-beta.15 — 2026-12-28

- Home shows detector counts by type when quiet. Missing or uncertain readings stay visible beyond the first five in a single room. Detector problems take precedence over climate notices on the same floor.
- Clearer mobile shortcuts, detector readings and daily event counts. Favourite buttons stay inside their own room cards on single-floor dashboards.
- Ordinary numeric climate updates preserve focus in Home, Rooms and the logbook. Changes to alarms, sensor availability, rules or recorded events trigger a full refresh.
- If the first reading takes over 12 seconds you can retry or keep waiting. A superseded connection cannot replace newer data.
- No changes to stored settings. Linking and automatic climate actions remain off by default.

## 0.2.0-beta.14 — 2026-12-28

- Choose an optional Monday maintenance summary and get a reminder 30 days before a detector's manually entered replacement date.
- Monitor prolonged loss of readings across all seven alarm types. Choose whether to receive recovery messages and allow 5 minutes to 24 hours before reporting an outage.
- Get a warning on another selected maintenance phone if an active Companion notification route disappears from Home Assistant.
- New options are off by default. Existing choices are preserved. Active alarms take priority over maintenance. Detector linking and automatic indoor climate actions stay off by default.

## 0.2.0-beta.13 — 2026-12-28

- **Get started** on Home and in Settings guides you through a detector, phone choices, an optional alarm group and silent practice. Search by detector or room, or find the right Home Assistant list for each of the seven alarm types.
- See whether shared smoke settings, group recipients or defaults apply. A new group opened from the guide preselects only the detector, without enabling linked sounders or other actions.
- The guide never starts a test or sends an alert on its own. Real alarms take priority. Detector linking and automatic indoor climate actions remain off by default.

## 0.2.0-beta.12 — 2026-12-28

- Open Maintenance → Whole-home check or choose Whole home in Silent practice. Compare safety detectors, available phone routes, linked sirens, battery reports and water shutoff in one read-only view.
- Expand a detector to see where a hypothetical alarm would go, why a destination is skipped and which actions wait for recovery. Search by detector, area or recipient. Missing phone choices have their own filter.
- A live alarm takes priority. The preview runs no actions. Detector linking and automatic indoor climate actions remain off by default.

## 0.2.0-beta.11 — 2026-12-27

- Custom alarm input now explains which signal to choose for a manual alarm. It identifies motion, presence, door and window sensors, diagnostics, battery readings and mismatched alarm types, with a way to correct the choice in place.
- The same guidance is available in English and Dutch during setup and when adding an input later. Detector linking and automatic climate actions remain off by default.

## 0.2.0-beta.10 — 2026-12-22

- Maintenance now shows smoke, CO, leak and other detectors in matching cards. Active readings, unavailable devices and maintenance warnings appear first.
- Battery icons reflect the reported charge. Missing or invalid percentages appear as unknown unless the device reports a low battery.
- Review phone alerts and check reminders at the top of Maintenance. Expand a reminder to edit it or choose a smoke detector to add one.
- Detector linking and automatic climate actions remain off by default.

## 0.2.0-beta.9 — 2026-12-21

- Home and Detectors → By room now share room cards grouped by floor. Switch to a compact view, star rooms and collapse quiet floors.
- Open a chart directly from a reading. Outdoor temperatures share a range per unit, with separate sources on demand. Technical readings and extra measurements expand in place.
- Detector issues and active or pending climate rules take priority over favourites. Display preferences do not change sensors, detector linking or climate actions. Both automation options remain off by default.

## 0.2.0-beta.8 — 2026-12-21

- See why an incident remains active, inspect the last state change and open its Home Assistant entity. Marking an alarm as seen leaves all outputs untouched.
- Optionally keep a recovered incident visible until an administrator closes it. Enable this per group for future incidents. New alarms always take priority.
- Routes adapt to the number of detectors, rooms and floors. The footer keeps a short warning visible and expands for full safety information.
- Detector linking, manual follow-up and automatic climate actions remain off by default.
- [Incident follow-up guide](docs/household-alarms.md#following-up-an-incident)

## 0.2.0-beta.7 — 2026-12-20

- **Choose readings** is now available from Home, Detectors and Settings. A compact list helps households with many readings. The panel shows its version and offers to reload when the integration reports a different version.
- Silent practice shows saved phones and controls even when actions are off, with a separate explanation of what would actually run.
- Pick supported AC fan modes or fan percentages. Starting a stopped AC in fan-only mode needs an explicit start speed. Automatic climate actions and detector linking stay off by default.
- Delete a group from its card with confirmation. Review unused default phones separately and clear them without deleting group recipients. Water contact confirmation now explains when to check the box.
- [Household guide](docs/household-alarms.md#choosing-readings-for-home)

## 0.2.0-beta.6 — 2026-12-20

- Choose which climate readings appear on Home and its floor cards. The **On Home** switch is available for each reading under **Detectors → Climate**.
- Hidden cards stay available in grey under **Hidden**. The preference is shared across devices and survives a restart. Changing it leaves the Home Assistant sensor, history, rules and actions untouched.
- Room cards use shorter labels and fill the available space. Select a climate card title to inspect its original sensor name and entity ID.
- [Choosing readings for Home](docs/household-alarms.md#choosing-readings-for-home)

## 0.2.0-beta.5 — 2026-12-20

- Find readings by room, measurement or sensor in quick search. Open a chart directly from a matching log entry, refresh it or move to the rule and silent practice.
- Spot missing readings and action problems with **Attention**. See where to add water leak detectors and when a compatible device can be controlled without a script.
- Browse large climate installations in pages of 24. Search covers all pages. Live updates preserve your place in the chart.
- Reuse the same admin panel data during a single update. Linking and automatic climate actions remain off by default.
- [User guide](docs/household-alarms.md#indoor-climate) · [Simulator checks](docs/usability-beta5.md)

## 0.2.0-beta.4 — 2026-12-19

- See safety and indoor climate readings together by floor and room on Home. Active safety incidents take priority.
- Open a reading for a 24-hour or 7-day chart with minimum, average, maximum, current thresholds and logged action requests.
- Load only the selected sensor on demand. Live monitoring works without Recorder. Linking and automatic climate actions remain off by default.
- [Room readings and chart guide](docs/household-alarms.md#room-readings-and-history)

## 0.2.0-beta.3 — 2026-12-19

- Start a climate rule with editable examples for ventilation, humidity, temperature, frost or air quality. New rules start with automatic actions off.
- Select a supported fan, air purifier, dehumidifier or AC directly. Keep existing scripts or use phone alerts alone. One enabled direct rule per device prevents competing commands.
- Use **Silent practice → What if…** to vary the reading, time and duration without sending a command. See the waiting period, intended actions and recovery.
- Check command feedback on the climate card and in the logbook. Automatic restoration requires a matching Home Assistant state report and unchanged controls in the current session.
- [Setup and recovery guide](docs/household-alarms.md#direct-device-control)

## 0.2.0-beta.2 — 2026-12-18

- Find indoor climate readings by room, floor, name and status under Detectors. Add detector now guides you to the right setup path.
- Monitor temperature, humidity, PM1, PM2.5, PM10, VOC / TVOC and supported VOC and NOx indices alongside CO₂. Choose above or below, a hold time, schedule and separate recovery threshold.
- Silent practice shows the current reading, timer, restrictions and recovery without running actions. Detector linking and climate actions remain off by default.
- Confirm a recognized water leak detector directly from the custom input wizard without creating a duplicate input.
- [Setup and compatibility guide](docs/household-alarms.md#indoor-climate)

## 0.2.0-beta.1 — 2026-12-17

- Keep the selected alarm type, input and name on wizard errors. Explain why a leak channel was rejected and where to configure supported wet/dry contacts (#6).
- Indoor climate starts with CO₂ in ppm. Choose a sustained threshold, recovery point, schedule, optional phone notifications and ventilation scripts. Review a rule without sending anything. Climate actions default to off (#5).

## 0.1.5 — 2026-12-15

- Silent practice flags unavailable, missing and unknown readings when choosing a detector and on the floor map. Skipped receivers have no active arrow.
- Incident routes distinguish a start request from matching activation feedback, including late reports. The incident timeline keeps related command and feedback records together.

## 0.1.4 — 2026-12-15

- The panel now uses one layout across phones, tablets and desktops. Browse rooms by floor, find a task or phone with quick search, and review multiple active incidents.
- Review phone recipients by alarm or by phone, add a personal line per detector and test the selected sound on a single phone after confirmation. Silent practice sends nothing.
- Smoke and heat groups can share supported sirens. Water leak groups can request closure of a compatible water valve. Both options are off by default.
- Logbook loads 100 events at a time. The custom input wizard guides recognized devices to their detector list. The integration declares its HACS categories.
- [Release notes and upgrade instructions](docs/releases/0.1.4.md)

## 0.1.3-beta.30

- Unified page headings, view switches, navigation, dialogs and expandable sections across the panel in both themes.
- Switch between detectors and rooms or between groups and phones from the same place. Settings groups related actions and makes setup and support easier to find.
- Detectors and Logbook now share a search and filter layout. See active filters, clear them next to the result count and use the full width for events.
- Added HACS manifest categories for smoke and CO alarms and water leak detection. Alarm routing, automatic actions and saved preferences are unchanged.

## 0.1.3-beta.29

- Mobile navigation now fits the space available inside Home Assistant from the first load. Switching tabs scrolls only the panel content on narrow screens.
- Rooms are grouped by floor, with separate readings by alarm type, alerts first within a room, and unassigned rooms last. Open any room for the full list of detectors.
- Settings now keeps phones and defaults together, with a separate list of household tasks. Expanding phone history keeps the other column in place.
- Added first-open and mixed-room regression checks. Alarm logic, device actions and saved preferences are unchanged.

## 0.1.3-beta.28

- **Quick search** opens tasks, detectors, groups and selected phone routes from the panel header.
- **Test sound** previews the current selection on one phone before saving, with an explicit confirmation. Tests respect room privacy, are blocked during alarms and leave routing and urgency unchanged.
- Eleven additional English Companion recordings for iPhone, filtered by alarm type. Android keeps notification channels and offers a separate voice sample. The existing saved smoke notification test remains under More phone options.

## 0.1.3-beta.27 — 2026-12-12

- **Logbook** opens with the 100 most recent events. Use **Older events** and **Newer events** to browse the rest. Search and filters still cover the full retained history.
- The smoke and sounder history now renders when expanded, with 100 events per page. Start counts still cover the entire selected period. Alarm processing, retention and existing settings are unchanged.

## 0.1.3-beta.26 — 2026-12-12

- **Home** leads with live incidents or a floor-by-floor overview. Select rooms and floors, follow an alarm or battery warning, or open Phones, Maintenance or Silent practice directly. Small homes show rooms or individual detectors beside the summary on wide screens. Mobile navigation has its own space. Active incidents stay reachable when you scroll.
- **Alarm groups** shows who can start an alarm, which phones are included and which supported actions are enabled. Expand a compact card for the full route or edit any section directly. Review all changes before saving. An incoming alarm can interrupt an editor and you can return to your choices. Smoke phone settings remain shared. Linked sounding and automatic water shutoff still start off.
- **Phones** lets you edit recipients, sound and priority from both **By alarm** and **By phone**. Labels distinguish active, inherited, disabled and unused choices. Inspecting a phone keeps its selection unchanged. The iPhone and Android previews respect privacy and send nothing.
- **Detectors** adds floor filtering and grouping. **Logbook** adds text search, clearer valve results and temporary practice entries. **Maintenance** brings issues to the top with compact detector details.
- New light and dark themes, responsive dialogs, keyboard navigation and a refreshed [household display](docs/household-alarms.md). If you registered the optional dashboard resource, update its existing URL to `/alarmmesh-assets/dashboard.js?v=beta26-r2`. [Panel guide](docs/panel.md)

## 0.1.3-beta.25 — 2026-12-11

- [Water leaks and the main valve](https://github.com/Xat0X/AlarmMesh/issues/3). Open **Alarm groups → Close water valve** on a leak group. Check the valve name, area and entity ID for each detector. Only registered water valves with close support qualify. Overlapping leaks share one request. The logbook distinguishes dispatch, reported closure, failure and missing confirmation. Phones run independently. Recovery never opens a valve.
- [Heat and smoke](https://github.com/Xat0X/AlarmMesh/issues/4). Choose heat detectors that start an alarm and the supported smoke sirens that should sound. Smoke groups can also use a supported heat siren. The original alarm type, phone text and incident link stay with the source. Shared sirens wait for all involved incidents to clear before an eligible automatic stop.
- Both actions start off. Review the route in the group editor or run **Silent practice** without sending any commands. Existing groups and the shared smoke phone list remain in place. See the [setup guide](docs/panel.md#waterkraan-sluiten--close-water-valve).

## 0.1.3-beta.24 — 2026-12-08

- **Add custom alarm input** recognises detectors that a regular detector list already supports, using the same check as that list. Choosing the alarm entity of a Nous E12 now explains that it belongs under **Configure → Carbon monoxide (CO) detectors**, links to the AlarmMesh page and keeps your alarm type and entity selected. A detector AlarmMesh already follows is reported as followed. Battery, test and measurement entities are no longer offered as the detector. [Issue #1](https://github.com/Xat0X/AlarmMesh/issues/1)
- More iPhone sounds under **Phones**: the standard sound, iOS alarm tones (import them first) and English spoken alerts, grouped and marked **English**. CO and water offer only fitting sounds. Your own imported sound stays available. Android shows the notification channel AlarmMesh uses and where to change its sound. Sound and critical alert remain separate choices; the summary names the sound and whether it comes from the group or the default.
- **Text on phone** per detector, with a live preview. Your words appear below the title of that detector's active alarm, never in recovery or test alerts. With **Hide names and rooms** on, the words are not sent and a room-naming voice plays without the room. The text stays with the detector after a rename, not with a replacement device.

## 0.1.3-beta.23 — 2026-12-08

- New panel design for light and dark themes. Every state has a symbol and a word as well as a colour: **Alarm**, **Fault**, **Unknown** and **Restored**. Leak and water-level readings keep their own words and never mention smoke.
- **Home** shows the current situation and its main action first. On a wide screen the shortcuts sit beside it and every floor gets its own column. With two alarms at once, the title counts them. Each alarm card names the alarm type, place, detector, start time and the phones that accepted the alert.
- Each **Alarm groups** card lists its detectors and phones, and each list has its own **Change** button. Smoke groups still share one phone list. **Detectors** lists readings that need attention first.
- An open incident shows the other active incidents beside it on a wide screen and directly below the alarm on a phone. On a phone, dialogs open at full width and follow the on-screen keyboard. Water leak, CO and other group editors keep **Cancel** and **Review group** at the bottom, as smoke groups already did. Detector linking stays off by default.

## 0.1.3 — 2026-12-07

- Stable release of 0.1.3-beta.1 to 0.1.3-beta.22. AlarmMesh now handles CO, water leak, heat, gas, high-water and manual help alarms alongside smoke, each with its own incidents, groups and phone recipients. The panel shows your home by floor, with silent practice and phone settings one tap from **Home**. See the [release notes](docs/releases/0.1.3.md).
- No functional changes since 0.1.3-beta.22. Detector linking stays off by default for new groups.

## 0.1.3-beta.22 — 2026-12-07

- The **Phones** shortcut on **Home** opens a new **Phones** view under **Alarm groups**. It shows who receives each alert per alarm type and group, and the default phones for detectors without a group. Select a line to change it.
- On a smoke group card, **Sound together** and **Extra smoke actions** open the group editor at that section. Opening a section switches nothing on; linking stays off by default. Each smoke group has its own **Silent practice**. With a single detector, **Silent practice** on Home opens its route directly. Narrow screens show the shortcuts above the floor list.
- Water leaks and other alarm types appear in the **Logbook** under their own type, for example **Water leaks · Water leak reported**, instead of as smoke detector events. Homes with only leak sensors no longer show smoke filters or the smoke phone card.

## 0.1.3-beta.21 — 2026-12-06

- The Heiman HS1SA-E with Lover firmware can now sound with a smoke group through ZHA. Select the detector and confirm its **Siren** in the group. Linking is off by default.
- AlarmMesh requests up to 60 seconds of sound. It can stop a siren it started once the initiating detectors and the Heiman report clear. The group stop button can stop it earlier while the Heiman itself reports clear. A manually started siren stays under manual control. [Issue #2](https://github.com/Xat0X/AlarmMesh/issues/2)

## 0.1.3-beta.20 — 2026-12-06

- **Detectors** shows how many devices have a usable reading. Search by detector or room, filter by alarm type, or browse the compact room list.
- **Alarm groups** lets you search detectors and phones separately. Use **Selected only** to check your choices and review who will receive each alert before saving. Smoke groups share one phone list. You can edit it from a smoke group and return to your unfinished group. Detector linking is off by default for new groups.
- **Logbook** groups events by day in the Home Assistant time zone. Filter by category and open an event to see the detector, room and group.

## 0.1.3-beta.19 — 2026-12-06

- Open **Home** to see a house diagram labelled with your Home Assistant floors and a room-by-room detector list. Rooms without an assigned floor remain in the list. When alarms are active, their incidents take priority.
- Move between **Home**, **Detectors**, **Alarm groups** and **Logbook** using the same top navigation on desktop and phone. Home includes shortcuts to silent practice, phone recipients by group and maintenance.
- Tapping a phone alert opens its incident even when multiple alarms are active. Detector linking is off by default for new groups.

## 0.1.3-beta.18 — 2026-12-06

- When there are no active alarms, the overview shows your detectors by Home Assistant floor. Detectors without a floor remain visible.
- During an alarm, active incidents take priority. Tap a phone alert to open the incident that triggered it, including when several alarms are active.
- Configure groups by alarm type and review the selected detectors and phone recipients before saving. Smoke groups show which phone settings they share. Detector linking is off by default.

## 0.1.3-beta.17 — 2026-12-06

- Add an unlisted detector from the AlarmMesh integration settings by choosing its Home Assistant entity, alarm type and recovery reading. Water-level meters accept separate alarm and recovery thresholds. The Bacchus meter also checks its fault signal and waits for a new reading after recovery.
- Select **Alarm 1 + 2** for the Sunricher SR-ZG9060B-CS CO detector and four dual-input leak detectors. Either input opens one incident, and each selected phone receives one alert request. Both inputs must clear before the next incident.
- Added leak and gas profiles and expanded the [compatibility guide](docs/device-research.md) with setup steps for Zigbee2MQTT and native Home Assistant devices.

## 0.1.3-beta.16 — 2026-12-03

- Eight Zigbee2MQTT detector profiles cover heat (Heiman HM-5HA-E), leaks (Heiman L1-E, HYSYIOT HS222Z, Nous E13 and Sygonix W08-Z10T), carbon monoxide (Heiman HS-720ES-ZB and Lincukoo E04CF-Z10T) and high water (Bacchus Water_Station). For the Nous E13 and Sygonix W08-Z10T, use the wet-electrode input when wet means a leak in your installation.
- The [device compatibility guide](docs/device-research.md) lists inputs and limitations by model and connection. It distinguishes documented capabilities, simulator checks and observations on physical devices.

## 0.1.3-beta.15 — 2026-12-02

- The **Incidents** screen puts active alarms and missing detector readings at the top. During simultaneous alarms you can see both sources and their rooms before the route maps.
- The three most recent previous incidents are visible in a compact list. Select a row to open the original incident, including the dry report after a water leak. Older incidents, event details and test results remain accessible from the same screen.

## 0.1.3-beta.14 — 2026-12-02

- Open **Silent practice** from a CO or water leak group with a single button. A group with one detector opens its route immediately. For larger groups, choose which detector to practise with.
- Scan detector names, rooms, battery levels and alarm states in a compact list. Select a smoke detector for details or use **Route** to preview what happens when it reports smoke.

## 0.1.3-beta.13 — 2026-12-02

- Choose recipients, priority and sound together when editing a detector group. The route preview shows the alert each phone will receive, including when groups overlap.
- New water leaks request a critical alert on selected iPhones by default. An explicit ordinary water preference is preserved. Choose the standard sound, an English Alexa water announcement or an imported sound, and adjust critical volume per phone.

## 0.1.3-beta.12 — 2026-12-01

- See active alarms and incomplete readings at the top of Overview. Expand the readings by alarm type to inspect detectors reporting clear.
- Reach Activity from the header and browse events by day. Open **New group** in Groups to choose an alarm type.
- The panel and household dashboard cards use a shared visual hierarchy across phone and desktop, with distinct text and icons for alarms, incomplete readings and quiet conditions.

## 0.1.3-beta.11 — 2026-12-01

- Preview which phones receive a detector’s alert as you edit its group. Groups and silent practice now cover heat, gas, high water and manual help as well as smoke, CO and leaks.
- Open another active incident directly from a phone alert and use Back to return to the original detector.
- The household dashboard shows active detectors first and groups unavailable readings under one count. After a connection or account change it waits for fresh readings.

## 0.1.3-beta.10 — 2026-11-30

- Create water leak and carbon monoxide (CO) groups with their own Companion App phones. A detector in overlapping groups sends each chosen phone one alert per incident.
- Use Silent practice beside a detector to see its groups and planned recipients on screen. Linked sounding remains off by default.
- Detector setup now asks only which inputs to monitor. Existing phone selections remain the defaults for ungrouped detectors. Manage default recipients and phone alert preferences in AlarmMesh Settings.

## 0.1.3-beta.9 — 2026-11-30

- Add read-only heat, gas, high-water and manual help incidents, expanded leak profiles and confirmed native moisture inputs.
- Add per-hazard phones, lock-screen privacy, household dashboard selection, a searchable model matrix and downloadable local test reports.

## 0.1.3-beta.8 — 2026-11-30

- Show a self-test started outside AlarmMesh in Activity for selected Heiman HS1SA-E-PLUS and S1-M smoke detectors on Zigbee2MQTT. When the test sensor changes from off to on, AlarmMesh records the detector name and time. The test alone sends no phone notification or linked sounder command.

## 0.1.3-beta.7 — 2026-11-29

- Monitor the Aqara SJCGQ11LM leak sensor through Zigbee2MQTT. Each wet sensor opens a separate incident with an optional standard phone notification. An open leak stays visible during a connection loss and clears when the sensor reports dry.

## 0.1.3-beta.6 — 2026-11-29

- Record voluntary observations per smoke or CO detector function. The panel keeps reports locally and previews exactly what the user can copy.

## 0.1.3-beta.5 — 2026-11-29

- Follow a smoke or carbon monoxide (CO) report by floor in Silent practice and on the incident screen. Detectors use their Home Assistant floor assignments. Phones appear together below the floors.
- In a smoke drill, add a second source to see shared destinations. During an incident, the map shows recorded sounder requests, device feedback and phone notification results for that incident. Linked sounding stays off by default.

## 0.1.3-beta.4 — 2026-11-29

- Choose a device's native carbon monoxide (CO) alarm in Home Assistant. Simulator coverage includes the Heiman HS1CA-E, HS1CA-E-PLUS and Nous E12 via Zigbee2MQTT.
- Use **All**, **Smoke** or **Carbon monoxide (CO)** under **Detectors**. A combination detector shows both readings together. Simultaneous smoke and CO incidents clear independently.

## 0.1.3-beta.3 — 2026-11-28

- Monitor a **Nous E12** through Zigbee2MQTT as a carbon monoxide (CO) detector. Each detector has its own CO incident. Select Companion App phones to receive a CO alert that opens that incident.
- An unavailable reading keeps an active CO incident open until the detector reports clear. The E12 is selectable only under carbon monoxide. Its CO reports do not activate smoke groups.

## 0.1.3-beta.2 — 2026-11-26

- Select **Smoke sensor state** on an AVATTO ZSD20 connected through Zigbee2MQTT. AlarmMesh reads its `alarm` and `normal` reports directly.
- Select both **Smoke alarm 1** and **Smoke alarm 2** on a Sunricher SR-ZG9070A-SS and add them to the same group. Either input reporting smoke keeps the group in alarm. If one is unavailable and the other is clear, the group shows an indeterminate smoke status.

## 0.1.3-beta.1 — 2026-11-25

- Choose the Alecto SMART-SMOKE10 Zigbee2MQTT **Smoke state** sensor directly as a smoke source. The overview and groups show smoke for `alarm`, no smoke for `normal`, and incomplete information while the detector is unavailable.

## 0.1.2 — 2026-11-24

- Maintenance reminders use Home Assistant’s loaded time zone when saving, snoozing and scheduling. Reminders follow the local calendar and fall due at 09:00, including across daylight-saving changes.

## 0.1.1 — 2026-11-21

- Open AlarmMesh in your Home Assistant Marketplace or HACS directly from the README.
- Documentation, release notes and test scenarios now use neutral detector names and portable paths.
- AlarmMesh is available under the [MIT License](LICENSE).

## 0.1.0 — 2026-11-21

- First stable release. Follow a detector's smoke report from a phone notification to its incident, rehearse the route on screen, and review earlier reports and maintenance.
- The English getting-started guide includes simulator screenshots and explains per-model sounder support. The panel links to the creator's GitHub profile and explains the safety limits in English and Dutch.

## 0.1.0-rc.5 — 2026-11-21

- Identify the reporting detector from the notification title and its known Home Assistant area from the first line. An update leads with the newly reporting detector.
- Tap the alert to see the current smoke sources and eligible group stop buttons. The screen shows the reported siren state after a stop. An older notification opens its own incident history.

## 0.1.0-rc.4 — 2026-11-21

- Use the group stop button for a Heiman that confirms its linked tone late, even after the original smoke report clears. AlarmMesh matches the confirmation to its start and checks the detector's own smoke state again on click.
- See the reported siren state after a group stop. If a fresh reply to that stop still reports the linked tone, AlarmMesh checks eligibility again after five seconds and can send one more stop. The timeline identifies the repeat and its outcome.

## 0.1.0-rc.3 — 2026-11-21

- Stop linked sound for a group with one click during an incident. AlarmMesh checks each Heiman's own smoke status and confirmed start again before requesting a stop. The timeline records each stop requested from the group button.

## 0.1.0-rc.2 — 2026-11-21

- See when Home Assistant reported each Heiman sounder state, whether it matched the start request and why AlarmMesh withheld a stop. Late feedback remains visible after the confirmation window closes.

## 0.1.0-rc.1 — 2026-11-21

- Review smoke observations, smoke already present at startup, and individual linked start and stop requests. Filter by local test time and see the number of starts per detector.
- List all 67 catalog models and variants separately, with detection, start and stop capabilities per provider. Simulate linked starts across providers and local smoke on each supported target.

## 0.1.0-beta.20 — 2026-11-20

- Open the current smoke incident directly from a maintenance task and return to the same detector. During a connection loss, the panel shows when it last received detector data.
- Check saved groups, phone settings and maintenance notes after an interrupted save. The panel compares stored values with current edits and can verify a new group by its creation ID.
- Verify upgrades from beta.19, including saved group membership, linked sounding choices, critical phone profiles and maintenance history.

## 0.1.0-beta.19 — 2026-11-20

- Open Maintenance from the main menu and browse detectors by room. The overview links to alarm settings, silent practice and earlier activity. During a smoke report, open the current incident directly.
- New installations start Settings with detector selection. Configured installations show phone notifications first.

## 0.1.0-beta.18 — 2026-11-20

- Automatically stop linked sounding on six additional Zigbee2MQTT Heiman models, including S1-M. All contributing detectors and the sounding detector must explicitly report clear. Previously selected targets from these six models require confirmation in Groups.

## 0.1.0-beta.17 — 2026-11-19

- Recognize Zigbee2MQTT discovery switch identifiers for Aqara, Bosch and ShinaSystem. Explain a missing, unreadable or duplicate Aqara linkage switch separately from an off switch. An open group editor now updates the affected checkbox while preserving other edits.

## 0.1.0-beta.16 — 2026-11-19

- Recognize the separate manual-alarm feedback for the Aqara JY-GZ-01AQ (JY-GZ-03AQ) on Zigbee2MQTT. Previously saved Aqara sounder assignments need renewed confirmation. Linked sounding is activation-only on this model.
- Track delayed feedback for an AlarmMesh-started Heiman HS1SA-E-PLUS sounder so the integration can request a stop after all contributing detectors and the target report clear.
- Select linked sounders with one checkbox per detector. The group editor explains unavailable controls and which models support an automatic stop.

## 0.1.0-beta.15 — 2026-11-19

- Show current smoke above the history when an earlier notification opens a past incident. Retain its first recorded source after recovery.
- Pause an open family drill when source, receiver or group conditions change. Refresh the route explicitly before continuing.
- Protect maintenance entries while a save is in flight. After a lost reply, verify the exact saved entry against the same detector before allowing a retry.
- Exercise the upgrade from beta.14, restart and file-based rollback on isolated Home Assistant instances.

## 0.1.0-beta.14 — 2026-11-18

- Add a silent, interactive family drill with two practice detectors and the existing route assessments.
- Show eligible routes in the drill, explain where inactive routes stop, and provide a separate example home for family practice.
- Link mobile smoke alerts to retained incident details. Add an administrator dashboard card for current smoke or missing information.
- Add dated, identity-bound maintenance entries to each detector, separately from measurements and self-test results.
- Show available battery percentages and explicit unknown/low-battery states on detector cards.
- Present phone routes as cards with chosen phones first and other phones collapsed.
- Explain optional linked sounding without confusing it with the detector own smoke alarm.
- Consolidate group setup and optional actions into one destination while retaining separate assessments.

## 0.1.0-beta.13 — 2026-11-18

- Add My alarm settings, a read-only per-detector overview using the existing
  backend route decisions, shared targets and global phone choices.
- Record administrator observations of exact phone test requests separately
  for received and heard; retain bounded history and flag changed profiles.
- Reject reused recorded phone request IDs after reload, preserving the original
  request/recipient binding without dispatching a second test.
- Show changes before phone/group saves and reject a stale confirmation in
  the interface as well as at the backend revision gate.
- Present recorded incident events separately from current smoke status.
  No new automatic output, retry or physical acceptance claim.

## 0.1.0-beta.12 â€” 2026-11-18

- Correct saved-choice verification after a lost response: compare the current
  form and invalidate the success message when it is edited. Three regressions
  and browser reconnect scenarios cover the correction.

- Organize settings around detector, group, phone, extra-action and maintenance
  tasks; simplify Dutch and English labels, optional group controls and incident
  explanations. Keep current smoke separate from historical requests.
- Keep a readback-verified phone form read-only after reconnect or cancelling a
  confirmation. Both regressions were reproduced before correction.
- Review the interface in all eight language/theme/phone-tablet combinations;
  see the [plain-language review](docs/plain-language-review.md) for local evidence.
- Add explicit per-phone iOS/Android smoke alert profiles, reviewed sound choices,
  phone permission help and one shared preview/test/incident plan.
- Bind new-profile test confirmation to the request ID, registration, settings and
  message context. Keep legacy ordinary choices and noncritical recovery,
  maintenance and reminders unchanged.
- Prevent saving during existing smoke from triggering notification output.
- Simplify phone setup: recipient first, relevant sound controls, optional help,
  separate save/test, actual request status and no physical-success claim.
- Add simulated service-layer regressions and inspect all eight language/theme/
  phone-tablet combinations. See [local review](docs/critical-notification-review.md).

## 0.1.0-beta.11 â€” 2026-11-17

- Preserve newer phone settings and active confirmations when recipient refresh replies arrive late, after reopening or reconnecting.

- Distinguish an AlarmMesh request deadline from a definitive provider failure;
  interrupted notification requests remain unknown and are never automatically replayed.
- Bind notification-test confirmation to the current service and message context,
  reconcile lost replies by request ID, and retain bounded test receipts in activity.
- Show phone availability, automatic-send readiness, safe list refresh, actual test
  previews and shared non-executing route decisions in Dutch and English.
- Verify the real HA legacy notify service adapter with a local recording transport.
  See [notification review and evidence limits](docs/notification-review.md).

## 0.1.0-beta.10 â€” 2026-11-17

- Offer source recovery directly beside missing, unavailable or identity-changed sources; verify actual memberships after interrupted saves without automatic retry.
- Simplify phone-first navigation: one first-use action, a compact overview and
  named missing sources in the status card. Keep smoke visible inside all dialogs.
- Put detector alarm routes and notification settings within two navigation clicks;
  keep optional group outputs and technical details behind explicit disclosures.
- Improve source recovery steps, duplicate-name identification, notification preview,
  touch targets, keyboard focus and narrow-screen layout in Dutch and English.
- Preserve beta.9 recovery reconciliation, confirmations, permissions and status rules.
  See the [local morning review](docs/morning-review.md) for evidence and limits.

## 0.1.0-beta.9 â€” 2026-11-17

- After a lost recovery acknowledgement, show actual group memberships on reconnect without resubmitting.

- Add read-only per-detector alarm routes across groups, with shared sounder targets,
  global recipients and ordered scripts. Add staged source recovery through existing
  HA selection and atomic membership transfer without inherited control authority.
- Keep live smoke visible inside recovery dialogs and retain recovery choices across
  disconnects without automatic saving.
- Add fresh self-test-dialog data review with new acknowledgement and no dispatch.
  See [local review evidence](docs/route-recovery-review.md).

## 0.1.0-beta.8 â€” 2026-11-16

- Add Z-Wave JS smoke sources and device health details in mixed groups. Z-Wave sounder control and remote self-test are unsupported.

- Complete eight Matter browser combinations and actual reload-draft/virtual-self-test
  flows. Correct readable Matter model names, EN/NL detail labels, standalone test
  cancellation and long-name wrapping; preserve the original status rules.

- Add HA-registry-only Matter sources, per-endpoint optional battery/fault/end-of-service,
  test/interconnect/CO/mute information, provider/transport labels and NL/EN setup help.
  Review HS1SA-M, S1-M, MS-1, MSC-1 and the distinct MS-1 Interlink variant separately.
- Reuse mixed-provider groups and exact HA self-test buttons with mocked I/O checks
  on 2026.10.4/2026.11.1. No Matter sounder, stop, mute, controller or dependency added.
  Forwarded interconnect remains visible without becoming an independent output origin.
- Pin Matter source identities; block execution after replacement until explicit
  administrator review. Keep invalid saved CO-only selections unknown rather than smoke.
- Preserve bounded local unsent group/settings/reminder drafts across browser reload,
  with original revisions, identity checks and fresh confirmations. No autosubmit.
- See [current results and remaining visual/physical acceptance](docs/matter-review.md).
  Existing smoke rules, 79 status tests, identities and branding stay unchanged.

## 0.1.0-beta.7 â€” 2026-11-16

- Complete eight language/theme/device browser dialog combinations; correct detector
  search and reminder wording, exact reminder confirmation, copy-field styling and
  explicit self-test result filters. Preserve offline drafts until a full page reload.

- Add bounded local activity observations with request correlations, filters and
  detail links. Quiet baseline, 30-day/1,000-event retention and explicit incomplete
  history preserve the independent incident executor and its receipts.
- Add separate default-off calendar check reminders with explicit recipient/date
  confirmation, later/handled, bounded repeat preferences and durable one-attempt
  receipts. Handling never changes a device self-test result.
- Add combined detector filters, group-member search/counts and previewed group
  copies that cannot inherit linked-sounder or script authority. Preserve branding,
  HTTP request IDs, self-test correlation and both overview identities.
- Extend EN/NL UI, real HA fixture/mock tests and exact compatibility scenarios.
  See [behavior and current evidence](docs/activity-reminders.md). No physical
  output, version change or publication is part of this work.

## 0.1.0-beta.6 â€” 2026-11-15

- Complete the eight maintenance/example/diagnosis visual combinations and real
  five-minute mock outage flow. Distinguish unassessed stop support for blocked
  preview targets and label recovery receipts as requests, with EN/NL regressions
  observed failing before correction. No physical outputs tested.

- Add separate default-off maintenance phone settings, current device-bound
  battery/fault/outage conditions, bounded durable receipts, quiet startup,
  configurable observation delay, optional confirmed recovery and cleanup.
- Add read-only group action examples sharing execution/receipt decisions, and
  an admin-only allowlisted anonymized diagnosis preview/copy route. No example
  can issue commands or grant authority. Existing branding/navigation retained.
- Extend Dutch/English forms, mock fixtures, privacy/lifecycle tests and both
  exact HA checks. See [behavior and evidence](docs/maintenance-tools.md).
- Generate confirmation request IDs with cryptographically secure random bytes
  supported on local HTTP, rather than secure-context-only randomUUID. Preserve
  exact-target confirmation, request ownership and no automatic retries. Report
  unavailable secure randomness explicitly and show test warnings only once.
  The HTTP-like regression failed before correction; no physical outputs tested.

## 0.1.0-beta.5 â€” 2026-11-15

- Complete the eight EN/NL light/dark phone/tablet visual checks for setup,
  maintenance, long-name dialogs and incident details. Reset reading position
  when navigating between panel pages while preserving it on live state updates;
  add a regression observed failing before correction. Simulation only.

- Correct review findings: changed smoke-source identity now prevents a misleading
  configured setup state; conflicting battery units stay unknown as percentages.
  Preserve raw diagnostics, smoke rules and existing execution behavior.
- Expand the existing setup guide to seven resumable steps derived from actual
  configuration, with configured, optional-off, unsupported and attention states.
  Keep all target confirmations and automation defaults unchanged.
- Add a compact maintenance view using proven same-device HA metadata, explicit
  unknown values, a display-only 20% battery warning, configuration issues and the
  retained self-test request. No maintenance notifications or device queries.
- Explain incident origins, pending explicit clearance, request types and recorded
  recovery without inventing event order or timestamps. Allow explicit removal of
  saved notification recipients; cancellation preserves the stored configuration.
- Extend Dutch/English text, touch targets, wrapping and existing simulation
  controls. See [current checks and completed visual review](docs/usability-review.md).

## 0.1.0-beta.4 â€” 2026-11-15

- Complete visual simulation checks for group actions, smoke/outage/recovery and
  built-in self-test activity, timeout and explicit results; see the
  [visual flow review](docs/visual-flow-review.md). Clear obsolete confirmation
  warnings and align long incident rows with a fixed icon column. No real outputs.

- Finish group/script editors: preserve unavailable or changed assignments until
  explicit replacement/removal, lock the reviewed configuration, reject offline
  confirmation and retain drafts through reconnect. Show names/rooms before IDs.
- Show live self-test results only for the matching request, and show involved
  groups plus uncleared unknown origins even when notifications/scripts are off.
  Add two-way script ordering, clearer previews and stronger default dialog contrast.
- Extend the existing package/update runner from published beta.3 to this working
  tree, including fresh installation, process restart, explicit settings, corrupt
  storage and stopped-file recovery. See the completed isolated visual flow review; physical acceptance remains open.

- Fix self-test request ownership: an expired queued task cannot borrow a later
  confirmation, dispatch, alter its successor's status/storage/watchers or return
  its successor's result. Bind callbacks and deadlines to individual requests;
  retain identity, authorization, smoke/conflict checks and cancellation cleanup.
- Correct setup/options text in English and Dutch for optional notifications,
  incident scripts and separately confirmed supported self-tests.

- Add separate group incident-origin selection without replacing the existing
  linking engine, deduplication, Bosch safeguards or ownership-limited stopping.
- Add default-off Companion notification settings and ordered per-group HA script
  start/recovery actions, server-validated targets, explicit test confirmation,
  durable bounded receipts, error isolation and no automatic replay after reload.
- Add capability-gated built-in self-test requests through reviewed existing HA
  buttons/selects. Keep real smoke, activity and explicit device result separate;
  interrupted/no-result tests are unknown, never passed.
- Add Settings and incident details in Dutch/English, preserved offline drafts,
  receiver/script availability and exact-target confirmations. Preserve the local
  guided setup/configuration checks below and original branding.
- Extend isolated backend/DOM and both exact-HA compatibility checks, event-only
  script/mock-phone simulation, and reviewed package inventory. No real device,
  phone, cloud or physical self-test was used. Later isolated visual checks are recorded in the [visual flow review](docs/visual-flow-review.md); physical acceptance remains open.

- Add read-only guided setup and contextual group configuration checks, with
  source/mapping/prerequisite explanations and existing navigation only. Keep
  explicit confirmation, action execution and default-off behavior unchanged.

## 0.1.0-beta.3 â€” 2026-11-14

- Block Bosch BSD-2 linked activation unless its same-device broadcast switch
  explicitly reports off. Recheck before dispatch and invalidate earlier broader
  assignments; never change the device setting automatically.

- Add a reviewed offline catalog of 52 definitions / 67 model and variant rows,
  separate Zigbee2MQTT/ZHA assessments and searchable panel compatibility.
- Add reviewed Heiman, Aqara ZHA, IAS, Bosch and ShinaSystem HA action contracts,
  activation only unless the existing PLUS MQTT stop contract applies. Preserve
  published bindings, source options, group identities and default-off linking.
- Show cached battery, fault, self-test and firmware details without inferring
  radio contact; show only current members in group target assignment.
- Accept actual HA siren IntFlag feature bitmasks while rejecting booleans; the
  regression was observed failing before correction. Do not adopt non-idle manual
  control states. Preserve per-target incident deduplication and all status tests.
- Block positively non-smoke/AlarmMesh-owned replacement origins from starting
  or releasing action incidents; retain latched smoke through identity loss.
  The shared read-only result and all original status rules stay unchanged.
- Extend both compatibility runs with a private synthetic MQTT broker, actual HA
  discovery/action payload checks and offline real ZHA action/quirk serialization.
  See [coverage, limitations and current evidence](docs/device-compatibility.md).

- Correct Dutch catalog text and label the activation filter as external sounder;
  verify the catalog UI with 16 simulated sources, native confirmation/error
  handling, reconnect and phone/tablet layouts. Keep screenshots local.

Opt-in catalog test release. See [installation and limits](docs/releases/0.1.0-beta.3.md).
Validation: 367 backend tests, 20 frontend tests and, on each tested HA version,
20 runtime plus 14 driver checks. No physical tests or live device access performed.


## 0.1.0-beta.2 â€” 2026-11-14

- Add optional, administrator-confirmed group sounder mappings, default off, with
  registry-bound MQTT/ZHA capability profiles and independent incident/action results.
- Deduplicate bounded HA action requests; preserve independent smoke origins through
  missing information, prevent old runtime dispatch and restrict automatic stopping
  to owned Heiman automation-only activations. Aqara/SMSZB-120 are activation-only.
- Migrate old group payloads in memory without enabling linking or rewriting on load.
  Preserve source options, overview identities, status calculation and original tests.
- Add mocked profile/lifecycle/storage/authorization tests, confirmation DOM tests
  and mixed-provider scenarios to both existing compatibility runs. Add a separate
  simulated UI environment. See [scope, support and evidence](docs/linked-sounding.md).

- Fix per-target incident deduplication: a new incident can reactivate its target
  while an unrelated group remains active; retain overlap and retry suppression.
- Publish an opt-in linked-sounding test release; existing beta.1 and new groups
  keep linking off. See [update and rollback instructions](docs/releases/0.1.0-beta.2.md).

No physical sounder/detection validation or production installation was performed.
Dependencies and minimum HA version remain unchanged.

## 0.1.0-beta.1 â€” 2026-11-13

First opt-in interface test release. See [release notes](docs/releases/0.1.0-beta.1.md)
for update instructions and known limits.

- Select existing HA smoke binary sensors through configuration/options.
- Show smoke reports and source-information completeness in two overview entities.
- Add the administrator sidebar panel: overview, detectors/details, HA rooms and
  persistent organizational groups with atomic writes and revision conflicts.
- Preserve existing source selection, overview identities and config-entry schema.
- Include Dutch/English text, supplied branding and phone/tablet/light/dark layouts.
- Fill the screen background, align icon sizes and simplify group-page copy.
- Validate backend/frontend behavior and exact HA 2026.10.4 / 2026.11.1 compatibility.

No siren control, notifications, alarm propagation, mute/reset or device tests.
No smoke reported is not a safety guarantee. This beta does not replace certified
standalone smoke detectors. Historical development and acceptance evidence is
retained under docs/; physical-device and production-upgrade acceptance remain
separate from technical simulation checks.

### 0.1.0-beta.8 â€” 2026-11-16

- Add Z-Wave JS smoke sources and device health details in mixed groups. Z-Wave sounder control and remote self-test are unsupported. â€” Z-Wave JS sources

- Add cached Z-Wave JS smoke sources, provider filtering, exact-device maintenance and setup help.
- Reject overridden CO/heat/diagnostic sources, including invalid saved selections.
- Add registry-only simulator and regression tests; no Z-Wave sounder, self-test or network commands.
