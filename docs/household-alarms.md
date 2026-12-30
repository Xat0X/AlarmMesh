# Set up alarms for your household

[English guide](help.md) · [Nederlandse hulp](help.nl.md) · [Installation](installation.md) · [Incidents](#following-up-an-incident) · [Household setup](#set-up-the-household) · [Room cards](#choosing-readings-for-home) · [Indoor climate](#indoor-climate) · [Device control](#direct-device-control)

For a first check, pick a detector in **Home → Silent practice**. Next, try **Whole home → Simulate an outage** with your main phone selected. You can see which detectors lose their phone route without disconnecting the phone. For one detector use **Maintenance → Whole-home check**. [Walk through the example](help.md#check-what-happens-if-a-phone-is-offline)

AlarmMesh monitors the seven alarm types below. Silent practice shows the route for the selected detector. The administrator dashboard card gives each active incident its own link and identifies sources that have lost contact, including during another alarm.

| Alarm | What opens an incident | What clears it |
| --- | --- | --- |
| Smoke | An enrolled smoke source reports smoke | The monitored smoke sources report clear |
| Carbon monoxide | The local CO alarm reports active | That detector reports clear |
| Water leak | A reviewed leak input reports wet, or an owner-confirmed native leak contact reports wet | The same input reports dry |
| Heat | The detector’s documented heat alarm activates | The heat alarm reports clear |
| Gas | The detector’s dedicated gas alarm activates | The gas alarm reports clear |
| High water | An enrolled level detector reports `high`, the Bacchus station reports full, or a confirmed ESPHome float reports on | The level reports `normal` or `low`, or the binary high-water contact reports off |
| Manual help | A supported button reports its SOS input active | That input reports release. This describes the button, not the outcome of the request for help. |

Each non-smoke input owns its incident, time, notification recipients and link. Loss of contact, an unknown value or a restored state leaves an active incident open. Smoke and CO can remain active together with a leak or another hazard. AlarmMesh does not derive alarms from concentrations, battery levels or household temperature thresholds. CO is carbon monoxide. CO₂ is a different reading.

See the [group action guide](panel.md#waterkraan-sluiten--close-water-valve) for optional valve closing, heat-triggered sirens and the reverse smoke route.

## Following up an incident

Open the active alarm on **Home**. **Reading and source** shows the Home Assistant entity, its current reading and when that state changed. Select **Open in Home Assistant** to inspect the entity. The timestamp describes a state change. It cannot tell you when the detector last made radio contact.

- **Mark as seen** tells other administrators that someone has seen this alarm. It leaves the alarm, sirens, notifications, valves and detector untouched.
- A leak stays active until its input reports dry. If the detector loses contact, check its connection. An unknown, unavailable or restored reading cannot confirm recovery. If Home Assistant shows dry and the incident stays active, compare the exact entity, its last change and the panel version before reporting it.
- By default a recovered incident closes automatically. For manual follow-up, open **Alarm groups**, expand the group's route and turn on **Keep open after recovery**. This changes future incidents only. A single matching group is enough, even when routes overlap. Smoke groups use their selected starters.
- **Recovered · awaiting closure** appears on Home when recovery has been reported. Open **Review incidents → Close incident** to dismiss the reminder. A new alarm has its own ID and priority. Repeated recoveries for one detector are grouped with a count. Closing them leaves any new alarm active and preserves the incident history.

These controls are shared by administrators. The household notification view remains read-only. AlarmMesh keeps the follow-up choice and pending items across restarts. A reminder is separate from active monitoring. Leaving it open never delays the next alarm or keeps an output running.

Routes use current room assignments. With one detector the route shows the detector and its destinations directly. Several detectors on one floor or without assigned floors are grouped by room where available. A route spanning several floors shows those floors. Phones appear separately.

## Set up the household

Open **Home** to see the current situation. The house illustration accompanies a list of the floors configured in Home Assistant. Select a floor heading to see its detectors. The list below includes every monitored floor and an **Unassigned floor** section for detectors without a floor. Select a room for its detectors and readings. When an alarm opens, Home puts its detector and location first. Smoke, CO, heat and gas appear ahead of leak and level alarms. You can open each incident independently. Unavailable readings remain visible.

Open **Alarm groups**, then select **Edit group** to choose detectors and review the notification route before saving. Leak and CO groups can select phones and override their sound. Smoke groups show the shared smoke recipients and their profiles. Linked sounding is off when you create a group.

The **Phones** shortcut on Home opens **Alarm groups → Phones**. It lists each alarm type with its groups and the default phones for detectors without a group. Choose **Recipients** to edit the list. In **By alarm**, select a phone. In **By phone**, select an alarm. Both open the same recipient and sound controls, including a simulated alert example. An unselected phone stays unchecked until you select it. **Inherited** uses the default profile, **Off** preserves disabled smoke choices and **Unused** means no current detector uses that list. On a smoke group card, choose the sirens or actions row to open the relevant section. Opening a section does not turn anything on.

1. Select the detector inputs under **Settings → Devices & services → AlarmMesh → Configure**. In AlarmMesh, open **Alarm groups**, edit a water leak group and select its detectors and phones. Expand a selected phone to choose the priority, sound and critical volume. The preview shows what each detector will send. On a recognized iPhone, a new leak defaults to a critical alert at full volume. An existing explicit choice of ordinary priority remains effective until edited. Smoke groups share the phone settings under **Phones for all smoke groups**.
   For detectors outside a group, choose default phones under **Settings → Default phones**. For a test on a specific phone, open **Home → Phones**, select the phone for that alarm and choose **Test sound**. Confirming sends a real test. Silent practice remains an on-screen preview. A group can override the sound for its phone. Overlapping groups send one notification per phone for each incident. Critical priority wins, followed by an explicit group choice, then the earliest group. The optional English Alexa water announcements play on the iPhone. With private alerts enabled, built-in room announcements use the generic water announcement. Allow Critical Alerts for Home Assistant on the iPhone. [Companion notification sounds](https://companion.home-assistant.io/docs/notifications/notification-sounds/)
2. For a Develco HESZB-120 or its Frient 94431 variant, Zigbee2MQTT calls the heat alarm property `smoke`. New setups offer it as heat. An existing smoke selection continues working until its owner removes it from smoke, selects it under heat and confirms the move. Review smoke groups and choose heat recipients after moving it.
3. Use **Detectors** to filter by alarm type, and **Silent practice** to inspect a source and its planned phone route. An incident notification opens a read-only view of that particular incident, including its source, room and time. Administrators can open its full detail from there. Enable **Hide detector names and rooms in phone alerts** to keep those details off the lock screen.
4. On a shared dashboard, register the existing AlarmMesh dashboard module as described in the installation guide. Add **AlarmMesh · Household / Huisgenoten** and choose which Home Assistant inputs to show. Each signed-in viewer sees current readings available to that account. A missing reading stays visible as unavailable. “Mark as seen” is local to that card, user and alarm activation. It makes no device or service call. The existing administrator dashboard card still links to incident details.
5. Select **What works on my device?** for a local report by function. If desired, observe transitions for up to two minutes while the view is open. The observation stops on exit. Review the share preview and explicitly copy or download its JSON. Observed names, timestamps, raw messages and observation history are excluded from that export. There is no automatic upload.

On the incident screen, select another active alarm to open it. Use Back to return to the detector named in the original notification. On the household card, active detectors come first. Expand the unavailable count to see the names your account can read. After reconnecting, the card waits for fresh readings before showing current alarm states again.

The phone route uses a local Home Assistant URL and the card uses the readings Home Assistant supplies to the signed-in user. Keyboard focus follows the current alarm when the display updates. [Companion App notification links](https://companion.home-assistant.io/docs/notifications/notifications-basic/#opening-a-url) · [Home Assistant custom cards](https://contributors.home-assistant.io/frontend/custom-ui/card/) · [W3C focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html)

## Choosing readings for Home

**Home** and **Detectors → By room** share room cards grouped by floor.
Select a room to inspect detectors or climate readings. Select a value to
open its chart. Use **Compact** for a list or **Cards** for tiles. Star
a room to put it near the top of its floor. Stars and layout are saved
in this browser per account and installation if local storage is available.

Collapse a quiet floor with its chevron. Detector issues and active or
pending rules on visible readings reopen it and take precedence over stars.
An active alarm takes priority on Home.

Expand **Outdoor temperature** to inspect the individual readings behind
each range. Celsius and Fahrenheit stay separate. Outdoor and technical
temperatures are recognised by name or entity ID, never by value. Expand
**Technical readings** or the extra readings in a room to see the rest.
Active or pending readings stay in the room. These display choices send
no commands to devices.

Open **Climate** on Home or **Detectors → Climate**. If you have pinned
**Indoor climate** to Home, use that shortcut. The number beside the warning
icon on the Climate tab counts unavailable readings. **On Home** controls
visibility for everyone. Use **Arrange readings** for bulk changes and
personal ordering, or **Settings → Arrange Home** to change the floor order
and shortcuts.
Use **Compact list** to scan many readings at once. Switch back to **Full cards**
for charts, rules and practice. The counter shows how many readings appear
on Home across all rooms, even when you filter the list.

If you cannot see these controls after an update, restart Home Assistant,
reload its browser tab or reopen the app, and check the AlarmMesh version in
the footer. A panel that detects a different integration version offers a
manual reload. Save any edits first.
Use the **On Home** switch on a reading to hide or restore it. For example,
hide the outdoor temperature while keeping the same device's indoor temperature
and humidity. Select a card title to inspect the full name and entity ID.

A grey **Hidden** card still shows its reading. Use the **Hidden** filter
to find it again. A room or floor disappears from Home when it has no
visible readings and no safety detectors. If everything is hidden, the
indoor climate link on Home still opens the full list.

All readings are visible initially. AlarmMesh saves the choice for the
installation, shared across devices, using the Home Assistant registry ID.
Hiding a reading leaves its sensor, history, alerts and existing rules intact.
An enabled rule can still run. To stop automatic actions, edit the rule.
This switch cannot hide a safety detector.

## Room readings and history

**Home** groups safety detectors and indoor readings by their Home Assistant
floor and area. An active safety alarm takes priority. A climate-only room
does not count as a monitored safety zone. Open **More readings** for extra
measurements. Separate sensors keep their own values, even in the same room.

Select a reading on **Home** or choose **Chart** on a climate card. Switch
between **24 hours** and **7 days**. Drag across the chart or use the arrow
keys for individual points. The clock follows Home Assistant's time zone.
The trigger and recovery lines use your current rule, including when
automatic actions are off. They do not reconstruct past settings.

AlarmMesh requests one sensor from Home Assistant Recorder only when the chart
is opened. Live updates preserve your selected point. Choose **Refresh**
to request fresh data or reopen the chart. A matching climate log entry
also links to the chart when the sensor is still available and no safety
alarm is active. A sensor excluded from Recorder may
have no history. Missing history does not affect live monitoring. The chart
leaves gaps for unusable states and intervals longer than two hours. It keeps
the first, last, lowest and highest reading per ten minutes or per hour for
the weekly view. Statistics use all valid recorded values with the matching
unit and device class. The average gives each record equal weight.

Diamonds mark action requests from the retained AlarmMesh log. Open **Action
requests** for their times and outcomes. This shows up to 100 recent requests
for the same entity and metric. An accepted request alone cannot confirm
delivery or a physical change. Viewing history never runs an action.

## Indoor climate

In **Detectors → Climate**, use **Attention** to review missing readings,
mismatched units, missing targets and actions that need checking. If a
sensor is unplugged, check its power and connection in Home Assistant.
An existing rule stays in place. A missing reading is not a normal value.

With more than three readings, use search or select **With rule**,
**Active or pending** or **No rule** to narrow the list. On a phone,
choose the status from the list. **More filters** includes measurement
and room. Search covers all pages, even with more than 24 readings.
Try `co2 bedroom` or `bedroom CO₂`. The top search button also finds a
reading and opens its chart directly.

From the chart, create or edit a rule. If one already exists, use
**Silent practice** to check it without sending commands or notifications.
A compatible device can be controlled directly. A script is optional.
Automatic climate actions require an explicit choice.

For leaks, use **Detectors → Add detector → Add a water leak detector**.
If you have already chosen leak detectors, you can review that list first.
To add one, open **Configure → Water leak detectors** on the AlarmMesh
integration in Home Assistant. Check that the wet state means a leak.

**Detectors → Add detector** explains when to use the normal safety lists
and when to choose indoor climate. To start with climate alone, leave
the safety lists empty and select **Start with indoor climate only**.

Compatible readings are discovered from the Home Assistant registry.
Discovery never creates a rule or enables any actions. Each reading can
have one rule, up to 64 per installation. A room card shows the current
value, unit and status. A battery percentage appears only when a single
matching battery level from the same device was reported in the past day.

| Reading | Accepted units |
| --- | --- |
| Carbon dioxide (CO₂) | ppm |
| Temperature | °C or °F |
| Relative humidity | % |
| Particles (PM1, PM2.5, PM10) | µg/m³ |
| VOC / TVOC | µg/m³, mg/m³, ppb or ppm, matching the original device class |
| VOC and NOx indices | A dedicated index unit or an ESPHome sensor with an explicit original VOC Index or NOx Index name. Indices run from 1 to 500. |

The [Home Assistant sensor classes](https://developers.home-assistant.io/docs/core/entity/sensor/)
distinguish mass concentrations and ratios. [ESPHome SEN5x gas indices](https://esphome.io/components/sensor/sen5x/)
have their own scale. A generic air quality score or nitrogen dioxide
reading is not a NOx index. Carbon monoxide (CO) keeps its separate
safety alarm route. Indoor climate never triggers linked sirens.

### Try a rule without running anything

1. Choose a reading and **Set up rule**. Start with an editable example
   or choose **Custom**. Only examples for the selected measurement appear.
   Choose **Above** or **Below**. Check both values and the unit before saving.
   For example, to track high humidity, choose above 65% for 10 minutes
   and recovery at or below 60%. For low temperature, choose below 15 °C
   and recovery at or above 17 °C. These are examples, not defaults.
2. Select local start and end times. Equal times cover the full day.
   A window such as 22:00–07:00 spans midnight. The timer only counts time
   within the window. An open event can recover outside the window.
3. Leave actions off. Save the rule to monitor the reading on Home and
   record changes in the logbook. **Silent practice** shows the current
   state, wait, planned actions, unavailable targets and recovery. Opening
   a preview sends nothing and does not pause an existing automation.
   In monitor-only mode, saved phones and equipment appear under
   **Selected, but automatic actions are off**. Only the logbook changes
   when a real threshold event occurs in that mode.
4. Under **Silent practice → What if…**, try a fictitious reading, duration
   and local start time. A bedroom rule above 1200 ppm for ten minutes
   from 22:00 to 07:00 would qualify at 00:05 if a continuous 1500 ppm
   reading began at 23:55. A start at 06:50 would miss the closing time.
   The example assumes a new event, continuous reports and an ordinary
   24-hour day. It changes neither sensor states nor the saved rule.
5. Optionally select phones and either a direct device or existing Home
   Assistant scripts for start and recovery. Ordinary messages respect
   phone privacy settings. Review the summary, enable actions and confirm.
   Editing the selections clears the confirmation.

### Direct device control

Choose **Detectors → Climate → Set up rule → Control → Control a device**.
The list shows available, registered Home Assistant entities. Pick one
device per rule and choose whether to restore it or leave it unchanged.

| Device in Home Assistant | At the threshold | On optional recovery |
| --- | --- | --- |
| [Fan](https://www.home-assistant.io/integrations/fan/) or air purifier exposed as a fan with on/off support | Turn on | Turn back off |
| [Dehumidifier](https://www.home-assistant.io/integrations/humidifier/) identified as a dehumidifier | Turn on | Turn back off |
| [Air conditioner](https://www.home-assistant.io/integrations/climate/) supporting cool and off | Select cooling at the existing setpoint | Restore the previous HVAC mode |
| Fan with percentage support | Set a speed from 1 to 100%, starting if off | Restore the previous percentage or turn back off |
| AC with fan modes | Select an advertised fan speed in the current mode | Restore the previous speed or turn back off |

For example, to increase airflow at night, select **Change fan speed only**.
Pick a speed such as **high** for an AC that is running. This sets an absolute
speed and leaves the HVAC mode alone. Under **If the AC is off**, the default
is **Keep off**. If the device supports **Fan only**, you may instead choose
a separate start speed such as **low**. AlarmMesh waits up to three seconds for
matching fan-only feedback before requesting that speed. An unconfirmed start
may leave the AC running. Check the device manually. If recovery is requested
but the original speed of a running device is unavailable, the start is skipped.

The measurement threshold never becomes the AC setpoint. Review the
equipment's own settings. Generic switches and sockets are excluded.
Only one enabled direct rule can claim the same registered device.
For shared equipment use a coordinating script. AlarmMesh cannot
inspect commands inside third-party scripts or other automations.

**Sent** means Home Assistant accepted the request. **Confirmed** means
Home Assistant reported the expected state with the same request context
within 20 seconds. Physical operation is unverified. A timeout or missing
context means **Unconfirmed**. A rejected request is **Failed**. An
unavailable device, a safety alarm or an already active mode can cause a
request to be **Skipped**. The logbook records these steps separately.

If a control such as fan speed or target temperature changes, connectivity
is lost, or AlarmMesh restarts, the rule relinquishes restoration. Check
the equipment manually. If the requested setting is already active there is no command. Direct
control never sends a recovery command without evidence of its own start.
The latest device response appears on the card during this session.
The logbook retains the history within its normal limits.

The timer checks state changes and runs every 30 seconds. Missing,
restored, invalid or 30-minute-old readings reset the timer and never
clear an open event. A restart restarts a pending wait and preserves an
open event without sending another start. A changed unit or measurement
blocks the old rule. Review the new unit and recreate the rule. Existing
beta 1 CO₂ rules continue to trigger above their upper threshold.

Missed calls are not retried. The recovery script requires an accepted
start request. Smoke, heat, combustible gas and CO alarms block climate
script and device requests. Disabling or removing a rule does not stop equipment or
run recovery. Check equipment separately. An accepted command does not
confirm equipment operation or phone delivery.

## What the research establishes

The model matrix below was generated offline from a pinned copy of the Zigbee2MQTT supported-devices index and the linked model documentation. The review selected model pages with candidate alarm properties and checked the documented binary semantics or an explicit level enumeration. Rain-only inputs, pulse counters and ambiguous controller states are excluded. The Sinopé water-heater controller qualifies only through its optional physical leak cable. A marketed variant can share its converter and documentation with another model. The matrix does not count individual physical tests.

Discovery also checks Home Assistant's registry owner, device, original class, entity domain and Zigbee2MQTT discovery identifier. A matching display name alone cannot enroll an alarm. Native Home Assistant CO recognition and the existing smoke catalog continue to work. Native moisture contacts require confirmation that wet means a leak. See the [provider and input lookup](device-research/native.md#additional-water-and-gas-integrations) for supported integrations, channels and installation choices. Recognition requires evidence for the specific provider. The Home Assistant device class describes the reported state. Each coordinator and device firmware still determine which entities appear. [ZHA](https://www.home-assistant.io/integrations/zha/) · [Z-Wave JS](https://www.home-assistant.io/integrations/zwave_js/) · [Matter](https://www.home-assistant.io/integrations/matter/)

A physical helper test, mute control or siren command is never inferred from a reporting capability.

- The HESZB-120 documentation identifies a heat alarm with a smoke-named Zigbee input. A Wiser dual-input device can keep distinct smoke and heat sources. [Develco technical manual](https://keyfree.no/wp-content/uploads/2023/09/Varmesensor-heszb-120-technical-manual-Develco.pdf) · [Frient heat alarm](https://www.frient.com/products/intelligent-heat-alarm) · [Develco input](https://www.zigbee2mqtt.io/devices/HESZB-120.html) · [Wiser W599001](https://www.zigbee2mqtt.io/devices/W599001.html)
- The Heiman HS1CG-M exposes a gas alarm. Consult the individual model documentation for the type of gas it detects. Models that expose separate CO and gas properties have separate entries in the panel and separate phone choices. [Heiman HS1CG family](https://www.heimantech.com/product/smart-combustible-gas-sensor-heiman-hs1cg-series) · [Heiman HS1CG-M](https://www.zigbee2mqtt.io/devices/HS1CG-M.html)
- The original SJCGQ11LM remains a Zigbee leak contact. Other water profiles use their own discovery contracts. [Aqara model specification](https://www.aqara.com/us/product/water-sensor/specs/) · [Aqara Zigbee2MQTT input](https://www.zigbee2mqtt.io/devices/SJCGQ11LM.html)
- The native Shelly Flood input and HomeKit Leak Detected characteristic map to Home Assistant moisture contacts. Shelly Gas has a distinct upstream unknown alarm state. The Home Assistant mapping treats only mild and heavy as active, so AlarmMesh leaves this route out of automatic gas incident clearance. [Shelly Gen 1 API](https://shelly-api-docs.shelly.cloud/gen1/) · [Shelly mapping in Home Assistant](https://github.com/home-assistant/core/blob/2026.11.1/homeassistant/components/shelly/binary_sensor.py) · [HomeKit Device mapping](https://github.com/home-assistant/core/blob/2026.11.1/homeassistant/components/homekit_controller/binary_sensor.py)
- High-water recognition uses a reported level category. SOS recognition uses the device’s binary help input. Neither requires polling. [Tuya TLC2206](https://www.zigbee2mqtt.io/devices/TLC2206.html) · [OWON PB206](https://www.zigbee2mqtt.io/devices/PB206.html)
- The provider’s discovery mapping and Home Assistant device classes establish the distinction between an alarm, a measurement and a diagnostic entity. [Zigbee2MQTT discovery source](https://github.com/Koenkk/zigbee2mqtt/blob/3c841fdfd66c92239921ef84fde8f039c64e1662/lib/extension/homeassistant.ts) · [Home Assistant binary sensors](https://www.home-assistant.io/integrations/binary_sensor/)

## Delivery by phase

| Phase | Result | Evidence boundary |
| --- | --- | --- |
| Baseline | Smoke linking, CO, water and their separate histories | Previous hardware reports apply only to the model, firmware and function tested |
| Household view and local evidence | Read-only dashboard card, per-screen acknowledgement, private phone text, local JSON export and optional observation | Dashboard visibility uses Home Assistant’s existing access. Delivery and audible alarms require device-side confirmation |
| Water | Reviewed MQTT models and owner-confirmed native moisture contacts with an independent leak incident | Wet, offline, reconnect and dry are exercised in simulation |
| Additional hazards | Heat migration, gas, high level and manual help, per-type recipients, practice, floor route and incident history | The software path is exercised with synthetic devices and phones |
| Community feedback | A person can inspect and share an individual report file voluntarily | A central database, telemetry, a shared household log of acknowledgements and an online submission service are outside this local implementation |

## Five-minute simulator walkthrough

1. On Overview, read the detector name and area for an active smoke report and a simultaneous heat alarm. Open the heat incident with one tap or keyboard activation. Its heading names the alarm type and detector. The smoke incident stays visible.
2. Open Detectors and choose a different alarm type. Check that each row uses the appropriate words for alarm, clear and unavailable. On a quiet system, start Silent practice and inspect the floor and planned recipients.
3. In the household card, mark a synthetic active alarm as seen. Its alarm state must remain active. Disconnect the simulated feed and confirm that the old clear or alarm state disappears. Restore the feed and check the current reading.
4. In the administrator panel, open a device report, observe a transition and choose the outcome. Inspect its share preview, download the JSON and delete the local report. The file contains the chosen result and model information. The observation timeline stays in the open view.

These checks exercise the software. A household usability review should separately record whether a resident finds the source, location and next action unaided. Physical confirmation belongs to a specific device, firmware, function and provider.

## Choose who gets each alarm

In **AlarmMesh → Groups**, choose a new group for an alarm type you monitor. Choose from water leak, carbon monoxide, heat, combustible gas, high water or help buttons. Give the group a name, select its detectors and choose its phones.

The preview shows the phone route for each detector affected by your edit. For example, a basement leak might alert both a household member and a caretaker. If the same phone belongs to two of that detector’s groups, it appears once. Removing the detector from its last group restores that alarm type’s default phones for future incidents. Leaving all of its groups without phones gives it an empty phone route. The incident still appears in AlarmMesh.

Use **Alarm groups → Delete group** on the group card and check the name
before confirming. The detectors stay in Home Assistant. For non-smoke
groups, check the default phones shown before deleting the group. A detector
that still belongs to another group keeps that route.

In **Phones**, the group and the default list are separate routes. When
every detector of that type is grouped, expand the unused default list to
inspect saved phones. Open its recipient settings and select **Clear default
selection**, then save. Cancel leaves everything intact. Group recipients
stay selected, but check inherited sounds after clearing a default profile.

Detectors outside any group use the default phones for their alarm type, including phones saved in earlier versions. Taking a detector out of monitoring pauses its route. Selecting the same registered detector again restores its group membership.

Open **Silent practice** next to a detector in the group to see its room, groups and planned recipients. The exercise only runs on screen. New groups send phone alerts when their detectors report a real incident. They do not operate sirens.

While you edit a group, an incoming alarm appears at the top of the form. You can open the incident list or continue editing. The preview updates as you change the selected detectors and phones. It uses a status region so assistive technology can announce a change without moving keyboard focus. The administrator dashboard gives simultaneous incidents separate links with their detector names and rooms. [W3C guidance on status messages](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22) · [W3C guidance on link purpose](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html)

## Two alerts on a family phone

In the simulator, smoke starts in the upstairs hall while the washing machine reports a leak. Open each notification while both alerts are active. On the administrator’s phone, each notification opens its own detector. The full incident details also list the other active alarm. With a household dashboard selected, each notification still opens its own incident. The dashboard link underneath leads back to the shared view. Ask a household member to identify both detectors and mark one as seen. When the simulated leak clears, the smoke alarm should still be visible.

## Simulator validation

The application at `8239c57` passed 731 backend tests and 162 frontend tests. Home Assistant 2026.10.4 and 2026.11.1 each passed 30 runtime scenarios and 35 driver scenarios. Both versions passed the upgrade from 0.1.3-beta.7, fresh installation, restart and restore checks. The two independently built integration archives contain identical bytes across all 51 files. The browser fixture completed 24 layout and interaction checks with synthetic readings. Physical alarms, phone delivery and resident usability remain separate acceptance steps.

## Using volunteered feedback

Compare a volunteered report against the same model, provider and function. Keep a simulator result separate from a resident's physical observation. Treat a mismatch as a case to reproduce with a synthetic fixture. Check the manufacturer's model information and the provider's published property before changing a mapping. Keep alert activation, own-device detection, explicit recovery and optional sounder controls as separate capabilities. A report can improve a fixture or a catalog note without granting a device a new command.

## Reviewed Zigbee2MQTT models

For a detector listed with two numbered inputs, choose its **Alarm 1 + 2** entry once. Add that same detector to your group. Either input can open its incident, even when the other input is missing. Both must report clear before AlarmMesh closes the incident. Overlapping groups send one notification request per phone and incident.

The offline household profile builder checked 175 candidates across 165 distinct model pages from 6,037 index entries. It includes 163 model or variant records. Two offer more than one alarm type. For other connections, smoke, and unresolved candidates, see the [device and function lookup](device-research.md). [Pinned Zigbee2MQTT documentation](https://github.com/Koenkk/zigbee2mqtt.io/tree/bcbfd26f23a2b194a51d9b03cf407c58c98ef75a/docs/devices)

Water 97 | CO 23 | Gas 33 | Heat 6 | Level 5 | Manual 1

| Vendor | Model or variant | Alarm input | Software evidence | Model guide |
| --- | --- | --- | --- | --- |
| ADEO | 83633206 | water (`water_leak_alarm_1` + `water_leak_alarm_2`) | Paired-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/83633206.html) |
| AOYAN | AY222Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/AY222Z.html) |
| Aqara | JT-BZ-01AQ/A | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JT-BZ-01AQ_A.html) |
| Aqara | JT-BZ-03AQ/A | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JT-BZ-01AQ_A.html) |
| Aqara | SJCGQ11LM | water (`water_leak`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ11LM.html) |
| Aqara | SJCGQ12LM | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) |
| Aqara | SJCGQ12LM-ES | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ12LM-ES.html) |
| Aqara | SJCGQ13LM | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ13LM.html) |
| Aqara | WL-S02D | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) |
| Aubess | IH-K665 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/IH-K665.html) |
| Bacchus | Water_Station | level (`full`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/Water_Station.html) |
| Besisglas | WL01 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WL01.html) |
| BlitzWolf | BW-IS9 | water (`water_leak_alarm_1` + `water_leak_alarm_2`) | Paired-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/BW-IS9.html) |
| Bosch | BSEN-W | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/BSEN-W.html) |
| BYUN | M415-5C | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/M415-5C.html) |
| Candeo | C-ZB-SEWA | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/C-ZB-SEWA.html) |
| Centralite | 3315-Geu | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3315-Geu.html) |
| Climax | CO-8ZBS | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CO-8ZBS.html) |
| Climax | WLS-15ZBS | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WLS-15ZBS.html) |
| Climax | WS-15ZBS | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WS-15ZBS.html) |
| CR Smart Home | TS0207 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector.html) |
| CTM Lyng | AX_Water_Sensor | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/AX_Water_Sensor.html) |
| Datek | HSE2919E | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HSE2919E.html) |
| Develco | FLSZB-110 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/FLSZB-110.html) |
| Develco | HESZB-120 | heat (`smoke`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HESZB-120.html) |
| DYGSM | DY-RQ500A | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/DY-RQ500A.html) |
| Evology | PAT04-A | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/PAT04-A.html) |
| eWeLink | CK-TLSR8656-SS5-01(7019) | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-SS5-01%287019%29.html) |
| eWeLink | CK-TLSR8656-SS5-01(7037) | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-SS5-01%287037%29.html) |
| eWeLink | CK-TLSR8656-Z123SE24DY-01(7037) | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-Z123SE24DY-01%287037%29.html) |
| eWeLink | CK-TLSR8656-Z23SE11HW-01(7019) | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-Z23SE11HW-01%287019%29.html) |
| eWeLink | SNZB-05 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SNZB-05.html) |
| EZVIZ | CS-T10C | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CS-T10C.html) |
| Feibit | SCA01ZB | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SCA01ZB.html) |
| Feibit | SGA01ZB | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SGA01ZB.html) |
| Feibit | SWA01ZB | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SWA01ZB.html) |
| FireAngel | W2-Module | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W2-Module.html) |
| FireAngel | ZBCO-AE-10X-EUR | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZBCO-AE-10X-EUR.html) |
| Frient | 94431 | heat (`smoke`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HESZB-120.html) |
| GS | SGMHM-I1 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SGMHM-I1.html) |
| GS | SGPHM-I1 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SGPHM-I1.html) |
| GS | SWHM-I1 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SWHM-I1.html) |
| Halo Smart Labs | HALO | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HALO.html) |
| Halo Smart Labs | HALO+ | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HALO%2B.html) |
| Heiman | C1-M | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/C1-M.html) |
| Heiman | HM-5HA-E | heat (`alarm`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HM-5HA-E.html) |
| Heiman | HM-722ESY-E Plus | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HM-722ESY-E_Plus.html) |
| Heiman | HS-720ES | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS-720ES.html) |
| Heiman | HS-720ES-ZB | co (`carbon_monoxide`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS-720ES-ZB.html) |
| Heiman | HS1CA-E | co (`carbon_monoxide`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CA-E.html) |
| Heiman | HS1CA-E-PLUS | co (`carbon_monoxide`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CA-E-PLUS.html) |
| Heiman | HS1CA-M | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CA-M.html) |
| Heiman | HS1CG | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG.html) |
| Heiman | HS1CG-E | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG-E.html) |
| Heiman | HS1CG-E_3.0 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG-E_3.0.html) |
| Heiman | HS1CG-M | gas (`gas`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG-M.html) |
| Heiman | HS1CG_H | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG_H.html) |
| Heiman | HS1CG_M | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG_M.html) |
| Heiman | HS1WL/HS3WL | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1WL_HS3WL.html) |
| Heiman | HS2WL | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS2WL.html) |
| Heiman | HS3CG | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS3CG.html) |
| Heiman | L1-E | water (`water_leak`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/L1-E.html) |
| HOBEIAN | ZG-222Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZG-222Z.html) |
| HOBEIAN | ZG-222ZA | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZG-222ZA.html) |
| HOBEIAN | ZG-225Z | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZG-225Z.html) |
| HOBEIAN | ZG-226Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZG-226Z.html) |
| Hommyn | WS-20-Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WS-20-Z.html) |
| HYSYIOT | HS222Z | water (`water_leak`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS222Z.html) |
| HZC Electric | S900W-ZG | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/S900W-ZG.html) |
| IKEA | E2202 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E2202.html) |
| Immax | 07519L | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/07519L.html) |
| Iris | 3315-L | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3315-L.html) |
| Jikaida | JKD-839Z | gas (`gas`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JKD-839Z.html) |
| Konke | KK-WA-J01W | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/KK-WA-J01W.html) |
| Konke | KK-WA-J01W-2020 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/KK-WA-J01W-2020.html) |
| Konke | LH07321 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/LH07321.html) |
| LifeControl | MCLH-07 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/MCLH-07.html) |
| Lincukoo | E04CF-Z10T | co (`co_state`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E04CF-Z10T.html) |
| Lincukoo | W04-Z10T | water (`alarm_status`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W04-Z10T.html) |
| Lincukoo | W10-Z10T | water (`alarm_status`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W10-Z10T.html) |
| Linkind | LS21001 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/LS21001.html) |
| Meian | GA01 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/GA01.html) |
| Meian | SW02 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SW02.html) |
| Moes | JKD-513COM-Z | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JKD-513COM-Z.html) |
| Moes | ZC-HM | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZC-HM.html) |
| Moes | ZSS-QY-WL-C-MS | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZSS-QY-WL-C-MS.html) |
| MultIR | MIR-WA100 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/MIR-WA100.html) |
| Namron | 4512764 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/4512764.html) |
| NEO | NAS-WS02B0 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_water_sensor.html) |
| Niceboy | ORBIS Water Sensor | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ORBIS_Water_Sensor.html) |
| Nous | E12 | co (`carbon_monoxide`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E12.html) |
| Nous | E13 | water (`water`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E13.html) |
| Nous | E4 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E4.html) |
| Nous | E9 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E9.html) |
| Nue / 3A | HGZB-14A | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HGZB-14A.html) |
| ORVIBO | SW21 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SW21.html) |
| ORVIBO | SW30 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SW30.html) |
| Oujiabao | CR701-YZ | co (`carbon_monoxide`), gas (`gas`) | Dual-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CR701-YZ.html) |
| OWON | PB206 | manual (`sos`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/PB206.html) |
| OWON | WLS316 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WLS316.html) |
| Perenio | PECLS01 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/PECLS01.html) |
| Philio | PAT04-A | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/PAT04-A.html) |
| Piri | HSIO18008 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/HS1CG-E.html) |
| Quirky | POFLW-WH02 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/POFLW-WH02.html) |
| Salus Controls | WLS600 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WLS600.html) |
| Sber | SBDV-00154 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SBDV-00154.html) |
| Schneider Electric | 755WSA | heat (`heat`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/755WSA.html) |
| Schneider Electric | CCT592011 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/CCT592011.html) |
| Schneider Electric | W599001 | heat (`heat`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W599001.html) |
| Schneider Electric | W599501 | heat (`heat`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W599501.html) |
| Sercomm | SZ-WTD03 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SZ-WTD03.html) |
| Shelly | S4SN-0071A | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/S4SN-0071A.html) |
| Shelly | S4SN-0071Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/S4SN-0071Z.html) |
| Sinopé | RM3500ZB | water (`water_leak`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/RM3500ZB.html) |
| Sinopé | WL4200 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WL4200.html) |
| Sinopé | WL4200S | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WL4200S.html) |
| Sinopé | WL4210 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WL4210.html) |
| Slacky-DIY | ZG-222ZA-z-SlD | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZG-222ZA-z-SlD.html) |
| SMaBiT (Bitron Video) | AV2010/37 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/AV2010_37.html) |
| SmartThings | 3315-G | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3315-G.html) |
| SmartThings | 3315-S | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3315-S.html) |
| SmartThings | F-ADT-WTR-1 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/F-ADT-WTR-1.html) |
| SmartThings | IM6001-WLP01 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/IM6001-WLP01.html) |
| SmartThings | STS-WTR-250 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/STS-WTR-250.html) |
| SmartThings | WTR-UK-V2 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WTR-UK-V2.html) |
| SONOFF | SNZB-05P | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SNZB-05P.html) |
| Spacetronik | ZB-DG02 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZB-DG02.html) |
| Spacetronik | ZB-DG03 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZB-DG03.html) |
| Sunricher | SR-ZG9050B-WS | water (`water_leak_alarm_1` + `water_leak_alarm_2`) | Paired-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SR-ZG9050B-WS.html) |
| Sunricher | SR-ZG9050C-WS | water (`water_leak_alarm_1` + `water_leak_alarm_2`) | Paired-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SR-ZG9050C-WS.html) |
| Sunricher | SR-ZG9060B-CS | co (`carbon_monoxide_alarm_1` + `carbon_monoxide_alarm_2`) | Paired-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SR-ZG9060B-CS.html) |
| Sygonix | W08-Z10T | water (`water`) | Registry and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/W08-Z10T.html) |
| TCL | P2-WT | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/P2-WT.html) |
| Tesla Smart | TSL-SEN-GAS | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0204.html) |
| Third Reality | 3RWS0218Z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3RWS0218Z.html) |
| Third Reality | 3RWS18BZ | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/3RWS18BZ.html) |
| Trust | ZWLD-100 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ZWLD-100.html) |
| Tuya | 872WZ | level (`liquid_state`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/872WZ.html) |
| Tuya | 899WZ | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/899WZ.html) |
| Tuya | JKD-816COM-Z | co (`carbon_monoxide`), gas (`gas`) | Dual-input incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JKD-816COM-Z.html) |
| Tuya | ME201WZ | level (`liquid_state`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ME201WZ.html) |
| Tuya | ME202WZ | level (`liquid_state`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/ME202WZ.html) |
| Tuya | SNTZ009 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SNTZ009.html) |
| Tuya | TLC2206 | level (`liquid_state`) | MQTT discovery and incident simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TLC2206.html) |
| Tuya | TS0204 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0204.html) |
| Tuya | TS0207_water_leak_detector | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector.html) |
| Tuya | TS0207_water_leak_detector_1 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector_1.html) |
| Tuya | TS0207_water_leak_detector_3 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector_3.html) |
| Tuya | TS0601_gas_sensor_1 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_gas_sensor_1.html) |
| Tuya | TS0601_gas_sensor_2 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_gas_sensor_2.html) |
| Tuya | TS0601_gas_sensor_3 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_gas_sensor_3.html) |
| Tuya | TS0601_gas_sensor_4 | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_gas_sensor_4.html) |
| Tuya | TS0601_smoke_co | co (`carbon_monoxide`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_smoke_co.html) |
| Tuya | TS0601_water_sensor | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/TS0601_water_sensor.html) |
| Tuya | WLS-100z | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/WLS-100z.html) |
| Wally | U02I007C.01 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/U02I007C.01.html) |
| Waxman | 8840100H | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/8840100H.html) |
| Xenon Smart | X7633 | gas (`gas`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/X7633.html) |
| Xiaomi | JTQJ-BF-01LM/BW | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JTQJ-BF-01LM_BW.html) |
| Xiaomi | YTC4019RT | gas (`gas`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JTQJ-BF-01LM_BW.html) |
| Yandex | YNDX-00521 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) |
| Yandex | YNDX_00527 | water (`water_leak`) | Registry fixture | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/YNDX_00527.html) |
| Zorro Alert | JT-ZL2010Z | gas (`gas`) | MQTT discovery, incident and phone simulation | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/JT-ZL2010Z.html) |

Each signed-in household member can open the incident from its notification if they have permission to read the detector. To set the destination of **Open dashboard** underneath the incident, enter a local path under **AlarmMesh → Settings → Phone alert preferences**, for example `/dashboard-home/alarms`.

### Adding two wet/dry contacts

The wet-means-leak box confirms newly added generic contacts only. It starts
unchecked when you reopen Configure. Your previous selections are still
shown in the water detector list.

Check **Configure → Water leak detectors** first. Select both contacts and
confirm that wet means a leak. For an unlisted, registered wet/dry contact
use **Add custom alarm input → Water leak** once per contact. Check the
on/off meanings, then select the resulting inputs under **Configure**.
If the wizard recognizes an unselected water leak detector, it opens the
regular list during initial setup. For an existing installation, confirm
the detector directly to append it to the regular list. This preserves
your previous selection and creates no duplicate custom input. Check any
existing default water actions before adding a contact.
If a channel is rejected, check the device integration and original class.
Some gateways initially report dry before measuring, and some devices
expose a buzzer or soil moisture as a moisture contact. Do not change
the displayed class to bypass this check.
