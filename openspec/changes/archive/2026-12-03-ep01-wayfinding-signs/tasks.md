# Tasks

## 1. Lab-wing objectives (design D8)

- [x] 1.1 Add `"target": "room:R07"` to `obj_survive_lab` in `src/data/episodes/ep01/objectives.json`, keeping its id and title. Verify that after the drop, in a `?slot=scratch` run, the compass shows its pip in R03 and the marker sits on `D_R03_R05`.
- [x] 1.2 Add `obj_reach_security` (`"Reach Security"`, required, `room:R07`) to the objectives. In `cover_me` (`action_contact.json`), add a `setObjective` step before `setFlag cover_done`. In `sec_glass` (`action_security.json`), add an early `completeObjective`. Verify with a sequence test that asserts the objective is set before the flag, that the set comes before `cp_cover_done`, and that `sec_glass` completes it.
- [x] 1.3 Add a guidance or wayfinding unit test for the R03 → R05 → R06 → R07 route. From R03 the marker is on `D_R03_R05`, from R05 on `D_R05_R06`, and from R06 on `D_R06_R07`. Verify with `npm test -- <test file>`.

## 2. Marker spec alignment, edge arrows and tether (design D3)

- [x] 2.1 Update the `resolveWorldMarker` and `WorldMarkerHud` doc comments, and the `hud.css` comment, to say route-based markers in place of adjacency-gated ones. Add a `point` field to `WorldMarkerResult` for target markers. Verify with the existing `wayfinding` tests plus a new case that door markers have no `point`.
- [x] 2.2 Add an edge-arrow mode to `WorldMarkerHud`:
  - Flip the projection when the point is behind the camera.
  - Clamp it to an inset rectangle that stays clear of the compass, the objective list, the ammo panel and subtitles.
  - Push a point straight behind to the bottom edge on the side of the smaller turn.
  - Stack arrows within 12° of each other, and show optional ones at 70% opacity.

  Pull the screen-space maths into a pure function, and verify it with unit tests for right, left, behind, behind-left and on-screen.
- [x] 2.3 Add the SVG tether from the glyph to the projected `point`, drawn only while both are on screen. Verify with a unit test of the pure on-screen decision and a browser check in the R06 hold-door fight.
- [x] 2.4 Browser-check in a private `npm run playtest:serve` build with `?slot=scratch`:
  - Turning away swaps the marker for an edge arrow in the same frame, and turning back swaps it back.
  - Completing an objective removes its arrow at once.
  - Arrows hide on the map, in cutscenes and during the spotlight.

  Capture screenshots for the PR.

## 3. Object glow (design D1, D2)

- [x] 3.1 Extend the schemas:
  - Add an optional `id` to the room prop shape in `src/data/types/level.ts`, unique per level, and fail loading on a duplicate.
  - Add an optional `highlight` (`prop:<id>` or `pickup:<id>`) to the objective shape and to `targetWhenHeld` in `src/data/types/objectives.ts`, validated by the same pattern style.

  Verify with schema unit tests for a good ref, a bad prefix and a duplicate prop id.
- [x] 3.2 Give ids to the Episode 1 objective objects and add the `highlight` refs:
  - the hydro workstation in R12b
  - the sample case pickup and the Sample Store locker
  - Hale's desk object in R14c
  - the R06 panel's `power_box`
  - the shotgun pickup
  - the R10 valve
  - the R11 terminal and battery dock (already `params.id`)

  Verify with a new test that every `highlight` resolves to exactly one piece in its target's room, and that every Episode 1 objective targeting an object anchor has one. The standing spots `brief_jay`, `drop_jay` and `r15a_train_inside` are exempt.
