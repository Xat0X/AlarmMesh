# ZHA, Shelly and HomeKit Device lookup

Use the connection shown on **the device in Home Assistant**. The same retail name can use Zigbee2MQTT, ZHA, a vendor bridge or Matter. Each path exposes its own inputs and controls.

## ZHA

The table names the model strings matched by ZHA device handlers. A handler can report several functions on different endpoints. Select the local smoke or CO binary entity, or confirm a moisture entity represents a leak. The ZHA entity and its actual reported class are required. The same Zigbee hardware can work through standard IAS Zone without a custom handler. [ZHA integration](https://www.home-assistant.io/integrations/zha/)

| Manufacturer or signature | Model reported over Zigbee | AlarmMesh route | Handler / qualification |
| --- | --- | --- | --- |
| Aqara / LUMI | `lumi.flood.acn001` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/xiaomi/aqara/water_acn001.py) · Select moisture. |
| Aqara / LUMI | `lumi.flood.agl02` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/xiaomi/aqara/water_agl02.py) · Select moisture. |
| Aqara / LUMI | `lumi.sensor_smoke.acn03` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/xiaomi/aqara/smoke.py) · Use the locally reported smoke condition. |
| Aqara / LUMI | `lumi.sensor_wleak.aq1` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/xiaomi/aqara/wleak_aq1.py) · Leak electrodes. |
| CTM Lyng | `AX Water Sensor` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/ctm/water_sensor.py) · Confirm that its wet contact is a leak. |
| Heiman | `CO_CTPG` | CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Heiman | `CO_V15` | CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Heiman | `HM-722ESY-E-PLUS` | CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hm_722_esy_e_plus.py) · Select the local binary alarm. |
| Heiman | `HS1CA-E PLUS` | CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hs1ca_e_plus.py) · Select the local binary alarm. |
| Heiman | `HS1CA-E-PLUS` | CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hs1ca_e_plus.py) · The dash spelling is also registered. |
| Heiman | `HS1SA-E-PLUS` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hs1sa_efa.py) · Test and linked sounder are separate functions. |
| Heiman | `HS1SA-EF-3.0` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hs1sa_efa.py) · Use the separate local smoke entity. |
| Heiman | `S1-TL` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/s1_tl.py) · ZHA signature. A different provider can use another identifier. |
| Heiman | `SMOK_YDLV10` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Heiman | `SmokeSensor-EF-3.0` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Heiman | `SmokeSensor-EF2-3.0` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/hs1sa_e_lover.py) · Match the exact device signature. |
| Heiman | `SmokeSensor-EM` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Heiman | `SmokeSensor-N-3.0` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/heiman/smoke.py) · Use the original HA class after the device interview. |
| Schneider Electric | `755WSA` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/schneiderelectric/smoke.py) · Check the local source. The Zigbee2MQTT heat mapping is provider-specific. |
| Schneider Electric | `W599001` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/schneiderelectric/smoke.py) · Check the local source. The Zigbee2MQTT heat mapping is provider-specific. |
| Schneider Electric | `W599501` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/schneiderelectric/smoke.py) · Check the local source. The Zigbee2MQTT heat mapping is provider-specific. |
| Sercomm | `SZ-WTD02N_SF` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/sercomm/flood_sensor.py) · Confirm its local moisture contact. |
| TZE200_0zaf1cr8 | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| Third Reality | `3RWS18BZ` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/thirdreality/water_leak_sensor.py) · Local moisture contact. |
| Waxman | `leakSMART Water Sensor V2` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/waxman/leaksmart.py) · Different signatures exist for this model string. |
| Xiaomi / LUMI | `lumi.sensor_smoke` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/xiaomi/mija/smoke.py) · Use the local smoke entity. |
| _TYST11_qq9mpfhw | `q9mpfhw` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_water_leak.py) · Tuya SNTZ009 signature. |
| _TZE200_aycxwiau | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE200_dq1mfjug | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE200_m9skfctm | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE200_ntcy3xu1 | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE200_qq9mpfhw | `TS0601` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_water_leak.py) · NEO NAS-WS02B0 signature. |
| _TZE200_rccxox8p | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE200_vzekyi4c | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE204_kgaxpvxr | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE204_ntcy3xu1 | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE204_vawy74yh | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE284_0zaf1cr8 | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE284_n4ttsck2 | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| _TZE284_rccxox8p | `TS0601` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/tuya/tuya_smoke.py) · The manufacturer fingerprint is required. Other TS0601 devices may measure CO₂, humidity or another quantity. |
| frient | `FLSZB-110` | Leak | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/develco/water_leak.py) · Optional temperature is separate. |
| frient / Develco | `HESZB-120` | Heat candidate | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/develco/heat_alarm.py) · Endpoint 35 identifies an IAS alarm. A dedicated ZHA heat route needs separate implementation. |
| frient / Develco | `SCAZB-141` | Smoke + CO | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/develco/smoke_alarm_us.py) · Look for smoke on endpoint 35 and local CO on 46. The handler corrects the CO zone type. |
| frient / Develco | `SMSZB-120` | Smoke | [Device handler](https://github.com/zigpy/zha-device-handlers/blob/1c6d1dc2af35d63e39a44d9f53d0e7c553b4d035/zhaquirks/develco/smoke_alarm.py) · Use the IAS source. Sounder requirements are assessed separately. |

The existing smoke catalog also lists the ZHA assessment for each of its 70 Zigbee model/variant entries, including standard-IAS candidates and variants without signature evidence. A smoke-named field on a heat detector still needs the proper heat route. [Per-model ZHA detection, start and stop](../device-catalog.md)

## Shelly

These manufacturer-documented candidates use the HA binary class on the registered detector. Verify the service of the actual accessory or bridged child. Provider discovery and firmware determine the optional fields. [HA implementation](https://github.com/home-assistant/core/blob/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components/shelly/binary_sensor.py)

| Model / manufacturer source | Alarm | Home Assistant binding and limits |
| --- | --- | --- |
| [Flood (Gen 1)](https://kb.shelly.cloud/knowledge-base/shelly-flood) | Leak | Flood contact → moisture. Rain-detection placement changes what wet means. |
| [Flood Gen4 (S4SN-0071A)](https://kb.shelly.cloud/knowledge-base/shelly-flood-gen4) | Leak | Native flood component → moisture. Use the leak cable. Matter and Zigbee have separate entries. |
| [Flood S Gen4 (S4SN-0071Z)](https://kb.shelly.cloud/knowledge-base/shelly-flood-s-gen4) | Leak | Native flood component → moisture when exposed. Select the platform actually paired. |
| [Smoke (SHSM-01)](https://shelly-api-docs.shelly.cloud/gen1/#shelly-smoke) | Smoke | Gen 1 sensor smoke flag. Temperature updates and periodic wake-up have other meanings. |
| [Plus Smoke (SNSN-0031Z)](https://kb.shelly.cloud/knowledge-base/shelly-plus-smoke) | Smoke | RPC smoke alarm → smoke entity. Battery and smoke are separate. |

## HomeKit Device

These manufacturer-documented candidates use the HA binary class on the registered detector. Verify the service of the actual accessory or bridged child. Provider discovery and firmware determine the optional fields. [HA implementation](https://github.com/home-assistant/core/blob/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components/homekit_controller/binary_sensor.py)

| Model / manufacturer source | Alarm | Home Assistant binding and limits |
| --- | --- | --- |
| [Eve Water Guard](https://www.evehome.com/en-us/support/eve-water-guard) | Leak | LeakDetected from the sensing cable. The manufacturer documents clearance after the cable dries. |
| [FIBARO Flood Sensor FGBHFS-101](https://manuals.fibaro.com/content/manuals/en/FGBHFS-101/FGBHFS-101-EN-T-v1.1.pdf) | Leak | HomeKit water contact. Temperature is separate. FGFS-101 uses Z-Wave. |
| [FIBARO CO Sensor FGBHCD-001](https://manuals.fibaro.com/content/manuals/en/FGBHCD-001/FGBHCD-001-EN-T-v1.1.pdf) | CO | CarbonMonoxideDetected. Use the alarm bit independently of concentration or test status. |
| [Netatmo Smart Smoke Alarm](https://www.netatmo.com/document/3d94d05b-7ff6-41ac-af0b-6aa862ea640a.pdf) | Smoke | SmokeDetected if present after HomeKit pairing. Enroll this alarm separately from the Netatmo CO model. |
| [Netatmo Smart Carbon Monoxide Alarm](https://helpcenter.netatmo.com/hc/en-us/articles/4404652801298-What-can-I-do-with-Apple-HomeKit) | CO | CarbonMonoxideDetected on the HomeKit accessory. Do not select an air-quality measurement. |
| [First Alert Onelink Safe & Sound](https://support.firstalert.com/s/article/Onelink-Safe-Sound-FAQs) | Smoke + CO | If both local characteristics reach HA, enroll them separately. The speaker has its own function. |
| [Meross GS559AH kit / GS559A alarm](https://www.meross.com/en-gc/product-detail/%5BEN%2014604%5D%20Smart%20Smoke%20Alarm%20Kit/120) | Smoke | Check the smoke service on the child accessory through the HomeKit-compatible hub. |
| [Onelink Smoke and Carbon Monoxide Alarm, battery powered](https://www.apple.com/home/accessories/) | Smoke + CO | Look for each local characteristic separately. Battery and the audible self-test are separate functions. |
| [Onelink Smoke and Carbon Monoxide Alarm, hardwired](https://www.apple.com/home/accessories/) | Smoke + CO | Same local characteristics if exposed. Identify the originating accessory in an interconnected installation. |
| [Aqara Water Leak Sensor](https://partnerships.aqara.com/products/aqara-water-leak-sensor) | Leak | Requires a HomeKit-compatible Aqara hub that exports the child’s LeakDetected service. |
| [Aqara Water Leak Sensor T1](https://www.aqara.com/en/water-leak-sensor-t1/water-leak-sensor-t1-faq) | Leak | Check the child on the paired HomeKit bridge. A direct Zigbee pairing uses a different model assessment. |

The generic smoke and native CO contracts also apply to other providers that supply an eligible HA alarm. HomeKit Device is the integration that imports the accessory into HA. A HomeKit Bridge exporting a dashboard, a CO₂ service, or a home hub on its own does not supply these detector functions. [HomeKit Device setup](https://www.home-assistant.io/integrations/homekit_controller/)
