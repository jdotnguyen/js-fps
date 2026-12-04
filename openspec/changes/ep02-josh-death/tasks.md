# Tasks

The fifth of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched; the freight set piece is not changed.

## 1. Engine (design D7, D9)

- [x] 1.1 The `spawn` step takes optional `pose`, `dead`, `blood` (`src/script/actions.ts`), passed through to the NPC factory in `src/ai/npcs.ts`. Verify: a case in `src/script/action.test.ts` (or the new `src/world/wingDeath.test.ts`) validates a `spawn` with them and rejects a non-boolean `dead`; `npm run typecheck`.
- [x] 1.2 `src/app/session.ts`: story flag `wing_service` (after `wing_fire`), objective `obj_wing_dispatch` in the cleared list, jumps `josh_service` and `josh_r16c` (with freight's four flags), `jay_r16c` without `doors`. Verify: `npm run typecheck`; the jumps land in the browser (6.2).

## 2. The level (design D2, D3, D8)

- [x] 2.1 `W1.json`: one more drag decal at `D_W0_W1`. `W0.json`: two drag decals, one siren beacon. `W6.json`: two siren beacons. `R16c.json`: light ids `r16c_west`, `r16c_east`; the trail into the west end; anchors `josh_death`, `r16c_jugg_far`, `r16c_jugg_near`, `josh_r16c_jump`; the trigger `r16c_west_dark`. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/researchWing.test.ts src/world/wallClearance.test.ts` passes.

## 3. The story (design D1, D3-D6, D10)

- [x] 3.1 Dialogue `src/data/episodes/ep02/dialogue/wing_death.json` (the five lines of D10, `audio: null` until 4.1); objective `obj_wing_dispatch`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [x] 3.2 Sequences `wing_service_enter`, `wing_route_state`, `wing_r16c_enter`, `wing_r16c_door`, `wing_josh_death`, `wing_jay_state` in `src/data/episodes/ep02/sequences/wing_death.json`; `wing_breach_restore` emits `wing:route_state` and `wing:jay_state` at its end when `wing_fire` is set. Verify: a new `src/world/wingDeath.test.ts` checks every name resolves, the line counts, that the death has no `playerDamage`, and plays headless the corridor, each of the three ways into the end, the cut (flags, act, body spawn, card, checkpoint) and the restores for both checkpoints and `jay_r16c`'s flags; `src/world/wingBreach.test.ts` updated for the trail's new rooms; `npm test -- src/world/wingDeath.test.ts src/world/wingBreach.test.ts src/script/action.test.ts src/script/scenePresence.test.ts` passes.
- [x] 3.3 `docs/PLAYTEST.md`: a research_wing row for the death with `josh_service` and `josh_r16c`; `jay_r16c`'s body. Verify: both jumps appear in the research_wing rows.

## 4. Voice

- [x] 4.1 Generate VO for the five lines (`node --experimental-strip-types scripts/vo-generate.ts --ids ... --apply`). Verify: every line has an `audio` path whose file exists, or is listed as open after one retry.
  Done 2026-12-04: all five shipped on the first take (Josh Iapetus, Jay Orus, both `gemini-3.1-flash-tts-preview`; Josh's first request was refused for SAFETY once and retried by the script). `wing_jay_josh` is flagged for length (4.4 s: a 1.2 s pause after "Ah, hell..."), left as it is.

## 5. Check the data

- [x] 5.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`, `src/world/wallClearance.test.ts`, `src/script/scenePresence.test.ts`, `src/world/wingBreach.test.ts`. Verify: all pass (or fail only as before this change).

## 6. Check it in the browser

- [x] 6.1 Find in the browser where `jay_act_start` puts Jay and fix `josh_death`, the sound anchors and (if needed) `jay_act_start` so Jay stands inside `R16c` facing the body with the concourse door behind him. Verify: a screenshot at `jay_r16c` shows the body in view.
- [x] 6.2 On a private `npm run playtest:serve`, headless: `josh_service` (the corridor beat, checkpoint, objective), walk or place into `R16c`, try the door (the end plays, the cut, Jay fades in on the body, his line); `josh_r16c` with the west trigger; `jay_r16c` (the body, the same doors); `josh_trails` and `freight_cover` still land. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change, and no death screen at the hit.
  Done 2026-12-04 on port 4180: `josh_service` (door locked behind, red corridor and the fire through the lobby glass, objective, checkpoint, line), into `R16c` (trail through the forced door), the door denied, the end (dark, walk back to `josh_death`, strobe, hit), black, the card, Jay fading in on the body with his line; `josh_r16c` with the west trigger; `jay_r16c` (body, doors); `josh_trails` and `freight_cover` land. Game mode stayed `playing` and the player alive throughout: no death screen. No console errors. Screenshots in the session scratchpad `death/shots1`, `death/shots2`.
