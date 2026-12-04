# Tasks

The last of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon` (no `endEpisode`);
Episode 1's data and level are not touched; the freight set piece is not changed.

## 1. Kit and engine (design D9, D10)

- [x] 1.1 `src/world/level.ts`: a gated prop's interactions are enabled only while its group is drawn. Verify: a case in `src/world/flagProps.test.ts` (a gated `document` offers no prompt until its flag is set).
- [x] 1.2 `tag_case` prop in `src/world/kit/tagCase.ts`, registered in `src/world/registry.ts`. Verify: a new `src/world/kit/tagCase.test.ts` builds it closed and open, sealed and cut, full and empty, with no interaction; `npm run typecheck`.
- [x] 1.3 `document` looks `badge`, `vial`, `screen` (`src/world/kit/documents.ts`). Verify: `src/world/kit/documents.test.ts` covers the three looks (a `screen` draws no mesh and still opens its page).
- [x] 1.4 `fire` with `flames: false` (`src/world/kit/fire.ts`); `chair` with `tipped: true` (`src/world/kit/props.ts`). Verify: `src/world/kit/fire.test.ts` checks a smoulder has smoke and no flames; `npm run typecheck`.
- [x] 1.5 `src/app/session.ts`: story flags `wing_jay_goal`, `wing_jay_badge`, `wing_case_found`, `wing_jay_dock` after `act_jay`; objective `obj_wing_jay_dock` and documents `wing_josh_badge`, `wing_batch47_label`, `wing_hale_directive` in the cleared lists; jumps `jay_lobby`, `jay_vaults`, `jay_dock`. Verify: `npm run typecheck`; the jumps land in the browser (6.2).

## 2. The level (design D2-D6, D8)

- [x] 2.1 Room `W5c` (cells (23,13), (24,13), 4 m, glass south onto `W5b`) in `level.json`; door `D_W2_W5c` (locked, script) in `doors.json`; `W2`'s tube opening at (22,13); `W5b` opens its two north edges, closes above them on deck 1, sees `W5c`. Verify: `src/world/researchWing.test.ts` extended (cells, door, window, the tube's openings) passes.
- [x] 2.2 Dressing: `W5c` console, case, screen document, chair, clock, light; `W5b` `glass_cracks` (`w5b_glass`) and anchor `kerrigan_body`; `W1` wall scorch and smoulders (`shownWhen: act_jay`), anchor `jay_lobby_jump`; `W2` chairs and mug by act, tipped chairs, anchor `jay_vaults_jump`; `R16c` badge and vial documents (`shownWhen: wing_josh_dead`); `W8` sub stand-in `hiddenWhen: act_jay`; `W9` anchor `jay_dock_jump`. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/researchWing.test.ts src/world/wallClearance.test.ts` passes.

## 3. The story (design D1-D8, D12)

- [x] 3.1 Documents `wing_josh_badge`, `wing_batch47_label`, `wing_hale_directive` in `src/data/episodes/ep02/documents.json`; objective `obj_wing_jay_dock`; dialogue `src/data/episodes/ep02/dialogue/wing_jay_pass.json` (four lines, `audio: null` until 4.1). Verify: `npm test -- src/data/contentFolders.test.ts` passes; every `document` prop names a document that exists.
- [x] 3.2 Sequences `wing_jay_goal`, `wing_jay_pass_state`, `wing_jay_badge`, `wing_case_found`, `wing_jay_dock` in `src/data/episodes/ep02/sequences/wing_jay_pass.json`; `wing_josh_death` emits `wing:jay_goal` last; `wing_jay_state` no longer opens `D_W1_W2`; `wing_breach_restore` emits `wing:jay_goal` after `wing:jay_state`. Verify: a new `src/world/wingJayPass.test.ts` checks names resolve, the lines, the directive's passive voice, and plays headless the goal after the cut, the badge, the reveal, the dock and the restores (idempotent; Josh's act untouched); `src/world/wingDeath.test.ts` updated for the fire door; `npm test -- src/world/wingJayPass.test.ts src/world/wingDeath.test.ts src/world/wingBreach.test.ts src/script/action.test.ts src/script/scenePresence.test.ts` passes.
- [x] 3.3 `docs/PLAYTEST.md`: a research_wing row for Jay's pass with `jay_lobby`, `jay_vaults`, `jay_dock`; `jay_r16c`'s goal. Verify: the three jumps appear in the research_wing rows.

## 4. Voice

- [x] 4.1 Generate VO for the four lines (`node --experimental-strip-types scripts/vo-generate.ts --ids ... --apply`). Verify: every line has an `audio` path whose file exists, or is listed as open after one retry. Done as far as it goes: the first take was rejected as runaway output (49 s for 4 lines) and the retry hit `gemini-3.1-flash-tts-preview`'s quota (429); the four lines stay `audio: null` (open).

## 5. Check the data

- [x] 5.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`, `src/world/wallClearance.test.ts`, `src/script/scenePresence.test.ts`, `src/world/wingBreach.test.ts`, `src/world/wingDeath.test.ts`. Verify: all pass (or fail only as before this change).

## 6. Check it in the browser

- [x] 6.1 Place the badge and vial at the body's hands, the case and the screen document on the console, Kerrigan's body inside the vault door, the smoulders and wall scorch, and the three jump anchors so each lands facing its beat. Verify: screenshots at each jump show the beat in view.
- [x] 6.2 On a private `npm run playtest:serve`, headless: `jay_r16c` (the goal line and objective; search the body, the badge page and line; the vial page), `jay_lobby` (the burnt lobby, walk under the fire door), `jay_vaults` (the cracked glass, the open vault, Kerrigan's body, the observation room, the case, read the screen: flag, line, checkpoint), `jay_dock` (walk into the bay: the empty pool, the line, objective complete, checkpoint); `josh_r16c` (no prompt at the body's place before the death) and `josh_trails` still land. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change.
