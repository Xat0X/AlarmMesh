# AlarmMesh 0.1.3-beta.25 local simulator review

11 December 2026 · [Setup and controls](panel.md#waterkraan-sluiten--close-water-valve) · [Browser checks](development.md)

The local ZIP contains 57 files. Its SHA-256 is
`76e5097151541092055af58dc3b381ff03d42222b049b3e488a6d423c69ea773`.
The simulator runs used a 1 GiB memory and swap limit per HA container.
All detectors, controllers, valves, sirens and phones were simulated.

## Upgrade and restart

Run `dev/release/check-update.ps1 -PreviousRevision 0.1.3-beta.24 -CommittedCandidate -HaVersion 2026.11.1`
and repeat with `2026.10.4`. Both versions passed the seeded upgrade from
`5adcf52`, restart, fresh installation and restoration of stopped test files.
This covers file replacement. HACS, the HA backup feature and hosted CI
were outside this local run.

The separate HA 2026.11.1 browser upgrade compared two existing smoke
groups, a leak group, two shared smoke phone selections, sound settings,
volume and three detector messages before and after the update. They
matched. A fresh setup with heat and leak detection had no groups,
linked sounds or automatic phone notifications after restart.

## Behavior observed

- The HA configuration form accepted **Wasruimte (hitte)**. Both new
  actions started unchecked. The editor and silent practice showed the
  chosen routes. No request reached a simulated phone, siren or valve
  during practice.
- Two inputs on one detector, repeated reports, overlapping routes and
  independent simultaneous leaks produced one close request per shared
  valve. The log distinguished dispatch, a reported closed position,
  failure and an unconfirmed outcome. A dry report never opened the valve.
  Unavailable, replaced, generic and gas valves were rejected. A valve
  failure did not prevent the phone alert.
- One heat source exercised all 13 reviewed smoke siren profiles. The
  reverse path used an HESZB-120 with separate supported MQTT or ZHA
  controls. Both start orders and both recovery orders were tested with
  and without a reload. Losing the remaining reading did not release a
  shared siren. A reloaded instance did not claim stop authority.
- A full HA process restart used a disposable fixture that continued
  reporting heat, water and a closed valve. Both incident IDs survived.
  There was no repeat close, siren or phone request. Links from the two
  simulated alerts opened their own incidents.
- The HA browser check covered 60 views across 390, 720 and 1366 pixels,
  Dutch and English, light and dark. Home retained its floor overview.
  The separate Chromium fixture included the phone and dashboard links.

## Hardware checks still needed

Check the installed valve's classification, identity and actual position
feedback, including loss of communication. Confirm tone, duration, reported
state and supported stopping on each physical siren. Some profiles only
allow a start. A shared siren may time out on its own. Only an echo carrying
the matching HA command context can be attributed reliably. Independent
reports must remain visible. Check notification delivery, sound, volume
and opening the incident on actual iOS and Android devices.
