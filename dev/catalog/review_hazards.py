"""Refresh the read-only evidence inventory from pinned Zigbee2MQTT model pages."""

import argparse
import hashlib
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote, unquote
from urllib.request import urlopen

REVISION = "bcbfd26f23a2b194a51d9b03cf407c58c98ef75a"
RAW = f"https://raw.githubusercontent.com/Koenkk/zigbee2mqtt.io/{REVISION}/docs/"
PROPERTIES = {
    "water_leak": "water",
    "carbon_monoxide": "co",
    "gas": "gas",
    "heat": "heat",
    "sos": "manual",
}
# A wet surface, meter reading, configurable polarity or valve is a different contract.
EXCLUDE = {
    "MW815R",
    "_TZ3000_mqiev3jk",
    "Neptun.Smart",
    "Ensystec-Leak-Protect-Zigbee",
    "E13",  # Use the wet electrodes, independently of the buzzer mode.
    "W08-Z10T",
    "Water_Station",
    "Watermeter_TLSR8258",
    "AX_Valve_Controller",
    "E1842",
    "MiCASAGasCounter",
    "ZHEMI101",
    "DCR-RQJ",
}
ROOT = Path(__file__).resolve().parents[2]
MODEL_INPUTS = {
    ("Bacchus", "Water_Station"): ("level", "full"),
    ("Lincukoo", "E04CF-Z10T"): ("co", "co_state"),
    ("Lincukoo", "W04-Z10T"): ("water", "alarm_status"),
    ("Lincukoo", "W10-Z10T"): ("water", "alarm_status"),
    ("Heiman", "HM-5HA-E"): ("heat", "alarm"),
    ("Nous", "E13"): ("water", "water"),
    ("Sygonix", "W08-Z10T"): ("water", "water"),
}
PAIRED_MODELS = {
    ("Sunricher", "SR-ZG9060B-CS"): ("co", "carbon_monoxide"),
    ("ADEO", "83633206"): ("water", "water_leak"),
    ("BlitzWolf", "BW-IS9"): ("water", "water_leak"),
    ("Sunricher", "SR-ZG9050B-WS"): ("water", "water_leak"),
    ("Sunricher", "SR-ZG9050C-WS"): ("water", "water_leak"),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    cache = args.cache / REVISION
    cache.mkdir(parents=True, exist_ok=True)

    def fetch(path):
        local = cache / hashlib.sha256(path.encode()).hexdigest()
        if not local.exists():
            with urlopen(RAW + quote(path, safe="/"), timeout=45) as response:
                data = response.read()
            local.write_bytes(data)
        return local.read_text(encoding="utf-8")

    index = fetch("supported-devices/README.md")
    rows = json.loads(
        re.search(
            r"window\.ZIGBEE2MQTT_SUPPORTED_DEVICES\s*=\s*(\[.*?\]);", index, re.S
        )[1]
    )
    candidates = [
        r
        for r in rows
        if set(r["exposes"]) & PROPERTIES.keys()
        or (r["vendor"], r["model"]) in MODEL_INPUTS
        or (r["vendor"], r["model"]) in PAIRED_MODELS
        or "liquid_state" in r["exposes"]
        or r["model"] == "HESZB-120"
        or r["link"].endswith("/HESZB-120.html")
    ]

    def source_path(row):
        return unquote(row["link"].removeprefix("../").removesuffix(".html")) + ".md"

    paths = sorted({source_path(row) for row in candidates})
    with ThreadPoolExecutor(max_workers=6) as pool:
        pages = dict(zip(paths, pool.map(fetch, paths), strict=True))

    def review(row):
        source = source_path(row)
        page = pages[source]
        confirmed = {}
        if row["model"] not in EXCLUDE:
            for prop, kind in PROPERTIES.items():
                if prop not in row["exposes"] or (
                    kind == "manual" and row["model"] != "PB206"
                ):
                    continue
                sections = re.split(r"(?m)^### ", page)
                for section in sections[1:]:
                    title, _, body = section.partition("\n")
                    if (
                        "(binary)" not in title
                        or f"on the `{prop}` property" not in body
                    ):
                        continue
                    if re.search(
                        r"If value equals `true` [^\n]+ is ON, if `false` OFF", body
                    ):
                        confirmed[kind] = prop
            if (
                row["model"] in {"TLC2206", "ME201WZ", "ME202WZ", "872WZ"}
                and "on the `liquid_state` property" in page
                and "`low`, `normal`, `high`" in page
            ):
                confirmed["level"] = "liquid_state"
            if (
                source.endswith("/HESZB-120.md")
                and "If value equals `true` smoke is ON, if `false` OFF" in page
            ):
                confirmed["heat"] = "smoke"
        special = MODEL_INPUTS.get((row["vendor"], row["model"]))
        pair = PAIRED_MODELS.get((row["vendor"], row["model"]))
        if pair:
            kind, prefix = pair
            properties = [f"{prefix}_alarm_1", f"{prefix}_alarm_2"]
        elif special:
            kind, single = special
            properties = [single]
        else:
            return row, confirmed
        for prop in properties:
            section = next(
                (
                    s
                    for s in re.split(r"(?m)^### ", page)[1:]
                    if f"on the `{prop}` property" in s
                ),
                "",
            )
            if prop in {"co_state", "alarm_status"}:
                meaning = (
                    "CO alarm status." if prop == "co_state" else "device alarm status."
                )
                contract = "(enum)" in section.partition("\n")[0] and (
                    meaning in section
                    and "The possible values are: `normal`, `alarm`." in section
                )
            else:
                label = prop.replace("_", " ") if pair else prop
                contract = "(binary)" in section.partition("\n")[0] and (
                    f"If value equals `true` {label} is ON, if `false` OFF" in section
                )
            if (
                prop not in row["exposes"]
                or not contract
                or "not possible to read (`/get`) or write (`/set`)" not in section
            ):
                raise ValueError(f"Changed input contract: {row['model']} {prop}")
        confirmed[kind] = properties if pair else properties[0]
        return row, confirmed

    profiles = []
    for row, props in map(review, candidates):
        if props:
            profiles.append(
                [
                    row["vendor"],
                    row["model"],
                    row["description"].strip(),
                    row["link"].split("/")[-1][:-5],
                    props,
                ]
            )
    profiles.sort(key=lambda r: (r[0].casefold(), r[1].casefold()))
    target = ROOT / "custom_components/alarmmesh/hazard_profiles.py"
    doc = '"""Zigbee2MQTT alarm profiles generated by review_hazards.py."""\n\n'
    # Native data, deterministic across platforms; lines mirror the upstream rows.
    lines = [
        doc,
        "REVISION = " + json.dumps(REVISION) + "\n",
        "# ruff: noqa: E501\n# fmt: off\nPROFILES = [\n",
    ]
    lines.extend(
        "    " + json.dumps(row, ensure_ascii=True) + ",\n" for row in profiles
    )
    lines.append("]\n# fmt: on\n")
    target.write_text("".join(lines), encoding="utf-8", newline="\n")
    print(
        f"{len(rows)} index rows, {len(candidates)} model pages checked, "
        f"{len(profiles)} included"
    )
    for kind in (*PROPERTIES.values(), "level"):
        print(kind, sum(kind in p[4] for p in profiles))


if __name__ == "__main__":
    main()
