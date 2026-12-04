# Tasks

The fourth of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched; the freight set piece is not changed.

## 1. Engine additions (design D5-D8)

- [x] 1.1 Prop `shownWhen`, `hiddenWhen`, `swapUnseen` in `src/data/types/level.ts`; in `src/world/level.ts` such a prop is kept out of the room merge as its own group, its colliders and sound loops follow its visibility, `setFlagSource` reads the flags each frame, `swapUnseen` waits until the prop is out of view. Verify: a new `src/world/flagProps.test.ts` builds a two-room level with a gated `blood_decal`, sets and clears its flag, and checks visibility (and the unseen wait with a camera looking at it and away); `npm test -- src/world/flagProps.test.ts src/data/levels/readLevel.test.ts` passes.
- [x] 1.2 Pacers: a hide asked for while the pacer is drawn and in the camera's view waits until it is not (`src/app/pacers.ts`, `Pacers.update(dt, listener, camera)`, session call). Verify: `npm run typecheck`; a unit test of the pure rule (`src/world/pacers.test.ts`) passes; browser check 6.2.
- [x] 1.3 `src/world/kit/fire.ts`: props `fire` and `scorch_mark`, registered. Verify: a kit test builds both (no collider; `fire` has its points, a sound loop when `roar`, and none when `roar: false`); `npm test -- src/world/kit/fire.test.ts` passes.
- [x] 1.4 Light pattern `fire` in `src/render/lights.ts` (and its steady value in `src/render/roomCaptures.ts`). Verify: `npm test -- src/render/lights.test.ts src/render/roomCaptures.test.ts` passes; a new case checks `fire` stays within 0.5-1 and, reduced, within 0.8-1 with at most 3 changes a second.
- [x] 1.5 Bulkhead `params.window: "wire"` in `src/world/kit/doors.ts` and `buildDoor` in `src/world/level.ts`: windowed leaf, wire glass, drawn-through like a porthole. Verify: a test in `src/world/kit/doors.test.ts` (or new) builds a windowed bulkhead and finds the glass and `porthole: true`; `npm run typecheck`.

## 2. Sounds (design D11)

- [x] 2.1 `wingFireRoar` and `wingFireIgnite` in `scripts/ambience-generate.ts`, generated, registered in a new `src/audio/sounds/wing.ts` listed in `src/audio/sounds/index.ts`. Verify: both files exist in `public/assets/audio/ambience/`; `npm test -- src/audio/soundAreas.test.ts` passes.

## 3. The level (design D3-D5, D8, D9)

- [x] 3.1 `doors.json`: `D_W1_W2` a bulkhead with `window: "wire"` (still locked, script); `D_W2_freight` locked, script. Verify: `npm test -- src/world/researchWing.test.ts src/world/wingVaults.test.ts` passes.
- [x] 3.2 `W2.json`: `pa_wing_spine`, walk `guard_north`, anchors (`guard_door`, `wing_trail_north`, `josh_trails_jump`, the sound anchors), the trigger `wing_lobby_approach`, the trails (`shownWhen: wing_trails`, `swapUnseen`). `W1.json`: `guard_lobby`, `wing_fire_core`, the lobby trail, three `fire` and three `scorch_mark` props. `W4.json`: desks and chairs, `josh_breach_jump`. `freight_entry_hall.json`: Neil's trail. `W5a.json`/`W5b.json`: `hiddenWhen`. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/wallClearance.test.ts` passes (or fails only on what it failed on before).

## 4. The story (design D2-D4, D9, D10)

- [x] 4.1 Dialogue `src/data/episodes/ep02/dialogue/wing_breach.json` (the sixteen lines of D10, `audio: null` until 5.1); objectives `obj_wing_hide`, `obj_wing_stay`, `obj_wing_trail`, `obj_wing_freight`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [x] 4.2 Sequences `wing_breach_alarm`, `wing_breach_hide`, `wing_lobby_fire`, `wing_breach_restore` in `src/data/episodes/ep02/sequences/wing_breach.json`. Verify: a new `src/world/wingBreach.test.ts` checks names resolve and the line counts, the trails and fire props are gated, and plays the beats headless in order (flags, doors, objectives, checkpoints) and the restore for each checkpoint; `npm test -- src/world/wingBreach.test.ts src/script/action.test.ts src/script/scenePresence.test.ts` passes.
- [x] 4.3 Story flags `wing_hid`, `wing_trails`; jumps `josh_breach`, `josh_trails`; `then` on `STORY_JUMPS` (`jay_r16c` too); new objectives cleared by story jumps; the flag source set on the level. Verify: `npm run typecheck`; they land in the browser (6.2).
- [x] 4.4 `docs/PLAYTEST.md`: the breach row with both jumps; `jay_r16c`'s after-state. Verify: `josh_breach` and `josh_trails` appear in the research_wing rows.

## 5. Voice

- [x] 5.1 Generate VO for the sixteen lines (`scripts/vo-generate.ts --ids ... --apply`); listen to (check the length and transcript of) Pruitt's scream; record the lines in `docs/voice-casting-standard.md` if it lists lines. Verify: every line has an `audio` path whose file exists, or is listed as open after one retry.
  Done 2026-12-04: the two PA lines shipped. Open after one retry, `audio: null`: Kerrigan, Pruitt and Neil (their pinned `gemini-3.8-flash-tts` quota was exhausted both times) and Josh (the first take split wrongly and was held by the transcript gate; the retry ran away to 37 s). Pruitt's scream is not generated yet, so not checked.

## 6. Check it

- [x] 6.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`, `src/world/wallClearance.test.ts`, `src/script/scenePresence.test.ts`. Verify: all pass (or fail only as before this change).
- [x] 6.2 On a private `npm run playtest:serve`, headless: `josh_vaults` through the stop and the alarm (Pruitt leaves, the radio, the sirens, Kerrigan leaves), into the offices (the hiding plays, the door unlocks), the trails, the fire (the door drops, the fire through the window), the freight door into `freight_entry`; `josh_breach`, `josh_trails`, `jay_r16c`, `freight_entry` and `josh_vaults` land. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change.
