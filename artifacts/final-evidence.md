# Episode 4 · Upper Deck

[Compare 26 views](upper-pass/upper-deck.html) in a browser. The single file includes the original game captures. Before is the working tree at the beginning of this pass. Each pair uses the same player position and aim. Actor movement, weapon bob, flicker, water and exposure can vary between runs.

## What changed

- The hatch, stair lights, arched beams and occupied-looking records gallery give the ascent a clearer destination. The same hatch hardware appears in Episode 1.
- A reading corner, textiles and greenery soften the court. The observation landing carries the Commons sunrise. Dispatch slips, kitchen tickets, frost and test leads distinguish the working rooms.
- Blue light and broken reflections make the depth of the flood channel easier to judge. The motor status now clears its pointer. The second pass softened the gate markers and simplified the pipe bands.
- A compass rose, drawers and clock finish the Operations floor. [Three original prints](upper-pass/line.jpg) mark progress along the rail gallery. Light falls off between trusses outside the glass. A suitcase waits at the lift.

## Verification

The scoped Vite build and TypeScript check passed. [All 77 focused tests](upper-pass/tests.log) passed, including collision, reachability, power and interaction checks. The episode card was recaptured from the manifest camera and checked at 960 × 400.

The private Chromium runs used scratch saves and disabled pointer lock. High captures at 1280 × 720 used the security, bunks, services, window, laundry, ring, annex, operations and rail jumps, with overlays hidden. In the rail gallery a W input advanced the player about 1.3 m. On Low, using E twice at the extractor switched the flag on and off and the [kitchen lamps followed](upper-pass/services.jpg). No page or console errors were recorded in the captures. These are targeted checks. A continuous playthrough, HUD review and a sustained frame-time benchmark remain outside this sample.

## Measurements

[Capture data](upper-pass/evidence.json) includes the view coordinates, pixel statistics from the QA inspector applied to the JPEGs, and WebGL submissions across all passes. The generic desktop comparison limits are 300 calls and 750,000 triangles. Several views exceed them before and after. The 12-frame samples include shadow redraws and postprocessing. They cannot establish sustained FPS or isolate the cost of individual props.

| High view | Luma spread, p95−p5 | Color entropy, bits | Edge density | Draw calls | Triangles, millions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Flood channel | 88.8 → 125.5 | 3.82 → 5.43 | .273 → .344 | 2187 → 2231 | 8.98 → 8.88 |
| Catwalk | 69.9 → 76.3 | 3.51 → 4.03 | .223 → .250 | 2197 → 2243 | 9.09 → 8.99 |
| Muster | 125.1 → 128.1 | 4.59 → 4.68 | .253 → .255 | 637 → 819 | 2.48 → 3.43 |
| Security hall | 85.9 → 139.7 | 4.34 → 4.16 | .148 → .129 | 568 → 716 | 2.26 → 3.13 |
| Operations | 107.3 → 107.5 | 5.26 → 5.29 | .469 → .478 | 165 → 165 | .324 → .329 |

The follow-up profile counted 615 calls in the 1024² and 2048² shadow passes in Muster and 521 in Security hall. Their 1280 × 720 passes took 186 and 177 calls respectively. All real room lights remain eligible for shadows under the project's lighting rules. The paired samples show a higher total rendering cost in both rooms.

## Visual assessment

Subjective scores use a 0–3 scale for the reviewed views. The biggest gains are in the flood channel and the journey to the lift. The workshop approach remains very dark, particularly from behind the stores.

| Area | Before → after | Basis |
| --- | --- | --- |
| Art direction | 2 → 3 | Ocean depth motif, station metals and printed wayfinding |
| World detail | 2 → 3 | Staff spaces, machine fittings and distant rail infrastructure |
| Materials | 2 → 3 | Separate tile, poured concrete, glazed partition and fabric finishes |
| Lighting | 2 → 2 | Better tank separation, uneven visibility in the service branch |
| Interactables | 2 → 3 | Motor pointer clearance and visible extractor state |
| Motion and effects | 2 → 2 | Moving water highlights, limited moving-camera review |
| Rendering cost | 1 → 1 | Shadow-heavy views still exceed the generic limits |

