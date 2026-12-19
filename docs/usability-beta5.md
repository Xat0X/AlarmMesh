# AlarmMesh 0.2.0-beta.5 usability checks

## Tasks

- Find a bedroom CO₂ reading from quick search with either word order. Open the chart and move to its rule or silent practice.
- Open a chart from a matching climate log entry. Keep the selected point on a live update and refresh on request. Check that safety incidents retain priority.
- Distinguish an unplugged sensor from a normal reading. Filter missing readings and action problems with **Attention**.
- Find water leak detectors through **Add detector**, including a shortcut to those already monitored. Inspect direct climate device control without requiring a script.
- Move through 51 readings, search across pages and clear filters. Verify the mobile controls and keyboard focus.

## Reproducible browser workload

Run `dev/frontend/check-history.cjs` with `ALARMMESH_BENCH=verify` in the
browser simulator. For a comparison with beta 4, use the same test harness
with the older integration and set `ALARMMESH_BENCH=compare`.
The 320 px Dutch fixture uses 240 synthetic sensors in 24 rooms, no rules
and eight updates per view. Each update includes copying the input data,
rendering and reading the layout height. Discard the first sample and
take the median of the next seven. A search for sensor 239 must return
one card without requesting history.

| Measurement | Beta 4 | Beta 5 |
| --- | ---: | ---: |
| Climate cards on the first page | 240 | 24 |
| Elements inside the climate view | 2,565 | 336 |
| Climate update, ms | 48.2 | 7.7 |
| Elements inside Home | 1,151 | 647 |
| Home update, ms | 17.7 | 11.8 |

Timings vary with host load. The automated test checks the card limit,
search result and request count. It does not impose a time limit.
The measurement covers the simulated browser update only.

## Local verification

- 938 backend tests and 235 panel tests passed. Ruff and Hassfest passed.
- The general panel run covered 528 screens and 568 interactions in Dutch
  and English, light and dark, at 320, 390, 768, 1024, 1440 and 2560 px.
  The household suite passed 336 layout and interaction checks.
- Climate and history each passed 16 scenarios. The tests use simulated
  sensors and actions, with 1 GiB per container. No physical response,
  notification delivery or installation through the HACS interface was tested.