- [x] 3.3 At level build, keep the geometry and world-matrix references of the placements named by a `highlight`, captured before merging, and release them with the level. Verify with a unit test that a merged prop's highlight source survives the merge, and that disposing the level frees it (no `runtime-memory` regression with `?memprobe`).
- [x] 3.4 Add `HighlightOverlay` in `src/render/`: one shared additive fresnel-pulse material with a vertex push and `polygonOffset`. Pickups use their live mesh. Drive it each frame from `Guidance` with the active objectives' highlights in Jay's room, and clear it in the frame an objective completes or its target swaps. Verify with unit tests for highlight set changes (enter room, complete, `targetWhenHeld` swap), and with a test that the scene's light count is unchanged.
- [ ] 3.5 Browser-check each highlighted object on Low and High. It glows and pulses, shows no z-fighting, does not show through walls, and stops the moment its objective completes. Capture screenshots.

## 4. Shared sign kit and official cyan (design D4)

- [x] 4.1 Add a single exported `THALASSA_CYAN = '#2fd3ff'` constant in a shared render module. Use it for `glowCyan` in `src/render/materials.ts` and for sign cyan. Verify with `npm run typecheck`, and confirm `glowCyan` still renders the same.
- [x] 4.2 Coordinate with the in-progress `ep02-freight-storage` change. Then move `cleanSignMaterial` and the sign builder from `src/world/kit/freight.ts` to `src/world/kit/signage.ts`:
  - Keep `freight_sign` registered with its current params, with its `cyan` accent mapped to `THALASSA_CYAN`.
  - Add `door_sign`, with `door`, `style` (`dark` or `light`), `width` and `y`.

  Verify that the Episode 2 freight level loads, its tests pass, and a screenshot of `freight_entry_hall` shows the same layout.
- [x] 4.3 Register `door_sign` as a wall-mounted prop for the `level-kit` clearance test. Verify that a test placing it across a wall rib fails and names the sign.

## 5. Place names, door signs and map labels (design D5, D6, D7)

- [x] 5.1 Add `areas` (wing display names) to the level schema, requiring a name for every room `area`. Add the D6 table to Episode 1's `level.json`. Verify that loading fails when a room's area has no name.
- [x] 5.2 Add the `door_sign` build-time resolver. From the door it takes the far room, then sets the title to that room's wing name and the sub-line to the room's name when they differ. Loading fails when the door is unknown or does not touch the sign's room. Verify with unit tests for the hydroponics door (title plus sub-line), the gallery door (title only), and a bad door.
- [x] 5.3 Place five `door_sign`s in `R02.json`, one per Commons door: `D_R01_R02`, `D_R02_R03`, `D_R02_R12a`, `D_R02_R13a` and `D_R02_R14a`. Centre each above its frame, facing into the Commons, following `docs/surface-dressing-standard.md` and `docs/modular-grid-standard.md`. Verify that the level tests pass (clearance included), and browser-check from the middle of the Commons, including under backup lights, that all five are legible from 8 m.
- [x] 5.4 Carry wing names into `MapModel`, and draw wing labels in `mapScreen.ts` as D6 describes. Verify with a map model unit test, and with a browser check that the Dive Bay label matches the Commons sign.
- [x] 5.5 Add `src/data/placeNames.test.ts` (D7). Run it, then correct every Episode 1 objective title it flags. Verify that the test passes and that the objective list and map panel show the corrected titles.
- [x] 5.6 Document `door_sign` in `docs/surface-dressing-standard.md`: where it goes, that its text comes from the door, and the dark and light styles. Verify that the documented example matches the R02 placement.

## 6. Integration

- [ ] 6.1 Play Episode 1 from the Commons through the rounds, the drop and the R06 fight to the Security Office in a private playtest build with `?slot=scratch`. The marker, edge arrow, glow, tether and signs must behave as the `hud-wayfinding` and `station-signage` delta specs say, with no console errors. Then run `npm run typecheck` and `npm test`.

## Workflow follow-up

- Sync the delta specs and archive the change once the PR is reviewed. Afterward, update the `hud-wayfinding` Purpose, which still says "room-adjacency-gated", in `openspec/specs/hud-wayfinding/spec.md`.
