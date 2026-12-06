# Zigbee2MQTT device lookup

Use the model number **and** the Zigbee2MQTT connection. Each model links to its converter documentation. A Home Assistant device must expose the indicated entity before you can select it. A combination product can have more than one independent alarm.

**Read the signals.** A binary alarm opens on the Home Assistant state `on` and clears on `off`. Reviewed smoke, CO and leak enums use `alarm` / `normal`. For `liquid_state`, high opens the incident and normal or low clears it. Missing or restored values cannot clear an active incident. Phone alerts follow the selected alarm type and group.

The evidence column distinguishes entries in AlarmMesh’s reviewed software catalog from products expected to work through a native Home Assistant class. Linked sound and stop have a separate, opt-in assessment for each exact model. Published test, mute, interconnect and battery properties are supplementary device data. [Sounder and test assessments](../device-catalog.md) · [Research scope](../device-research.md)

## Model lookup

| Maker and model | Selectable source and property | Other published information¹ | AlarmMesh evidence / limitation |
| --- | --- | --- | --- |
| [ADEO 83633206](https://www.zigbee2mqtt.io/devices/83633206.html) | Leak `water_leak_alarm_1`, `water_leak_alarm_2` | `battery`, `battery_low`, `tamper` | Select the detector once. Either input opens its incident. Both inputs must report clear. |
| [Alecto SMART-SMOKE10](https://www.zigbee2mqtt.io/devices/SMART-SMOKE10.html) | Smoke `smoke_state` | `battery`, `checking_result` | Reviewed model. Model-bound enum. Self-check and silence cannot sound the group. |
| [AOYAN AY222Z](https://www.zigbee2mqtt.io/devices/AY222Z.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Aqara JY-GZ-01AQ](https://www.zigbee2mqtt.io/devices/JY-GZ-01AQ.html) | Smoke `smoke` | `battery`, `test` | Reviewed model. Sounder profile `aqara_mqtt` with start only. |
| [Aqara JY-GZ-03AQ](https://www.zigbee2mqtt.io/devices/JY-GZ-01AQ.html) | Smoke `smoke` | `battery`, `test` | Reviewed model. Sounder profile `aqara_mqtt` with start only. |
| [Aqara SJCGQ11LM](https://www.zigbee2mqtt.io/devices/SJCGQ11LM.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Aqara SJCGQ12LM](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Aqara SJCGQ12LM-ES](https://www.zigbee2mqtt.io/devices/SJCGQ12LM-ES.html) | Leak `water_leak` | `battery_low` | Reviewed model. |
| [Aqara SJCGQ13LM](https://www.zigbee2mqtt.io/devices/SJCGQ13LM.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Aqara WL-S02D](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Aubess IH-K665](https://www.zigbee2mqtt.io/devices/IH-K665.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [AVATTO ZSD20](https://www.zigbee2mqtt.io/devices/ZSD20.html) | Smoke `smoke_sensor_state` | `battery` | Reviewed model. Model-bound enum. Use the local alarm state. |
| [Bacchus Water_Station](https://www.zigbee2mqtt.io/devices/Water_Station.html) | High water `full` | — | Reviewed model. The full-tank contact opens high water when true and clears when false. Pump and beeper outputs are outside this route. |
| [Besisglas WL01](https://www.zigbee2mqtt.io/devices/WL01.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [BlitzWolf BW-IS9](https://www.zigbee2mqtt.io/devices/BW-IS9.html) | Leak `water_leak_alarm_1`, `water_leak_alarm_2` | `battery`, `battery_low`, `tamper` | Select the detector once. Either input opens its incident. Both inputs must report clear. |
| [Bosch 8750001213](https://www.zigbee2mqtt.io/devices/8750001213.html) | Smoke `smoke` | `battery`, `temperature` | Reviewed model. Sounder profile `bosch_twinguard_mqtt` with start only. |
| [Bosch BSD-2](https://www.zigbee2mqtt.io/devices/BSD-2.html) | Smoke `smoke` | `battery`, `battery_low` | Reviewed model. Sounder profile `bosch_bsd_mqtt` with start only. |
| [Bosch BSEN-W](https://www.zigbee2mqtt.io/devices/BSEN-W.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Candeo C-ZB-SEWA](https://www.zigbee2mqtt.io/devices/C-ZB-SEWA.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Cavius 2103](https://www.zigbee2mqtt.io/devices/SMSZB-120.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Sounder profile `smszb_mqtt` with start only. |
| [Centralite 3315-Geu](https://www.zigbee2mqtt.io/devices/3315-Geu.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [Climax CO-8ZBS](https://www.zigbee2mqtt.io/devices/CO-8ZBS.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Climax SD-8SCZBS](https://www.zigbee2mqtt.io/devices/SD-8SCZBS.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. Sounder profile `ias_mqtt` with start only. |
| [Climax WLS-15ZBS](https://www.zigbee2mqtt.io/devices/WLS-15ZBS.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Climax WS-15ZBS](https://www.zigbee2mqtt.io/devices/WS-15ZBS.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [CR Smart Home TS0207](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [CTM Lyng AX_Water_Sensor](https://www.zigbee2mqtt.io/devices/AX_Water_Sensor.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Datek HSE2919E](https://www.zigbee2mqtt.io/devices/HSE2919E.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [Develco FLSZB-110](https://www.zigbee2mqtt.io/devices/FLSZB-110.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [Develco HESZB-120](https://www.zigbee2mqtt.io/devices/HESZB-120.html) | Heat `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Thermal detector. New selections use heat. Existing smoke groups need an explicit migration. Sounder profile `ias_mqtt` with start only. |
| [Develco SMSZB-120](https://www.zigbee2mqtt.io/devices/SMSZB-120.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Sounder profile `smszb_mqtt` with start only. |
| [Dongguan Daying Electornics Technology YG400A](https://www.zigbee2mqtt.io/devices/TS0205.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [Evology PAT04-A](https://www.zigbee2mqtt.io/devices/PAT04-A.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [eWeLink CK-TLSR8656-SS5-01(7019)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-SS5-01(7019).html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [eWeLink CK-TLSR8656-SS5-01(7035)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-SS5-01(7035).html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [eWeLink CK-TLSR8656-SS5-01(7037)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-SS5-01(7037).html) | CO `carbon_monoxide` | `battery`, `co` | Reviewed model. |
| [eWeLink CK-TLSR8656-Z123SE22DY-01(7035)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-Z123SE22DY-01(7035).html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [eWeLink CK-TLSR8656-Z123SE24DY-01(7037)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-Z123SE24DY-01(7037).html) | CO `carbon_monoxide` | `battery`, `co` | Reviewed model. |
| [eWeLink CK-TLSR8656-Z23SE11HW-01(7019)](https://www.zigbee2mqtt.io/devices/CK-TLSR8656-Z23SE11HW-01(7019).html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [eWeLink SNZB-05](https://www.zigbee2mqtt.io/devices/SNZB-05.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [EZVIZ CS-T10C](https://www.zigbee2mqtt.io/devices/CS-T10C.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Feibit SCA01ZB](https://www.zigbee2mqtt.io/devices/SCA01ZB.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Feibit SSA01ZB](https://www.zigbee2mqtt.io/devices/SSA01ZB.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Feibit SWA01ZB](https://www.zigbee2mqtt.io/devices/SWA01ZB.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [FireAngel W2-Module](https://www.zigbee2mqtt.io/devices/W2-Module.html) | CO `carbon_monoxide` | `battery` | Reviewed model. |
| [FireAngel ZBCO-AE-10X-EUR](https://www.zigbee2mqtt.io/devices/ZBCO-AE-10X-EUR.html) | CO `carbon_monoxide` | `battery_low`, `tamper`, `test` | Reviewed model. |
| [Frient 94430](https://www.zigbee2mqtt.io/devices/SMSZB-120.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Sounder profile `smszb_mqtt` with start only. |
| [Frient 94431](https://www.zigbee2mqtt.io/devices/HESZB-120.html) | Heat `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Same thermal input as HESZB-120. Sounder profile `ias_mqtt` with start only. |
| [GISE GSKS-ZB](https://www.zigbee2mqtt.io/devices/GSKS-ZB.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [GS SSHM-I1](https://www.zigbee2mqtt.io/devices/SSHM-I1.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [GS SWHM-I1](https://www.zigbee2mqtt.io/devices/SWHM-I1.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Halo Smart Labs HALO](https://www.zigbee2mqtt.io/devices/HALO.html) | Smoke `smoke` + CO `carbon_monoxide` | `battery`, `battery_low`, `tamper`, `test`, `temperature` | Reviewed model. |
| [Halo Smart Labs HALO+](https://www.zigbee2mqtt.io/devices/HALO+.html) | Smoke `smoke` + CO `carbon_monoxide` | `battery`, `battery_low`, `tamper`, `test`, `temperature` | Reviewed model. |
| [Heiman C1-M](https://www.zigbee2mqtt.io/devices/C1-M.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `test`, `fault_state`, `temperature`, `co` | Reviewed model. |
| [Heiman HM-5HA-E](https://www.zigbee2mqtt.io/devices/HM-5HA-E.html) | Heat `alarm` | `battery`, `battery_low`, `tamper`, `test`, `fault_state`, `temperature` | Reviewed model. IAS alarm bit on a dedicated heat detector. Temperature, test and link feedback are separate. |
| [Heiman HM-636THV-AC-M](https://www.zigbee2mqtt.io/devices/HM-636THV-AC-M.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature`, `co` | Reviewed model. Sounder profile `heiman_cascade_mqtt` with own-stop. |
| [Heiman HM-722ESY-E Plus](https://www.zigbee2mqtt.io/devices/HM-722ESY-E_Plus.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `test`, `fault_state`, `temperature`, `co` | Reviewed model. |
| [Heiman HS-720ES](https://www.zigbee2mqtt.io/devices/HS-720ES.html) | CO `carbon_monoxide` | `battery`, `co` | Reviewed model. |
| [Heiman HS-720ES-ZB](https://www.zigbee2mqtt.io/devices/HS-720ES-ZB.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Heiman HS15A-M](https://www.zigbee2mqtt.io/devices/HS15A-M.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. Sounder profile `ias_mqtt` with start only. |
| [Heiman HS1CA-E](https://www.zigbee2mqtt.io/devices/HS1CA-E.html) | CO `carbon_monoxide` | `battery`, `battery_low` | Reviewed model. |
| [Heiman HS1CA-E-PLUS](https://www.zigbee2mqtt.io/devices/HS1CA-E-PLUS.html) | CO `carbon_monoxide` | `battery`, `battery_low`, `test`, `fault_state`, `temperature`, `co` | Reviewed model. |
| [Heiman HS1CA-M](https://www.zigbee2mqtt.io/devices/HS1CA-M.html) | CO `carbon_monoxide` | `battery`, `battery_low` | Reviewed model. |
| [Heiman HS1SA-E](https://www.zigbee2mqtt.io/devices/HS1SA-E.html) | Smoke `smoke` | `battery`, `battery_low`, `test` | Reviewed model. |
| [Heiman HS1SA-E Lover](https://www.zigbee2mqtt.io/devices/HS1SA-E_Lover.html) | Smoke `smoke` | `battery`, `battery_low`, `test` | Reviewed model. Sounder profile `heiman_cascade_mqtt` with own-stop. |
| [Heiman HS1SA-E-PLUS](https://www.zigbee2mqtt.io/devices/HS1SA-E-PLUS.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature` | Reviewed model. Sounder profile `heiman_mqtt` with own-stop. |
| [Heiman HS1WL/HS3WL](https://www.zigbee2mqtt.io/devices/HS1WL_HS3WL.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Heiman HS2SA-1](https://www.zigbee2mqtt.io/devices/HS2SA-1.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [Heiman HS2SA-EF-3.0](https://www.zigbee2mqtt.io/devices/HS2SA-EF-3.0.html) | Smoke `smoke` | `battery`, `battery_low`, `test` | Reviewed model. |
| [Heiman HS2WL](https://www.zigbee2mqtt.io/devices/HS2WL.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [Heiman HS3SA/HS1SA](https://www.zigbee2mqtt.io/devices/HS3SA_HS1SA.html) | Smoke `smoke` | `battery`, `battery_low`, `test` | Reviewed model. |
| [Heiman L1-E](https://www.zigbee2mqtt.io/devices/L1-E.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Heiman S1-E](https://www.zigbee2mqtt.io/devices/S1-E.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature` | Native HA class, conditional. Local smoke source. Test, mute and siren properties alone grant no AlarmMesh command. |
| [Heiman S1-M](https://www.zigbee2mqtt.io/devices/S1-M.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature` | Reviewed model. Sounder profile `heiman_cascade_mqtt` with own-stop. |
| [Heiman S1-TL-AI](https://www.zigbee2mqtt.io/devices/S1-TL-AI.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `temperature` | Reviewed model. Sounder profile `heiman_cascade_mqtt` with own-stop. |
| [Heiman S2-E](https://www.zigbee2mqtt.io/devices/S2-E.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature` | Reviewed model. Sounder profile `heiman_cascade_mqtt` with own-stop. |
| [Heiman SC6](https://www.zigbee2mqtt.io/devices/SC6.html) | Smoke `smoke` | `battery`, `battery_low`, `test`, `fault_state`, `temperature`, `co` | Native HA class, conditional. Smoke can be selected. CO is a measurement. The general alarm severity and link status do not identify a local CO incident. |
| [Heimgard Technologies HT-SMO-2](https://www.zigbee2mqtt.io/devices/HT-SMO-2.html) | Smoke `smoke` | `battery`, `battery_low` | Reviewed model. |
| [HOBEIAN ZG-222Z](https://www.zigbee2mqtt.io/devices/ZG-222Z.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [HOBEIAN ZG-222ZA](https://www.zigbee2mqtt.io/devices/ZG-222ZA.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [HOBEIAN ZG-226Z](https://www.zigbee2mqtt.io/devices/ZG-226Z.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Hommyn WS-20-Z](https://www.zigbee2mqtt.io/devices/WS-20-Z.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [HYSYIOT HS222Z](https://www.zigbee2mqtt.io/devices/HS222Z.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [HZC Electric S900W-ZG](https://www.zigbee2mqtt.io/devices/S900W-ZG.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [IKEA E2202](https://www.zigbee2mqtt.io/devices/E2202.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Immax 07519L](https://www.zigbee2mqtt.io/devices/07519L.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Iris 3315-L](https://www.zigbee2mqtt.io/devices/3315-L.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [KnockautX SMOAL024](https://www.zigbee2mqtt.io/devices/TS0601_smoke_3.html) | Smoke `smoke` | — | Reviewed model. |
| [Konke KK-WA-J01W](https://www.zigbee2mqtt.io/devices/KK-WA-J01W.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Konke KK-WA-J01W-2020](https://www.zigbee2mqtt.io/devices/KK-WA-J01W-2020.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Konke LH07321](https://www.zigbee2mqtt.io/devices/LH07321.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [Konke TW-S1](https://www.zigbee2mqtt.io/devices/TW-S1.html) | Smoke `smoke` | `battery_low` | Reviewed model. |
| [LifeControl MCLH-07](https://www.zigbee2mqtt.io/devices/MCLH-07.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Lincukoo E04CF-Z10T](https://www.zigbee2mqtt.io/devices/E04CF-Z10T.html) | CO `co_state` | `checking_result`, `co` | Reviewed model. Use the CO alarm enum. The CO measurement, gas alarm and threshold settings have other meanings. |
| [Lincukoo W04-Z10T](https://www.zigbee2mqtt.io/devices/W04-Z10T.html) | Leak `alarm_status` | `alarm_switch` | Select the reported alarm. Only `normal` clears the incident. |
| [Lincukoo W10-Z10T](https://www.zigbee2mqtt.io/devices/W10-Z10T.html) | Leak `alarm_status` | `alarm_switch` | The mute setting is independent of the reported leak. |
| [Linkind LS21001](https://www.zigbee2mqtt.io/devices/LS21001.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Meian SW02](https://www.zigbee2mqtt.io/devices/SW02.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Moes JKD-513COM-Z](https://www.zigbee2mqtt.io/devices/JKD-513COM-Z.html) | Smoke `smoke` + CO `carbon_monoxide` | `battery` | Reviewed model. |
| [Moes ZC-HM](https://www.zigbee2mqtt.io/devices/ZC-HM.html) | CO `carbon_monoxide` | `battery`, `co` | Reviewed model. |
| [Moes ZSS-HM-SSD01](https://www.zigbee2mqtt.io/devices/ZSS-HM-SSD01.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [Moes ZSS-QY-WL-C-MS](https://www.zigbee2mqtt.io/devices/ZSS-QY-WL-C-MS.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [MultIR MIR-SM200](https://www.zigbee2mqtt.io/devices/MIR-SM200.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [MultIR MIR-WA100](https://www.zigbee2mqtt.io/devices/MIR-WA100.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Namron 4512764](https://www.zigbee2mqtt.io/devices/4512764.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Nedis ZBDS10WT](https://www.zigbee2mqtt.io/devices/ZBDS10WT.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [NEO NAS-WS02B0](https://www.zigbee2mqtt.io/devices/TS0601_water_sensor.html) | Leak `water_leak` | — | Reviewed model. |
| [Niceboy ORBIS Water Sensor](https://www.zigbee2mqtt.io/devices/ORBIS_Water_Sensor.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Nous E12](https://www.zigbee2mqtt.io/devices/E12.html) | CO `carbon_monoxide` | `test` | Reviewed model. |
| [Nous E13](https://www.zigbee2mqtt.io/devices/E13.html) | Leak `water` | `battery` | Reviewed model. Direct wet electrodes. The buzzer can be set to alert on water absence. |
| [Nous E4](https://www.zigbee2mqtt.io/devices/E4.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Nous E8](https://www.zigbee2mqtt.io/devices/E8.html) | Smoke `smoke` | `battery_low`, `tamper` | Reviewed model. |
| [Nue / 3A HGZB-14A](https://www.zigbee2mqtt.io/devices/HGZB-14A.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [ONENUO 288WZ](https://www.zigbee2mqtt.io/devices/288WZ.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [ORVIBO SW21](https://www.zigbee2mqtt.io/devices/SW21.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [ORVIBO SW30](https://www.zigbee2mqtt.io/devices/SW30.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [Oujiabao CR701-YZ](https://www.zigbee2mqtt.io/devices/CR701-YZ.html) | CO `carbon_monoxide` | `battery_low`, `tamper` | Reviewed model. |
| [OWON WLS316](https://www.zigbee2mqtt.io/devices/WLS316.html) | Leak `water_leak` | `battery_low` | Reviewed model. |
| [Perenio PECLS01](https://www.zigbee2mqtt.io/devices/PECLS01.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Philio PAT04-A](https://www.zigbee2mqtt.io/devices/PAT04-A.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Quirky POFLW-WH02](https://www.zigbee2mqtt.io/devices/POFLW-WH02.html) | Leak `water_leak` | `battery_low` | Reviewed model. |
| [Salus Controls WLS600](https://www.zigbee2mqtt.io/devices/WLS600.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [Sber SBDV-00154](https://www.zigbee2mqtt.io/devices/SBDV-00154.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Schneider Electric 755WSA](https://www.zigbee2mqtt.io/devices/755WSA.html) | Smoke `smoke` + Heat `heat` | `battery`, `battery_low`, `tamper`, `test`, `temperature` | Reviewed model. Select smoke and heat separately. |
| [Schneider Electric CCT592011](https://www.zigbee2mqtt.io/devices/CCT592011.html) | Leak `water_leak` | `battery_low`, `tamper` | Reviewed model. |
| [Schneider Electric W599001](https://www.zigbee2mqtt.io/devices/W599001.html) | Smoke `smoke` + Heat `heat` | `battery`, `battery_low`, `tamper`, `test`, `temperature` | Reviewed model. Select smoke and heat separately. |
| [Schneider Electric W599501](https://www.zigbee2mqtt.io/devices/W599501.html) | Smoke `smoke` + Heat `heat` | `battery`, `battery_low`, `tamper`, `test`, `temperature` | Reviewed model. Select smoke and heat separately. |
| [Sercomm SZ-WTD03](https://www.zigbee2mqtt.io/devices/SZ-WTD03.html) | Leak `water_leak` | `battery_low` | Reviewed model. |
| [Shelly S4SN-0071A](https://www.zigbee2mqtt.io/devices/S4SN-0071A.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Shelly S4SN-0071Z](https://www.zigbee2mqtt.io/devices/S4SN-0071Z.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [ShinaSystem FAM-300Z](https://www.zigbee2mqtt.io/devices/FAM-300Z.html) | Smoke `smoke` | `battery` | Reviewed model. Sounder profile `shina_mqtt` with start only. |
| [Sinopé RM3500ZB](https://www.zigbee2mqtt.io/devices/RM3500ZB.html) | Leak `water_leak` | Heater switch, temperature | Use with the optional leak cable fitted. |
| [Sinopé WL4200](https://www.zigbee2mqtt.io/devices/WL4200.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [Sinopé WL4200S](https://www.zigbee2mqtt.io/devices/WL4200S.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [Sinopé WL4210](https://www.zigbee2mqtt.io/devices/WL4210.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [Slacky-DIY Smoke Sensor TLSR8258](https://www.zigbee2mqtt.io/devices/Smoke_Sensor_TLSR8258.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Slacky-DIY ZG-222ZA-z-SlD](https://www.zigbee2mqtt.io/devices/ZG-222ZA-z-SlD.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [SMaBiT (Bitron Video) AV2010/24](https://www.zigbee2mqtt.io/devices/AV2010_24.html) | Smoke `smoke` | `battery_low`, `tamper` | Reviewed model. Sounder profile `ias_mqtt` with start only. |
| [SMaBiT (Bitron Video) AV2010/24A](https://www.zigbee2mqtt.io/devices/AV2010_24A.html) | Smoke `smoke` | `battery_low`, `tamper` | Reviewed model. Sounder profile `ias_mqtt` with start only. |
| [SMaBiT (Bitron Video) AV2010/37](https://www.zigbee2mqtt.io/devices/AV2010_37.html) | Leak `water_leak` | `battery_low` | Reviewed model. |
| [SmartThings 3315-G](https://www.zigbee2mqtt.io/devices/3315-G.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [SmartThings 3315-S](https://www.zigbee2mqtt.io/devices/3315-S.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [SmartThings F-ADT-WTR-1](https://www.zigbee2mqtt.io/devices/F-ADT-WTR-1.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [SmartThings IM6001-WLP01](https://www.zigbee2mqtt.io/devices/IM6001-WLP01.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [SmartThings STS-WTR-250](https://www.zigbee2mqtt.io/devices/STS-WTR-250.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [SmartThings WTR-UK-V2](https://www.zigbee2mqtt.io/devices/WTR-UK-V2.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper`, `temperature` | Reviewed model. |
| [SONOFF SNZB-05P](https://www.zigbee2mqtt.io/devices/SNZB-05P.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Sunricher SR-ZG9050B-WS](https://www.zigbee2mqtt.io/devices/SR-ZG9050B-WS.html) | Leak `water_leak_alarm_1`, `water_leak_alarm_2` | `battery`, `battery_low`, `tamper`, `temperature`, `warning` | Select the detector once. Either input opens its incident. Both inputs must report clear. |
| [Sunricher SR-ZG9050C-WS](https://www.zigbee2mqtt.io/devices/SR-ZG9050C-WS.html) | Leak `water_leak_alarm_1`, `water_leak_alarm_2` | `battery`, `battery_low`, `tamper` | Select the detector once. Either input opens its incident. Both inputs must report clear. |
| [Sunricher SR-ZG9060B-CS](https://www.zigbee2mqtt.io/devices/SR-ZG9060B-CS.html) | CO `carbon_monoxide_alarm_1`, `carbon_monoxide_alarm_2` | `battery`, `battery_low`, `tamper`, `warning` | Select the detector once. Either input opens its incident. Both inputs must report clear. |
| [Sunricher SR-ZG9070A-SS](https://www.zigbee2mqtt.io/devices/SR-ZG9070A-SS.html) | Smoke `smoke_alarm_1`, `smoke_alarm_2` | `battery`, `battery_low`, `tamper` | Reviewed model. Select both smoke inputs. A missing input leaves an all-clear indeterminate. |
| [Sygonix W08-Z10T](https://www.zigbee2mqtt.io/devices/W08-Z10T.html) | Leak `water` | `battery` | Reviewed model. Direct wet electrodes. The buzzer can be set to alert on water absence. |
| [TCL P2-WT](https://www.zigbee2mqtt.io/devices/P2-WT.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tesla Smart TSL-SEN-SMOKE](https://www.zigbee2mqtt.io/devices/TS0205.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [Third Reality 3RWS0218Z](https://www.zigbee2mqtt.io/devices/3RWS0218Z.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Third Reality 3RWS18BZ](https://www.zigbee2mqtt.io/devices/3RWS18BZ.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |
| [Trust ZSDR-850](https://www.zigbee2mqtt.io/devices/ZSDR-850.html) | Smoke `smoke` | `battery`, `battery_low` | Reviewed model. |
| [Trust ZWLD-100](https://www.zigbee2mqtt.io/devices/ZWLD-100.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tuya 228WZH](https://www.zigbee2mqtt.io/devices/228WZH.html) | Smoke `smoke` | `temperature` | Reviewed model. |
| [Tuya 872WZ](https://www.zigbee2mqtt.io/devices/872WZ.html) | High water `liquid_state` | `liquid_level_percent`, `liquid_depth` | Reviewed model. Only the categorical high level opens an incident. |
| [Tuya 899WZ](https://www.zigbee2mqtt.io/devices/899WZ.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tuya DCR-CO](https://www.zigbee2mqtt.io/devices/DCR-CO.html) | CO `carbon_monoxide` | `co` | Native HA class, conditional. Zigbee2MQTT publishes ON/OFF. Enroll the native CO binary alarm only when HA discovery supplies it. |
| [Tuya DCR-RQJ](https://www.zigbee2mqtt.io/devices/DCR-RQJ.html) | CO `carbon_monoxide` | `co` | Native HA class, conditional. Only the native CO binary alarm is a CO input. Gas and numerical readings are distinct. |
| [Tuya JKD-816COM-Z](https://www.zigbee2mqtt.io/devices/JKD-816COM-Z.html) | CO `carbon_monoxide` | `co` | Reviewed model. |
| [Tuya ME201WZ](https://www.zigbee2mqtt.io/devices/ME201WZ.html) | High water `liquid_state` | `liquid_level_percent`, `liquid_depth` | Reviewed model. Only the categorical high level opens an incident. |
| [Tuya ME202WZ](https://www.zigbee2mqtt.io/devices/ME202WZ.html) | High water `liquid_state` | `liquid_level_percent`, `liquid_depth` | Reviewed model. Only the categorical high level opens an incident. |
| [Tuya PA-44Z](https://www.zigbee2mqtt.io/devices/PA-44Z.html) | Smoke `smoke` | `battery`, `test` | Reviewed model. |
| [Tuya SA12IZL](https://www.zigbee2mqtt.io/devices/SA12IZL.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [Tuya SNTZ009](https://www.zigbee2mqtt.io/devices/SNTZ009.html) | Leak `water_leak` | — | Reviewed model. |
| [Tuya TLC2206](https://www.zigbee2mqtt.io/devices/TLC2206.html) | High water `liquid_state` | `liquid_level_percent`, `liquid_depth` | Reviewed model. Only the categorical high level opens an incident. |
| [Tuya TS0205](https://www.zigbee2mqtt.io/devices/TS0205.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [Tuya TS0205_smoke_2](https://www.zigbee2mqtt.io/devices/TS0205_smoke_2.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [Tuya TS0207_water_leak_detector](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tuya TS0207_water_leak_detector_1](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector_1.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tuya TS0207_water_leak_detector_3](https://www.zigbee2mqtt.io/devices/TS0207_water_leak_detector_3.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Tuya TS0601_smoke_1](https://www.zigbee2mqtt.io/devices/TS0601_smoke_1.html) | Smoke `smoke` | `battery_low`, `tamper` | Reviewed model. |
| [Tuya TS0601_smoke_3](https://www.zigbee2mqtt.io/devices/TS0601_smoke_3.html) | Smoke `smoke` | — | Reviewed model. |
| [Tuya TS0601_smoke_4](https://www.zigbee2mqtt.io/devices/TS0601_smoke_4.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [Tuya TS0601_smoke_5](https://www.zigbee2mqtt.io/devices/TS0601_smoke_5.html) | Smoke `smoke` | `battery`, `tamper` | Reviewed model. |
| [Tuya TS0601_smoke_6](https://www.zigbee2mqtt.io/devices/TS0601_smoke_6.html) | Smoke `smoke` | `tamper` | Reviewed model. |
| [Tuya TS0601_smoke_co](https://www.zigbee2mqtt.io/devices/TS0601_smoke_co.html) | Smoke `smoke` + CO `carbon_monoxide` | `battery` | Reviewed model. |
| [Tuya TS0601_water_sensor](https://www.zigbee2mqtt.io/devices/TS0601_water_sensor.html) | Leak `water_leak` | — | Reviewed model. |
| [Tuya WLS-100z](https://www.zigbee2mqtt.io/devices/WLS-100z.html) | Leak `water_leak` | `battery` | Reviewed model. |
| [Tuya ZSS-QY-SSD-A-EN](https://www.zigbee2mqtt.io/devices/ZSS-QY-SSD-A-EN.html) | Smoke `smoke` | `battery` | Reviewed model. |
| [Wally U02I007C.01](https://www.zigbee2mqtt.io/devices/U02I007C.01.html) | Leak `water_leak` | `battery`, `temperature` | Reviewed model. |
| [Waxman 8840100H](https://www.zigbee2mqtt.io/devices/8840100H.html) | Leak `water_leak` | `battery`, `battery_low`, `temperature` | Reviewed model. |
| [Woox R7049](https://www.zigbee2mqtt.io/devices/R7049.html) | Smoke `smoke` | `battery_low` | Reviewed model. |
| [Xiaomi JTYJ-GD-01LM/BW](https://www.zigbee2mqtt.io/devices/JTYJ-GD-01LM_BW.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper`, `test` | Reviewed model. |
| [Xiaomi YTC4020RT](https://www.zigbee2mqtt.io/devices/JTYJ-GD-01LM_BW.html) | Smoke `smoke` | `battery`, `battery_low`, `tamper`, `test` | Reviewed model. |
| [Yandex YNDX-00521](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html) | Leak `water_leak` | `battery`, `battery_low`, `tamper` | Reviewed model. |
| [Yandex YNDX_00527](https://www.zigbee2mqtt.io/devices/YNDX_00527.html) | Leak `water_leak` | `battery`, `battery_low` | Reviewed model. |

¹ Listed properties are available in the provider documentation. Their presence does not imply that AlarmMesh displays every field or can perform a test. Per-function results from a physical unit belong in its voluntary local report.

## Candidates and exclusions

These devices are useful when assessing a report about a missing detector. The property is a lead for development. It is not a new permitted action.

For water-level meters and wired floats with a documented, usable reading, the [custom input wizard](../device-research.md#use-a-detector-that-isnt-listed) supports installation-specific marks or contact polarity. A separate fault indicator, configurable medium, or pulse mode still requires checking the device's reporting contract before enrollment.

| Maker and model | Role | Field to investigate | Reason or prerequisite |
| --- | --- | --- | --- |
| [Bacchus Bacchus Water level meter](https://www.zigbee2mqtt.io/devices/Bacchus_Water_level_meter.html) | Level | `water_level` | Choose High water in the custom input wizard. Select `water_level` (cm) or `filling` (%). AlarmMesh requires the matching `out_of_service` sensor and waits for a new level reading after a fault clears. |
| [BYUN M415-6C](https://www.zigbee2mqtt.io/devices/M415-6C.html) | contact proxy | See model guide | External contact, listener or dedicated sounder. No evidence of local smoke at this device. |
| [CTM Lyng AX_Valve_Controller](https://www.zigbee2mqtt.io/devices/AX_Valve_Controller.html) | Leak controller | `water_leak`, `active_water_leak` | Valve controller. Establish whether the report is local, forwarded or latched. |
| [CTM Lyng mSwitch_Mic](https://www.zigbee2mqtt.io/devices/mSwitch_Mic.html) | acoustic | See model guide | External contact, listener or dedicated sounder. No evidence of local smoke at this device. |
| [Develco SIRZB-110](https://www.zigbee2mqtt.io/devices/SIRZB-110.html) | siren | See model guide | External contact, listener or dedicated sounder. No evidence of local smoke at this device. |
| [Develco SIRZB-111](https://www.zigbee2mqtt.io/devices/SIRZB-111.html) | siren | See model guide | External contact, listener or dedicated sounder. No evidence of local smoke at this device. |
| [easyiot ZB-WS01](https://www.zigbee2mqtt.io/devices/ZB-WS01.html) | Leak | `alarm_1` | Generic IAS bit. Link it only after confirming that it is the wet contact, including the dry transition. |
| [Ecolink FFZB1-SM-ECO](https://www.zigbee2mqtt.io/devices/FFZB1-SM-ECO.html) | Listener | `alarm` | Responds to another alarm's sound. A detector at this location cannot be inferred. |
| [Ensystec Ensystec-Leak-Protect-Zigbee](https://www.zigbee2mqtt.io/devices/Ensystec-Leak-Protect-Zigbee.html) | Leak controller | `water_leak` | Multiple zones and wire-break reports. A single flag cannot identify the wet zone. |
| [IKEA E1842](https://www.zigbee2mqtt.io/devices/E1842.html) | Leak controller | `water_leak` | Dishwasher shutoff unit. Local input and reset require separate review. |
| [Lincukoo SZW08](https://www.zigbee2mqtt.io/devices/SZW08.html) | Leak / shortage | `alarm_status` | Mode changes alarm polarity. A mode-independent wet contact is needed. |
| [Mowe MW815R](https://www.zigbee2mqtt.io/devices/MW815R.html) | Rain | `water_leak` | A wet outdoor rain sensor does not identify a leak. |
| [MultIR MIR-SM100-E](https://www.zigbee2mqtt.io/devices/MIR-SM100-E.html) | Smoke | `alarm_1`, `alarm_2` | Generic IAS bits. Which bit represents local smoke is unresolved. |
| [Namron 4512785](https://www.zigbee2mqtt.io/devices/4512785.html) | Leak relay | `water_sensor` | A relay with an external input. Confirm input type, polarity and reset independently. |
| [PushOk Hardware POK003](https://www.zigbee2mqtt.io/devices/POK003.html) | Level | `contact` | In fixed contact mode, map the float with the custom input wizard. Confirm which contact state means high water. Pulse mode supplies no maintained level. |
| [PushOk Hardware POK010](https://www.zigbee2mqtt.io/devices/POK010.html) | Level | `contact` | In fixed contact mode, map both positions of the wired float in the custom input wizard. Pulse mode supplies no maintained level. |
| [Sinopé LM4110ZB](https://www.zigbee2mqtt.io/devices/LM4110ZB.html) | Tank level | `tank_level` | Remaining tank volume in percent. Fluid and high-alarm semantics are unspecified. |
| [Slacky-DIY Watermeter_TLSR8258](https://www.zigbee2mqtt.io/devices/Watermeter_TLSR8258.html) | Leak / meter | `water_leak` | Meter firmware. Confirm what raises and clears its leak estimate. |
| [Sprut.device Neptun.Smart](https://www.zigbee2mqtt.io/devices/Neptun.Smart.html) | Leak controller | `water_leak` | Zone aggregation and loss of a wired contact need a separate contract. |
| [Tuya _TZ3000_mqiev3jk](https://www.zigbee2mqtt.io/devices/_TZ3000_mqiev3jk.html) | Rain | `water_leak` | Outdoor precipitation is outside the leak group. |

The earlier smoke catalog also carries **Heiman S1-TL**. The current website index has no exact row under this identifier. Existing mappings remain available. Match the installed converter and provider before substituting S1-E. [Previous model assessment](../device-catalog.md)
