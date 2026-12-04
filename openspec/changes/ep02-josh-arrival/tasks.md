# Tasks

The first of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched.

## 1. Acts (design D1-D4)

- [x] 1.1 Add `acts` to the level schema (`src/data/types/level.ts`) with its validation (unique ids, only the first act flagless, unique flags, bodies in `CAST`), and `src/game/playerActs.ts` with `currentAct(acts, flags)`. Verify: `src/game/playerActs.test.ts` covers the default act, a later act by flag, the last set act winning, and each validation error; `npm test -- src/game/playerActs.test.ts` passes.
- [x] 1.2 Add the cast look `josh` (`src/actors/castLooks.ts`). Verify: `npm test -- src/actors/castLooks.test.ts` (or the nearest cast test) passes and the look resolves to model `josh`.
- [x] 1.3 In `src/app/session.ts`: pin every act's body model, build the body from the act in force and swap it when the act changes, fold `armed` into `sidearmUp()`. A level without acts builds the episode's body as before. Verify: `npm run typecheck` passes; browser check in 5.2.
- [x] 1.4 `research_wing`'s `level.json`: the two acts (`josh`, `jay` on `act_jay`), the player start on the dock. Update `src/world/researchWing.test.ts` (start on the dock; Jay's act start anchor in `R16c` facing away from `D_R16b_R16c`). Verify: `npm test -- src/world/researchWing.test.ts src/data/levels/readLevel.test.ts` passes.

## 2. Hand-offs (design D6)

- [x] 2.1 `Inventory.take`, host `takeItem`, `npcOffer` `receive` and `pose` with their skip end state. Verify: tests in `src/script/script.test.ts` or `skip.test.ts` for a received item (prompt use, timeout, skip) leaving the inventory with `gave:<item>` set; `npm test` on those files passes.
- [x] 2.2 Pose `offer_hand` in `src/data/poses/gesture.json` and the animator's arms overlay; the NPC director uses the step's `pose`. Verify: `npm test -- src/actors/heldGrip.test.ts src/actors/placedPoses.test.ts src/actors/castMotionCoverage.test.ts` passes; no mug shows in Hale's hand in the browser (5.2).
- [x] 2.3 Items `tag_case` and `station_radio` in `src/data/items.json`. Verify: the items test (if any) and `action.test.ts` pass.

## 3. The arrival (design D5, D8, D9)

- [x] 3.1 Anchors, walks and the decontamination trigger in `W8.json`, `W9.json`, `W2.json`, `R16c.json` (`josh_arrival`, `hale_dock`, `wing_hale_decon`, `wing_hale_exit`, `josh_spine_jump`, `jay_act_start`, walks `hale_exit` and `hale_spine`, trigger `wing_dock_decon`). Verify: `readLevel('research_wing')` validates (`npm test -- src/data/levels/readLevel.test.ts`).
- [x] 3.2 Dialogue `src/data/episodes/ep02/dialogue/wing_arrival.json` (the twelve lines of design D9, `audio: null` until 4.1) and objective `obj_wing_synth_lab`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [x] 3.3 Sequences `wing_arrival`, `wing_hale_decon` (if split), `wing_dock_decon` and `wing_voss_call` in `src/data/episodes/ep02/sequences/wing_arrival.json`. Verify: `npm test -- src/script/action.test.ts src/script/script.test.ts` passes (lines, sounds, anchors, doors and objectives resolve).
- [x] 3.4 Jumps `josh_dock`, `josh_spine`, `jay_r16c` in `session.ts`; wing and freight jumps set the arrival's flags and despawn Hale. Verify: `npm run typecheck` passes; each lands in the browser (5.2).
- [x] 3.5 Document the jumps and the level's new start in `docs/PLAYTEST.md`. Verify: each jump from 3.4 appears in the research_wing rows.

## 4. Voice

- [x] 4.1 Generate VO for the twelve lines with `scripts/vo-generate.ts --ids ... --apply` (Hale and Josh on 3.1, Voss on 3.8, as `voCast.ts` pins them); record the batch in `docs/voice-casting-standard.md`'s rows. Verify: every line has an `audio` path whose file exists, or is listed as open in the report after one retry.

## 5. Check it

- [x] 5.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`. Verify: all pass.
- [x] 5.2 On a private `npm run playtest:serve`, headless: open the level without a jump and play the arrival through (hand over the case, take the radio, watch Hale go, walk into decontamination and the spine), then each new jump, a `wing_*` jump, a `freight_*` jump (throw while unarmed), and Episode 1 at `jump=r16b` (Jay's body and pistol). Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order, Josh has his body and no gun, Jay has his, no console errors from this change.

## Notes from applying (2026-12-04)

- 2.1: tested in `src/script/script.test.ts`; a skipped hand-off both ends the running step and applies the skip end
  state, so `gave:<item>` makes the take happen once.
- 3.3: `wing_hale_decon` was not split out; Hale's cycle is the tail of `wing_arrival`. The sequences' data checks and a
  headless run are in `src/world/wingArrival.test.ts` (`action.test.ts` only reads Episode 1's level).
- 4.1: one request per speaker (Hale and Josh on 3.1, Voss on 3.8). The splitter ran Hale's short sentences together,
  so four of his five clips are re-cut from the batch in `scripts/vo-recuts.json` (raw batches kept in
  `previews/vo-batches/ep02-josh-arrival/`); every clip passed the word check.
- 5.1: typecheck and 30 test files pass (the ones named, plus the cast, NPC, pose, freight, access, quiet, body
  streaming, slice01 and dialogue tests).
- 5.2: headless on a private playtest server, port 4180: the arrival played through with the hand-offs driven by their
  events (Hale walked his route into W9, the dock door locked, he was despawned once out of view, the door unlocked);
  decontamination fired from its trigger (doors locked, violet light, spine door open, objective and checkpoint);
  Voss's call started on entering the spine. Josh's body under the camera with no gun at every Josh jump, Jay's body
  and pistol at `jay_r16c` and at Episode 1's `r16b`; `wing_dock` and `freight_booth` land with no Hale and no
  arrival. No console errors. `jay_act_start` was turned from due south (a wall 2.5 m away) to south-east. Freight's
  throws were not driven in the browser (headless has no pointer lock); they read the fire button themselves, not
  through the viewmodel (design D4).
