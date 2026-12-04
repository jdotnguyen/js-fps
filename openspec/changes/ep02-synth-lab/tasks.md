# Tasks

The second of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched.

## 1. The machine in the level (design D2-D4)

- [ ] 1.1 `src/game/chemStation.ts`: `chemStateFor`, `chemVariant`, `chemKeyAction`. Verify: `src/game/chemStation.test.ts` covers each state, a stored and a picked variant (and that it is stored), and every key; `npm test -- src/game/chemStation.test.ts` passes.
- [ ] 1.2 `chem_synthesizer` (`src/world/kit/chemSynth.ts`): params `id`, `pool`, `readyFlag`, `doneFlag`; the handle on its root; the `[E]` interaction emitting `chem:operate`; sounds through `pb.soundAt`; `level:reset`. Verify: `npm run typecheck`; the kit tests that build every piece pass (`npm test -- src/world/kit/kit.test.ts` or the nearest).
- [ ] 1.3 `src/app/chemOperate.ts` and its wiring in `session.ts`: collect the handles, preload the chem samples, sync state and variant each frame, open/close, the camera override after freight's, the aim ray, input, solved (done flag, `chem:solved`, glide out), the body hidden; an operating prompt in `PlayerHud`. Verify: `npm run typecheck`; browser check in 5.2.

## 2. Neil and the lab (design D1, D5, D9)

- [ ] 2.1 `W3.json`: Neil (`freight_sci_a`) in place of `synth_tech`; the BS-03's id and flags; anchors `neil_greet`, `neil_synth`, `josh_synth`, `bs03_target`, `josh_lab_jump`, `josh_batch47_jump`; the dressing of D9. `W2.json`: anchor `wing_vault_spine`. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/researchWing.test.ts` passes.
- [ ] 2.2 `speakers.json`: `crew_freight_sci` named "Neil"; `voCast.ts`: Neil's profile widened. Verify: the dialogue and speaker tests pass (`npm test -- src/data/contentFolders.test.ts` and the speakers test if any).

## 3. The story (design D5-D8)

- [ ] 3.1 Dialogue `src/data/episodes/ep02/dialogue/wing_lab.json` (the ten lines of D7, `audio: null` until 4.1); item `batch47`; objectives `obj_wing_batch47`, `obj_wing_to_lab_b`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [ ] 3.2 Sequences `wing_lab_meet` and `wing_batch47` in `src/data/episodes/ep02/sequences/wing_lab.json`; `wing_voss_call` emits `wing:voss_call_done` at its end. Verify: a new `src/world/wingLab.test.ts` checks the names resolve and plays both scenes headless in order; `npm test -- src/world/wingLab.test.ts src/world/wingArrival.test.ts src/script/action.test.ts` passes.
- [ ] 3.3 Jumps `josh_lab`, `josh_batch47`; story jumps clear `batch47` and the wing objectives; wing and freight jumps set `wing_lab_met`. Verify: `npm run typecheck`; each lands in the browser (5.2).
- [ ] 3.4 `docs/PLAYTEST.md`: the jumps and the lab beat. Verify: each jump of 3.3 appears in the research_wing rows.

## 4. Voice

- [ ] 4.1 Generate VO for the ten lines (`scripts/vo-generate.ts --ids ... --apply`: Neil on 3.8, Josh on 3.1, Voss on 3.8); record them in `docs/voice-casting-standard.md`. Verify: every line has an `audio` path whose file exists, or is listed as open after one retry.

## 5. Check it

- [ ] 5.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`. Verify: all pass.
- [ ] 5.2 On a private `npm run playtest:serve`, headless: `josh_lab` (the meeting plays through, Neil back at his bench, the prompt on the BS-03), operate the BS-03 and solve it (the close-up, hover, pours, the synthesis, the glide back, Batch 47, Neil, Voss, the objective north), `josh_batch47`, `wing_lab` (no greeting, ready), a freight jump, and Episode 1 at `jump=r16b`. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change.
