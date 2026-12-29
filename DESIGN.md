# AlarmMesh panel design

## Overview

A household member opening AlarmMesh on a phone should immediately know what happened, where and what was reported. An administrator at a desk needs to see which group, phone or action will be affected by an edit. Both use the same terms, icons and visual hierarchy.

Place active incidents first, then unavailable or uncertain inputs, then routine controls. Keep the alarm type, room and source together. A calm screen reports what Home Assistant knows. Never infer that a home is safe, that a message was read or that hardware worked.

## Colors

Use the semantic variables from the panel stylesheet. The Classic palette below is the original fallback. The shared ThemePreference in themes.js supplies scoped values to the panel, native dialogs, light DOM dashboard cards and standalone incident view. Keep Home Assistant's own style and mode intact.

| Theme | Light action | Dark action | Quiet home |
| --- | --- | --- | --- |
| Aurora / Poollicht (default) | #5140b8 | #beb0ff | Violet sky and mint windows |
| Dune & Pine / Duin & den | #196347 | #afde98 | Sage and terracotta |
| Graphite & Gold / Grafiet & goud | #795000 | #ffd16a | Charcoal grid and gold outlines |
| Classic / Klassiek | #006e6b | #72e3d1 | Original teal |

Keep the picker accessible as a single radio group. Check all four palettes with live updates, blocked storage and account changes. Restrict decorative backgrounds to quiet states.

| Meaning | Light | Dark |
| --- | --- | --- |
| Background | #f3f6f9 | #0d1521 |
| Surface | #ffffff | #162334 |
| Text | #142d40 | #f3f7ff |
| Secondary text | #52677a | #b4c6db |
| Action or selected item | #006e6b | #72e3d1 |
| Keyboard focus | #0465bd | #8dc8ff |
| Alarm | #b31d32 | #ff9b9f |
| Attention | #885100 | #ffd08c |
| Reported normal | #086b59 | #74dfc3 |

Use a word and an icon alongside status colour. Use a tinted surface and a complete border for a selected control. Reserve alarm emphasis for incidents and consequential decisions. Check text contrast on the rendered background in each theme.

## Typography

Follow the Home Assistant sans-serif family and browser text scale. Use `--body` (0.9375rem), `--label` (0.875rem) and `--meta` (0.8125rem) for the corresponding roles. Keep room names and action labels prominent. Use tabular numerals for comparable readings and time. Let long names wrap without losing the destination, state or unit. Hide raw entity identifiers in details when possible.

## Layout

Use the available panel width. A Home Assistant sidebar can make a wide display narrow. Keep one scroll area for the main content, a reserved navigation row on phones and safe insets at the edges. Respect the separate viewport of a native dialog.

- Start with a 4 px grid, 12 px row gaps, 16 px between groups and 12–20 px insets.
- At phone widths, group shortcuts in one row. Allow a second line for translated labels. Avoid duplicating the room and detector in the route.
- Split shared climate settings from personal preferences at 780 px. Keep their reading order on narrower screens. Place shortcuts beside the status at desktop widths.
- Keep the page title and primary action together. Use a readable line length for explanations and let lists use the available width.
- Preserve the starting position, focused element and expanded sections through data refreshes. If an alarm interrupts a task, keep the incident accessible.

## Elevation & Depth

Use a surface for each task. Separate repeated rows with spacing or thin dividers. Reserve larger shadows for floating content and dialogs. Keep selected rows distinguishable in either theme. Respect reduced motion. Show urgent information immediately.

## Shapes

Use `--radius` (16 px) for panels and `--small-radius` (11 px) for controls. Give frequent touch actions at least 44 px of space. Use a consistent icon size within a row. A chevron to the right opens a destination. A downward chevron expands content in place.

## Components

- **Home** shows all active alarms independently, followed by the whole-home check and routine shortcuts. An alarm takes precedence over a silent exercise.
- **Detectors and groups** show the source once and make each route step actionable. Group membership and output settings are separate destinations. Preserve the final review before saving.
- **Phones** keep the recipient, priority and sound together. Separate a preview, a requested test, an accepted command and confirmation from a person or device.
- **Climate** keeps shared visibility separate from favourites, display order and optional account sync. Hiding a reading must leave its entity and rules alone. Show the scope and count before a batch change.
- **Maintenance and logbook** lead with the actionable item and time. Keep technical evidence available on demand. A configuration review cannot establish device health.

## Do's and Don'ts

Check the quiet state, missing data, interrupted edits and simultaneous alarms in Dutch and English. Test both themes at 320, 390, 768 and 1440 px, then try a sidebar, enlarged text, zoom and wide displays. Check keyboard focus, touch, reconnect and the first paint before navigation. Use `dev/frontend/check-redesign.cjs`, `check-household-layout.cjs` and `check-route-review.cjs` with the local simulator.

Keep linking and climate actions opt-in. Never issue device commands for a preview or a layout change. Keep screenshots synthetic and local. Automated layout checks do not establish physical delivery or assistive technology compatibility.
