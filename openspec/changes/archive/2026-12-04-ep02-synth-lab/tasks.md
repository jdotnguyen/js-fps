# Tasks

The second of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched.

## 1. The machine in the level (design D2-D4)

- [x] 1.1 `src/game/chemStation.ts`: `chemStateFor`, `chemVariant`, `chemKeyAction`. Verify: `src/game/chemStation.test.ts` covers each state, a stored and a picked variant (and that it is stored), and every key; `npm test -- src/game/chemStation.test.ts` passes.
- [x] 1.2 `chem_synthesizer` (`src/world/kit/chemSynth.ts`): params `id`, `pool`, `readyFlag`, `doneFlag`; the handle on its root; the `[E]` interaction emitting `chem:operate`; sounds through `pb.soundAt`; `level:reset`. Verify: `npm run typecheck`; the kit tests that build every piece pass (`npm test -- src/world/kit/kit.test.ts` or the nearest).
- [x] 1.3 `src/app/chemOperate.ts` and its wiring in `session.ts`: collect the handles, preload the chem samples, sync state and variant each frame, open/close, the camera override after freight's, the aim ray, input, solved (done flag, `chem:solved`, glide out), the body hidden; an operating prompt in `PlayerHud`. Verify: `npm run typecheck`; browser check in 5.2.

## 2. Neil and the lab (design D1, D5, D9)

- [x] 2.1 `W3.json`: Neil (`freight_sci_a`) in place of `synth_tech`; the BS-03's id and flags; anchors `neil_greet`, `neil_synth`, `josh_synth`, `bs03_target`, `josh_lab_jump`, `josh_batch47_jump`; the dressing of D9. `W2.json`: anchor `wing_vault_spine`. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/researchWing.test.ts` passes.
- [x] 2.2 `speakers.json`: `crew_freight_sci` named "Neil"; `voCast.ts`: Neil's profile widened. Verify: the dialogue and speaker tests pass (`npm test -- src/data/contentFolders.test.ts` and the speakers test if any).

## 3. The story (design D5-D8)

- [x] 3.1 Dialogue `src/data/episodes/ep02/dialogue/wing_lab.json` (the ten lines of D7, `audio: null` until 4.1); item `batch47`; objectives `obj_wing_batch47`, `obj_wing_to_lab_b`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [x] 3.2 Sequences `wing_lab_meet` and `wing_batch47` in `src/data/episodes/ep02/sequences/wing_lab.json`; `wing_voss_call` emits `wing:voss_call_done` at its end. Verify: a new `src/world/wingLab.test.ts` checks the names resolve and plays both scenes headless in order; `npm test -- src/world/wingLab.test.ts src/world/wingArrival.test.ts src/script/action.test.ts` passes.
- [x] 3.3 Jumps `josh_lab`, `josh_batch47`; story jumps clear `batch47` and the wing objectives; wing and freight jumps set `wing_lab_met`. Verify: `npm run typecheck`; each lands in the browser (5.2).
- [x] 3.4 `docs/PLAYTEST.md`: the jumps and the lab beat. Verify: each jump of 3.3 appears in the research_wing rows.

## 4. Voice

- [x] 4.1 Generate VO for the ten lines (`scripts/vo-generate.ts --ids ... --apply`: Neil on 3.8, Josh on 3.1, Voss on 3.8); record them in `docs/voice-casting-standard.md`. Verify: every line has an `audio` path whose file exists, or is listed as open after one retry.

## 5. Check it

- [x] 5.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`. Verify: all pass.
- [x] 5.2 On a private `npm run playtest:serve`, headless: `josh_lab` (the meeting plays through, Neil back at his bench, the prompt on the BS-03), operate the BS-03 and solve it (the close-up, hover, pours, the synthesis, the glide back, Batch 47, Neil, Voss, the objective north), `josh_batch47`, `wing_lab` (no greeting, ready), a freight jump, and Episode 1 at `jump=r16b`. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change.

## Notes from applying (2026-12-04)

- 1.2: no kit test builds the machine (Node has no canvas, so the piece builds its bench alone); the kit and lab-wing
  tests pass, and the machine was checked in the browser.
- 1.3: the operating prompt is a field of `PlayerHud` (`setOperatePrompt`). `__scene.chem()` (debug only) exposes the
  controller for headless checks. Control comes back halfway through the glide out, so the `E` that steps back cannot
  reopen the machine. A scene running while the close-up holds (Batch 47's) shows the cutscene bars until control
  returns.
- 2.1: dressing is a tray, an amber vial and a white mug on Neil's bench, and a light `door_sign` over the door.
- 3.2: the headless run is in `src/world/wingLab.test.ts` (it also plays Voss's call to check the meeting waits).
- 4.1: Neil's six lines as one batch ran away (111 s of audio for 6 lines) and were rejected; recorded one request per
  line, all passed. Josh's three lines were one batch; the splitter ran `wing_josh_neil_hello` and `wing_josh_batch`
  together, so both are re-cut from it in `scripts/vo-recuts.json` (raw batch kept in
  `previews/vo-batches/ep02-synth-lab/josh.wav`); every clip passed the word check. Voss's line passed first time.
- 5.1: typecheck and the named tests pass (plus chemStation, wingLab, wingArrival, script, doorSign, placeNames,
  objectives, access, voCast, dialogue library, freight, cast motion, chem puzzle, audio audit).
  `src/script/scenePresence.test.ts` fails on `freight_storage_enter: room freight_entry_hall` (Episode 1's level has no
  freight room); that file and that sequence are untouched by this change, so the failure is older.
- 5.2: headless on a private playtest server (port 4180): `josh_lab` played the meeting through (Neil walked over,
  subtitled "Neil:", walked Josh to the BS-03, went back to his bench at `w3_scientist`), the prompt "[E] Operate the
  bio-synthesizer" appeared; `chem:operate` opened the close-up (body hidden), aiming the view at the first pour switch
  lit it and the prompt read "[Click] Pour Chamber 01 → 02 [1]"; the five pours by key solved batch 47-A, the reactor
  turned cyan, `wing_batch47_done` and `cp_wing_batch47` were set, Batch 47 was in the inventory, Neil, Josh and Voss
  spoke in order and `obj_wing_to_lab_b` was set. `josh_batch47` landed by the door facing the spine with Batch 47 and
  the machine finished; `wing_lab` landed with no meeting, Neil at his bench and the machine ready; `freight_booth` and
  Episode 1's `r16b` loaded. No console errors. The mouse click path (pointer lock) cannot run headless.
