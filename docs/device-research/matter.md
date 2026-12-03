# Matter device lookup

The Connectivity Standards Alliance register identifies products by vendor ID and product ID. Multiple IDs can represent regional variants, reference designs or modules. Local endpoint attributes determine the AlarmMesh route. A product record alone cannot establish retail availability, transport, firmware behavior or whether it reports both smoke and CO.

The 3 December 2026 snapshot returned 5,661 records with no remaining page. The table includes Water Leak Detector (0x0043), Smoke/CO Alarm (0x0076) and relevant product-name matches. The product links open the individual public registry records. [Matter model register](https://on.dcl.csa-iot.org/dcl/model/models) · [Specification](https://csa-iot.org/wp-content/uploads/2024/05/matter-1-3-device-library-specification.pdf) · [Home Assistant mapping](https://github.com/home-assistant/core/blob/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components/matter/binary_sensor.py)

Choose the local SmokeState or COState. Interconnect, self-test and muted state are separate attributes. A leak endpoint uses Boolean State. Room temperature, a freeze warning and rain are distinct signals. Native heat and tank-level support cannot be inferred from Matter certification.

| Registered vendor | Product | VID:PID (hex) | Function | What to enroll |
| --- | --- | --- | --- | --- |
| ABUS | [ABUS PREFIRA SMART (SX3050M)](https://on.dcl.csa-iot.org/dcl/model/models/5596/36421) | `15DC:8E45` | Smoke/CO type only | Determine which local attributes the endpoint implements. The type can cover a single function. |
| Aqara | [Smoke Alarm P100](https://on.dcl.csa-iot.org/dcl/model/models/4447/8243) | `115F:2033` | Smoke | Select local SmokeState on the same endpoint. |
| Aqara | [Aqara 2042](https://on.dcl.csa-iot.org/dcl/model/models/4447/8258) | `115F:2042` | Smoke/CO type only | Determine which local attributes the endpoint implements. The type can cover a single function. |
| Aroha | [Aroha Home smoke detector](https://on.dcl.csa-iot.org/dcl/model/models/5731/22552) | `1663:5818` | Smoke | Select local SmokeState on the same endpoint. |
| arre home LLC | [arre Leak Sensor](https://on.dcl.csa-iot.org/dcl/model/models/5150/7) | `141E:0007` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Crow Electronic Engineering Ltd. | [CR-DSMK-M-V3](https://on.dcl.csa-iot.org/dcl/model/models/4407/4105) | `1137:1009` | Smoke | Select local SmokeState on the same endpoint. |
| Crow Electronic Engineering Ltd. | [CR-DSMK-SM-V3](https://on.dcl.csa-iot.org/dcl/model/models/4407/4134) | `1137:1026` | Smoke | Select local SmokeState on the same endpoint. |
| HEIMAN | [Heiman smart CO sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4098) | `120B:1002` | CO | Select local COState on the same endpoint. |
| HEIMAN | [Heiman smart smoke sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4099) | `120B:1003` | Identity needs checking | Product name matches the research but the registered primary type differs. Inspect the endpoint. |
| HEIMAN | [Heiman smart smoke sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4102) | `120B:1006` | Smoke | Select local SmokeState on the same endpoint. |
| HEIMAN | [Heiman smart CO sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4103) | `120B:1007` | CO | Select local COState on the same endpoint. |
| HEIMAN | [Heiman smart water leak sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4104) | `120B:1008` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| HEIMAN | [Heiman smart smoke sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4129) | `120B:1021` | Smoke | Select local SmokeState on the same endpoint. |
| HEIMAN | [Heiman smart water leakage sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4130) | `120B:1022` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| HEIMAN | [Heiman smart smoke sensor](https://on.dcl.csa-iot.org/dcl/model/models/4619/4132) | `120B:1024` | Smoke | Select local SmokeState on the same endpoint. |
| HooRii Technology | [HooRii Smoke CO Alarm](https://on.dcl.csa-iot.org/dcl/model/models/4945/65516) | `1351:FFEC` | Smoke and CO candidates | Enroll local SmokeState and COState separately when both exist. |
| IKEA of Sweden | [KLIPPBOK water leak sensor](https://on.dcl.csa-iot.org/dcl/model/models/4476/32774) | `117C:8006` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| MULTI IR TECHNOLOGY CO., LTD | [Smoke Detector Sensor](https://on.dcl.csa-iot.org/dcl/model/models/5239/61443) | `1477:F003` | Smoke | Select local SmokeState on the same endpoint. |
| Owl Home Inc. | [Owl Wired](https://on.dcl.csa-iot.org/dcl/model/models/5633/16) | `1601:0010` | Smoke and CO candidates | Enroll local SmokeState and COState separately when both exist. |
| Quectel | [Water Leak](https://on.dcl.csa-iot.org/dcl/model/models/5136/12299) | `1410:300B` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Quectel | [Water Leak](https://on.dcl.csa-iot.org/dcl/model/models/5136/12811) | `1410:320B` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Quectel | [Water Leak](https://on.dcl.csa-iot.org/dcl/model/models/5136/65291) | `1410:FF0B` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Quectel | [Smoke CO Alarm](https://on.dcl.csa-iot.org/dcl/model/models/5136/65303) | `1410:FF17` | Smoke and CO candidates | Enroll local SmokeState and COState separately when both exist. |
| SEI | [SEI Water Leak Sensor](https://on.dcl.csa-iot.org/dcl/model/models/4738/2) | `1282:0002` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| SEI | [SEI Smoke sensor](https://on.dcl.csa-iot.org/dcl/model/models/4738/5) | `1282:0005` | Smoke | Select local SmokeState on the same endpoint. |
| SEI | [SEI Gas sensor](https://on.dcl.csa-iot.org/dcl/model/models/4738/7) | `1282:0007` | Unresolved | Product label says gas but registry type is Smoke/CO. Identify a local sensor attribute before enrollment. |
| Sensereo | [MS1](https://on.dcl.csa-iot.org/dcl/model/models/5526/1) | `1596:0001` | Smoke | Select local SmokeState on the same endpoint. |
| Sensereo | [MSC-1](https://on.dcl.csa-iot.org/dcl/model/models/5526/2) | `1596:0002` | Smoke and CO candidates | Enroll local SmokeState and COState separately when both exist. |
| Shelly | [Shelly Flood Gen4](https://on.dcl.csa-iot.org/dcl/model/models/5264/6178) | `1490:1822` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Shelly | [Shelly Flood S Gen4](https://on.dcl.csa-iot.org/dcl/model/models/5264/6182) | `1490:1826` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| Siterwell | [Smart Smoke Alarm](https://on.dcl.csa-iot.org/dcl/model/models/4736/32788) | `1280:8014` | Smoke | Select local SmokeState on the same endpoint. |
| Siterwell | [Smart Carbon Monoxide Alarm](https://on.dcl.csa-iot.org/dcl/model/models/4736/32789) | `1280:8015` | CO | Select local COState on the same endpoint. |
| Siterwell | [GS886A-MTAT](https://on.dcl.csa-iot.org/dcl/model/models/4736/32790) | `1280:8016` | Smoke/CO type only | Determine which local attributes the endpoint implements. The type can cover a single function. |
| Sunricher | [MT-WATER-LEAK-DETECTOR](https://on.dcl.csa-iot.org/dcl/model/models/4644/265) | `1224:0109` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |
| ThirdReality | [Smart WaterLeak KM1](https://on.dcl.csa-iot.org/dcl/model/models/5127/4249) | `1407:1099` | Leak | Water Leak Detector → Boolean State → moisture. Confirm wet means a leak. |

## Commercial model aliases

These additional manufacturer records help match a retail name. Some overlap the register above. AlarmMesh does not count them as extra physical products. Where exposed, optional same-endpoint battery, fault, expiry, self-test activity or self-test request have separate checks. No Matter sounder control is offered. [Optional Matter functions](../matter-support.md)

| Maker and retail model | Local source |
| --- | --- |
| [Heiman HS1SA-M](https://www.heimantech.com/product/smart-mini-smoke-sensor-heiman-hs1sa-series) | Smoke |
| [Heiman S1-M](https://www.heimantech.com/product/smart-smoke-fire-alarm-s1-series) | Smoke |
| [Sensereo MS-1](https://csa-iot.org/csa_product/ms1/) | Smoke |
| [Sensereo MSC-1](https://csa-iot.org/csa_product/msc-1/) | Smoke and CO independently |
| [Sensereo MS-1 Interlink](https://sensereo.com/product/ms-1/) | Smoke |

## Bridged detector candidates

The bridge can have the registry record while each paired detector appears on its own endpoint. Verify the child endpoint and its alarm attribute before enrollment.

| Model / source | AlarmMesh route and prerequisite |
| --- | --- |
| [Meross MA151H / MA151](https://shop.meross.com/collections/smart-sensor/products/matter-smart-smoke-alarm-ma151) | With the MSH450MA bridge, look for the child’s local SmokeState. Intrusion, tamper and the hub siren are separate. |
| [Meross MS405HMA](https://shop.meross.com/collections/smart-sensor/products/smart-water-leak-sensor-ms405) | Look for a bridged water-leak endpoint and confirm its moisture contact. The hub itself is not the monitored source. |
| [Meross MS420](https://shop.meross.com/collections/smart-sensor/products/matter-water-leak-sensor-ms420) | Candidate through the MSH450P hub. Select the child leak contact if exposed. Humidity and temperature are additional measurements. |
