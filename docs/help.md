# <img src="../custom_components/alarmmesh/brand/icon.png" width="38" alt=""> Using AlarmMesh

[In het Nederlands](help.nl.md) · [Install or update](installation.md) · [Panel reference](panel.md#find-a-task) · [Troubleshooting](troubleshooting.md)

## Start with a question

| I want to… | Open |
| --- | --- |
| See which room reported an alarm | **Home → active incident** |
| Find a detector or add a new one | **Detectors → Add detector** or [check the model](device-research.md) |
| Change who gets the alert | **Home → Phones** or **Alarm groups** |
| See what happens without sending anything | **Home → Silent practice** |
| Understand why a detector has gone quiet | **Home → Maintenance** and the source in Home Assistant |
| Show a room on a shared dashboard | [Choose a household card](installation.md#household-alarms-and-local-evidence) |
| Trace an earlier alert | **Logbook** → search by room or device |
| Make a room easier to find | Tap its star under **Home**. Use **Settings → Arrange Home** to change the layout. |

On phones, **Groups** is the short name for **Alarm groups**. Use the magnifying glass to find a task, detector, phone or room. You can follow reports without enabling linked sounding, valve closure or automatic climate actions. All three are off by default.

## Find out who would hear about a leak

1. In Home Assistant, open **Settings → Devices & services → AlarmMesh → Configure**. Select the wet/dry alarm under **Water leak detectors**. Leave existing selections checked.
2. Open **AlarmMesh → Home → Get started**. Choose the dishwasher detector and check its room.
3. For an ungrouped detector, review **Settings → Default phones**. For a group, review its recipients in **Alarm groups**. A group with an empty list does not fall back to the defaults. Smoke has its own shared list.
4. Choose **Home → Silent practice** and open the detector. Follow the route and check any skipped actions. To see which rule or group picked a phone, open **Why this alert?**.

<img src="../assets/screenshots/phones.png" width="250" alt="The By phone view shows each alarm type, its priority and inherited choices.">

A preview sends nothing. **Test sound** is a separate, real notification to the named phone after confirmation. It may be loud. The device settings and permissions affect what you hear.

## Check what happens if a phone is offline

<img src="../assets/screenshots/whole-home.png" width="45%" alt="Whole-home check shows nine reporting detectors and nine phone routes."> <img src="../assets/screenshots/outage.png" width="45%" alt="Removing the shared phone in the simulation leaves all nine detectors without a phone route.">

Choose **Home → Silent practice → Whole home**, or **Maintenance → Whole-home check** if a single detector opens directly. Select **Simulate an outage**, then the shared phone. The numbers count detectors that still have a route. The outage is simulated. AlarmMesh cannot verify that a phone is online or that someone read a notification. In this example all nine lose their only phone. Siren and valve routes remain available.

Open **Route** to inspect the saved choices. **Back** returns to the simulation. If you decide to add another recipient, do it in the appropriate phone or group settings and practise again. **Dependencies** also lists unavailable targets, conflicting settings and missing test records.

Use **Two alarms** to try two leaks that share a valve. Let one recover and check what the second still needs. Simulating recovery never moves a valve. [More practice scenarios](panel.md#what-happens-if-a-device-goes-offline)

## Read the evidence during an incident

- **Active** means an alarm was reported. Open it for the source, location, elapsed time and activity. A second incident has its own detail view.
- **Unavailable** means the current reading is missing. If a leak detector loses contact while wet, the incident remains open until it reports dry.
- **Requested** means Home Assistant was asked to do something. Check for separate feedback. A previous valve closure report does not establish its current position. Never assume a phone rang or a siren sounded from a request alone.
- **Recovered** refers to the source report. Closing a recovery reminder leaves the history intact. It cannot reset a detector or dismiss an active report.

Use [incident and recovery settings](household-alarms.md#following-up-an-incident) for reminders. AlarmMesh supplements certified alarms. Never rely on it alone for safety.

## Choose the readings you see every day

<img src="../assets/screenshots/climate.png" width="250" alt="Climate offers per-reading visibility, a chart and optional rules.">

Open **Detectors → Climate** and search for a room. Turn off **On Home** for readings you want to hide. This changes the shared overview for everyone. The sensor, its history and existing rules remain active. Use **Hidden** to show it again.

Open **Chart** to explore 24 hours, 7 days or 30 days of available history and compare rooms with the same measurement and unit. For example, explore how bedroom CO₂ varies overnight. You can set a rule, practise it silently and decide whether to add a notification or a compatible device. **CO₂** belongs to climate. **CO** is a separate safety alarm. [Readings, thresholds and devices](household-alarms.md#indoor-climate)

## After a change at home

- **New phone or detector?** Register it in Home Assistant first. Use **Settings → Replace a phone or detector** to review each affected route before removing the old device. Past incidents and test results stay with the original device.
- **Changing a group?** Compare recipients, priority and sound before saving. Look for a warning if a detector would lose its last phone. Check the changed route again in **Whole-home check → Silent drills**.
- **Need to explain what happened?** Open **On alarm · expected and recorded** in an incident. Compare the intended route with the feedback on file. Review the anonymous version before sharing. A private report can contain names and identifiers.
- **Want less clutter?** Under **Settings → Arrange Home**, preview the spacing, order your floors and choose up to three shortcuts. Use **Arrange readings** in Climate to set personal labels, favourites and order. You can opt into account sync for the readings layout.

## Make it yours

Select **Settings → Colour theme and motion** to try Aurora, Dune & Pine, Graphite & Gold or Classic. Pick reduced motion to go through a practice at your own pace. Home Assistant controls light and dark mode. On a shared dashboard, select the household card for a simpler view with the viewer’s permissions.

[Full tour](../README.md) · [Maintenance](maintenance-tools.md) · [Supported sirens](linked-sounding.md) · [Device capabilities](device-compatibility.md)