Player, enemy and HUD design were unchanged and are unscored.

## Follow-up · All 28 spaces

The [room-by-room comparison](upper-rooms/room-by-room.html) starts from the first pass above. It includes the boarding bay, U01–U26 and the view into U10C through the stair window. I checked 52 paired player-height views and 14 extra views in the standalone viewer. The stills show the live game in a private Episode 4 build with a scratch slot, the HUD hidden and native pointer lock disabled. Each pair uses the same aim and player coordinates. Light flicker, the scripted rail return, enemies and weapon sway can affect comparisons.

Used Episode 3’s archived stairwell, airlock, conservatory and relay captures to review the shape of the rooms, surface wear, lighting and how much detail remains when turning away from each major set piece. Retained the shared boarding bay, access hatch, access stairs, Commons interior and lift landing. The other spaces gained local details or updated industrial finishes. No new external assets, physics bodies or story changes.

The [focused run](upper-rooms/tests.log) passed 77 tests. The scoped production build and whole-project typecheck passed. On Low, E cut the extractor, darkened the [kitchen pendants](upper-rooms/lights.jpg) and restored them on a second use. The Operations menu card was refreshed from the episode camera. No console or page errors were logged for the paired views. Gameplay checks used room jumps rather than a full playthrough.

### High at 1280 × 720

The [per-view data](upper-rooms/measurements.json) includes the camera setup, WebGL counts across all passes and inspector pixel metrics. The advisory budget was exceeded in 28 of 52 views in each run. These are individual frame samples. They include shadow-map work and cannot establish sustained frame rate.

| View | Luma spread | Entropy, bits | Edge density | Calls | Triangles, millions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Crew hall | 71.4 → 89.3 | 4.28 → 4.53 | .153 → .196 | 1840 → 1977 | 4.35 → 5.11 |
| Bulkhead | 52.6 → 93.6 | 2.64 → 3.25 | .130 → .196 | 1195 → 1221 | 3.35 → 3.53 |
| Service fork | 61.1 → 55.4 | 3.73 → 3.65 | .115 → .130 | 358 → 365 | .58 → .62 |
| Workshop | 60.7 → 78.6 | 2.98 → 3.86 | .131 → .191 | 1129 → 1288 | 4.02 → 4.94 |

### Visual assessment of the follow-up

| Area | Before → after | Evidence |
| --- | --- | --- |
| Art direction | 2 → 3 | Distinct dormitory prints, amber transoms, wave tiles and lifebelt emblem |
| World | 2 → 3 | Mail rack, watch logs, exposed feeders and workshop hoist add detail off the main sightline |
| Materials | 2 → 3 | Enamel wear, replacement inspection covers, finer frost, less glossy cabin tiles |
| Lighting | 2 → 2 | More readable workshop, though the service fork and north bypass remain dark |
| Interaction visibility | 2 → 2 | Floor markings, switches and the empty safe stay unobstructed |
| Performance evidence | 2 → 3 | Matched samples with draw counts and pixel metrics. The crew hall and workshop remain expensive |

The player, enemies, HUD and motion systems were outside the visual changes. No overall release score was assigned.

## Episode 4 · From Car B to Lift 01

[Playthrough review](upper-run/playthrough.html) · [Focused tests](upper-run/tests.log) · [TypeScript](upper-run/typecheck.log)

- Standard completion save of 12:19 with stops for inspection and checkpoint retries in Muster and Plant. Guided headless inputs with normal damage and collision, tutorials off and simulated pointer lock. No jumps or flag changes on the main run. Fast-forwarded the credits and watched the transmissions.
- Verified both safe targets and the rifle rack, an interrupted hold, the production locker prompt after taking the key, voluntary aim through the glass and normal FOV on exit, the marked route to the pump and Katie’s position on both legs of the walk. The replay used chapter jumps to reach the test areas. Both power budgets reached the ending.
- TypeScript and 82 focused tests passed. The review page loaded 46 frames and its keyboard controls worked. No gameplay page errors or failed HTTP responses were logged.
