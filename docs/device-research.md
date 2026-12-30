# Find a detector and its AlarmMesh functions

[Quick guide](help.md) · [Nederlandse hulp](help.nl.md) · [Installation](installation.md) · [Capability guide](device-compatibility.md)

**Missing from the list?** Check the detector in its source integration first. In AlarmMesh, choose **Detectors → Add detector**. Use **Add custom alarm input** to check an existing alarm signal. The wizard explains unsuitable inputs. For CO₂, humidity or temperature open **Detectors → Climate**. The device research below describes the models reviewed on the stated date.

Look up the **model and the integration that owns it in Home Assistant**. The first table takes you to the individual device records. Each record describes the input to select, any extra functions that have evidence, and which questions remain open. Research snapshot, 4 December 2026.

| Your connection | What the lookup covers |
| --- | --- |
| [Zigbee2MQTT](device-research/zigbee2mqtt.md) | 191 model/variant entries with a documented path to an alarm input. A further 20 entries explain ambiguous fields, proxies and exclusions. The review started from 6,037 website rows. |
| [ZHA](device-research/native.md#zha) | 44 exact device signatures, plus the [existing per-model Zigbee smoke assessments](device-catalog.md). Match the manufacturer fingerprint on Tuya devices. |
| [Z-Wave JS](device-research/zwave.md) | 108 candidate driver records from 2,374 named definitions. Individual links identify the applicable product IDs and firmware. Includes heat alarms awaiting a dedicated input mapping and acoustic listeners. |
| [Matter](device-research/matter.md) | 35 vendor/product records from 5,661 public register entries, five separately documented retail names and three bridged candidates. Some retail names refer to the same hardware. |
| [Shelly](device-research/native.md#shelly) | Five native Wi-Fi smoke and flood models. The Gen4 leak detectors also have separate Zigbee and Matter routes. |
| [HomeKit Device](device-research/native.md#homekit-device) | Eleven manufacturer- or Apple-documented accessories, including wired and battery Onelink models and Aqara bridge children. |
| [Other native integrations](device-research/native.md#additional-water-and-gas-integrations) | Ten additional leak routes, including Tapo, SwitchBot, Ecowitt and ESPHome. A wired ESPHome float can report high water. BTHome also supports a dedicated combustible-gas input. |

**How to read the evidence.** A reviewed model profile means AlarmMesh recognizes the documented input on the registered device. A native or conditional route means the integration must create a suitable Home Assistant entity. A candidate needs further evidence or code. A simulator result establishes software behavior for the tested states. A voluntary local test report records what someone observed on one model, firmware, connection and function. These categories answer different questions.

## What to select for each alarm

### Use a detector that isn't listed

AlarmMesh can follow a local reading from an unlisted model once its integration registers a sensor or binary sensor in Home Assistant. This works across brands and transports. The meaning of the reading must be documented for the installed device and mode. Choose a built-in profile when one is available, especially for detectors with two alarm inputs.

1. Open **Settings → Devices & services → AlarmMesh → Add custom alarm input**. During first installation, select **Set up a detector that isn't listed**.
2. Select the alarm type and the entity that reports the detector's local state. A name such as “Laundry probe” or “Rainwater tank” will also identify the source in alerts.
3. Enter the exact alarm and recovery values shown by the device. For a water-level measurement, enter the high-water and recovery marks in the displayed unit. Confirm the readings.
4. Open **Configure** and select the new **AlarmMesh** input under its alarm type. Assign it a room in Home Assistant, then choose its phones in **Groups**. **Silent practice** shows the route. For a shared dashboard, select the same AlarmMesh binary sensor in the household card.

| What the device supplies | How to configure it |
| --- | --- |
| A local smoke, CO, leak, heat or combustible-gas state | Select the matching alarm type. For example, a device might document `detected` and `clear`. Copy the exact values, including capitalization. A self-test, fault, or any other value outside that pair gives an unknown reading. |
| A wired float or an external contact | Select the installed role. Check the actual Home Assistant on/off values when the contact closes and opens. An unclassified or opening contact can use either polarity. A PushOk POK003 or POK010 requires a fixed contact mode and known wiring. [POK003](https://www.zigbee2mqtt.io/devices/POK003.html) · [POK010](https://www.zigbee2mqtt.io/devices/POK010.html) |
| A continuous water level, fill percentage, stored volume, or distance to water | Choose **High water level**. A tank could alarm at 85% and recover at 65%. A sensor mounted above the water could alarm at 20 cm and recover at 40 cm. These are examples. Use the marks for the installation. For a Bacchus water level meter via Zigbee2MQTT, enable its `out_of_service` entity. AlarmMesh pairs it with the chosen meter, suspends its reading during a fault and waits for a fresh sample after recovery. For other meters the selected reading must signal its own availability. [Bacchus meter fields](https://www.zigbee2mqtt.io/devices/Bacchus_Water_level_meter.html) |
| A manual help contact | Choose **Manual alarm** and its activation and reset states. Select a contact that reports both transitions. |

Across a lost connection, an unexpected state, a restored value or a changed unit, AlarmMesh keeps an open non-smoke incident until there is an explicit recovery. A water-level reading between the marks retains the previous decision. After startup or an interruption, a reading in that band stays unknown until a mark is reached. The configured input follows a rename of the original entity. A replacement with the same display name needs its own definition.

The wizard reads a device through Home Assistant. It cannot discover an offline-only detector, infer a room fire from temperature, or infer a CO alarm from CO₂ or ppm. A gateway that combines a self-test with a real alarm, or supplies a false clear during startup, needs a better upstream signal. For example, the Xiaomi Gateway water entity initializes to dry before receiving its first report. Its moisture entity is excluded from custom mappings. [Home Assistant gateway implementation](https://github.com/home-assistant/core/blob/2026.11.1/homeassistant/components/xiaomi_aqara/binary_sensor.py)

### Built-in inputs

| Function | What opens and clears the incident | Examples and limits |
| --- | --- | --- |
| Smoke | Local smoke binary on/off, or the reviewed model-specific smoke property. | Alecto SMART-SMOKE10 uses `smoke_state`. Sunricher SR-ZG9070A-SS has two smoke inputs. A relay or a self-test does not identify a local fire. Linked sound, own-stop and self-test each require their own [capability assessment](device-catalog.md). |
| Carbon monoxide | The native CO alarm on/off or Lincukoo E04CF-Z10T’s model-bound `co_state` alarm/normal. | Nous E12 and Heiman HS-720ES-ZB publish `carbon_monoxide`. A ppm reading, CO₂ monitor or forwarded CO signal cannot establish local detection. |
| Water leak | Wet opens an incident and dry clears it. Confirm the use of a native moisture contact during enrollment. | Aqara SJCGQ11LM publishes `water_leak`. On Nous E13 and Sygonix W08-Z10T, choose `water` only if wet electrodes mean leakage in this installation. The same products can sound their buzzer on water shortage. |
| Heat | A reviewed local heat-alarm bit on/off. | Heiman HM-5HA-E uses `alarm`. Develco HESZB-120 uses the misleading name `smoke`. Schneider W599001 provides distinct smoke and heat inputs. An ambient temperature or a battery-overheating diagnostic has no room heat-alarm contract. |
| High water | The reported level reaches high, the Bacchus station reports full, or a confirmed ESPHome float turns on. A valid lower level or off report clears it. | Tuya 872WZ, ME201WZ, ME202WZ and TLC2206 publish level categories. An ESPHome float requires an explicit installation choice. For the separate Bacchus tank **meter**, use the custom input wizard to set the high-water and recovery marks. |

Select the source under **Settings → Devices & services → AlarmMesh → Configure**. Choose its recipients in **Groups** or **Phone recipients**, then open **Silent practice** to preview routing. Each enrolled non-smoke source has its own incident. An unavailable source keeps its open incident until a valid clear arrives. New recognition is read-only. Linked sounding is off by default. [Household setup and incident behavior](household-alarms.md)

Ordinary temperature probes can be useful context for a household alarm. For example, SONOFF SNZB-02P (Zigbee), IKEA TIMMERFLOTTE (Matter) and Shelly Plus H&T (Wi-Fi) report the room temperature and humidity. AlarmMesh currently has no incident input for a user-defined temperature threshold. These sensors therefore belong in a temperature dashboard until there is an explicit threshold feature. [SONOFF device fields](https://www.zigbee2mqtt.io/devices/SNZB-02P.html) · [IKEA specifications](https://www.ikea.com/us/en/p/timmerflotte-temperature-humidity-sensor-smart-50618957/) · [Shelly specifications](https://kb.shelly.cloud/knowledge-base/shelly-plus-h-t)

## What this round added

| Zigbee2MQTT model | Added to the local product catalog | What the software checks |
| --- | --- | --- |
| Heiman HM-5HA-E | Heat from `alarm` | Separate IAS alarm and test bits. The temperature, mute and linked-siren controls are outside the input. [Converter](https://github.com/Koenkk/zigbee-herdsman-converters/blob/9efa3ea7684a406bae12e6c134a627d3f76b6b50/src/devices/heiman.ts) |
| Heiman L1-E and HYSYIOT HS222Z | Water leak from `water_leak` | Each exact vendor/model and the original moisture class. |
| Nous E13 and Sygonix W08-Z10T | Water leak from `water` | The class and property distinguish wet electrodes from the configurable buzzer. |
| Heiman HS-720ES-ZB | Named CO profile for the existing native CO route | The local CO binary sensor enrolls independently of the warning/siren facility. |
| Lincukoo E04CF-Z10T | CO from `co_state` | Only alarm/normal count. Gas, concentration and the setpoint are separate. |
| Bacchus Water_Station | High water from `full` | Only the full-tank binary contact counts. The station has its own pump and buzzer controls. |

The catalog also includes the dedicated leak status on Lincukoo W04-Z10T and W10-Z10T, the optional leak cable on the Sinopé RM3500ZB, and the gas input on Jikaida JKD-839Z, Xenon Smart X7633 and Zorro Alert JT-ZL2010Z. See the [full model matrix](household-alarms.md#reviewed-zigbee2mqtt-models).

## Detectors with two alarm inputs

Select the detector once under **Carbon monoxide** or **Water leak**. The choice marked **Alarm 1 + 2** monitors both Zigbee2MQTT inputs. This applies to the Sunricher SR-ZG9060B-CS for CO and the ADEO 83633206, BlitzWolf BW-IS9, Sunricher SR-ZG9050B-WS and SR-ZG9050C-WS for leaks.

Either input opens one incident for that detector. Each chosen phone gets one notification request, including when both inputs activate or two groups contain the same phone. Both inputs must report clear before the next alarm can start a new incident. If only one input is available, it can still raise an alarm. A missing, unknown or restored reading keeps an existing incident open. Restarting Home Assistant preserves the incident and its notification record.

The full Zigbee2MQTT household catalog has 163 model/variant records across its six non-smoke alarm types. The lookup also includes smoke and eligible native CO entities. These counts overlap.

## Where further integration is justified

1. **Native heat.** Climax HD-9ZW, FireAngel ZHT-630 and Siterwell GS412 are heat candidates. Home Assistant creates event-specific entities, but overheat and underheat can both have the heat class. Some are diagnostic. A future adapter needs evidence of the event code, endpoint and explicit recovery before creating a heat incident. [HA Notification mapping](https://github.com/home-assistant/core/blob/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components/zwave_js/binary_sensor.py)
2. **Installation-specific levels and wired floats.** Use a custom input for a continuous level or a contact with known polarity. Automatic discovery still needs evidence about installation mode, fault reporting and water direction. [Level and float records](device-research/zigbee2mqtt.md#candidates-and-exclusions)
3. **Reduce hardware testing to unresolved cases.** A local report is most valuable when a function differs from its documented mapping. Record model, connection, firmware if known, selected input and the observed alarm/clear sequence. Missing data, successful software dispatch, a received phone alert and an audible siren are four different observations. Reports stay local unless their owner chooses to share the preview. [Local reports](household-alarms.md#using-volunteered-feedback)

## Research scope and freshness

The Zigbee2MQTT review combined the structured expose index with product-role searches and read the matching pages. The model-specific inputs were checked against the discovery mapping and exercised with synthetic registered devices. For ZHA, driver signatures supplement the standard entity contract. For Z-Wave JS, model descriptions identify candidates, while the actual node interview determines available reports. The Matter scan selected the smoke/CO and water-leak device types and relevant product-name matches, then kept conflicting identities visible. Bridged children, configurable generic inputs and private-label variants can be missing from any published register. No physical unit was tested in this review.

- [Zigbee2MQTT index revision](https://github.com/Koenkk/zigbee2mqtt.io/blob/bcbfd26f23a2b194a51d9b03cf407c58c98ef75a/docs/supported-devices/README.md) · [Home Assistant discovery mapping](https://github.com/Koenkk/zigbee2mqtt/blob/11eb3b11ecf942e1668ffefa250dc039734e30c6/lib/extension/homeassistant.ts) · [Rebuild the offline household profiles](../dev/catalog/review_hazards.py)
- [ZHA device handlers](https://github.com/zigpy/zha-device-handlers/tree/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks) · [Z-Wave JS definitions](https://github.com/zwave-js/zwave-js/tree/54272102344bf359e5e4ebe0f25b638a17d354af/packages/config/config/devices)
- [Matter product records](https://on.dcl.csa-iot.org/dcl/model/models?pagination.limit=10000) · [Matter vendor register](https://on.dcl.csa-iot.org/dcl/vendorinfo/vendors?pagination.limit=10000) · [Home Assistant Core mapping baseline](https://github.com/home-assistant/core/tree/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components)
- [Apple accessory directory](https://www.apple.com/home/accessories/) · [Shelly manufacturer catalog](https://kb.shelly.cloud/knowledge-base/devices). Individual vendor references are in the lookup tables.
