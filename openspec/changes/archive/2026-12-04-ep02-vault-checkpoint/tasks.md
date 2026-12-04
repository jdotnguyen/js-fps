# Tasks

The third of six Episode 2 story changes. `src/data/episodes/ep02/episode.json` stays `comingSoon`; Episode 1's data
and level are not touched.

## 1. Readable documents (design D4)

- [x] 1.1 `src/data/types/documents.ts`: the document shape, `validateDocuments`, `mergeDocuments` (ids unique across files). Verify: `src/data/types/documents.test.ts` covers a valid file, a bad id, an empty title and a duplicate across files; `npm test -- src/data/types/documents.test.ts` passes.
- [x] 1.2 Kit piece `document` (`src/world/kit/documents.ts`, registered): looks `clipboard`, `sheet`, `papers`; the `[E]` interaction emitting `document:open`. Verify: `npm run typecheck`; a kit test builds each look and finds one interaction emitting `document:open` with the id.
- [x] 1.3 `Game.openDocument`, `game:document` forwarded to the shell, the menu hidden on it; `DocumentScreen` with its CSS; the session wiring (`document:open` → open, `document:read` → `read:<id>`). Verify: `npm run typecheck`; browser check in 6.2.
- [x] 1.4 `src/data/episodes/ep02/documents.json`: `wing_vault_signin` and `wing_vault_b_record` (D4). Verify: a content test loads every episode's documents and checks every `document` prop in every level names one.

## 2. Scenery creatures (design D5, D6)

- [x] 2.1 Room `pacers` in `src/data/types/level.ts` (shape, unique ids, route anchors exist). Verify: `npm test -- src/data/levels/readLevel.test.ts` passes.
- [x] 2.2 `src/world/pacers.ts`: `PacingRoute` and `RoarClock` (pure). Verify: `src/world/pacers.test.ts` covers laps, pauses, the quiet gap, the distance gate and hidden pacers; it passes.
- [x] 2.3 `src/render/fx/pacerBodies.ts` (juggernaut `stand`, stalker prowl) and `src/app/pacers.ts` (load, add, warm, update while the room is drawn, `pacer:show`, `hiddenWhen`, roars, level reset, dispose); session wiring. Verify: `npm run typecheck`; browser check in 6.2.

## 3. The guard post and the vaults (design D1, D2, D5)

- [x] 3.1 `office_desk` `top: "white"`; `chair` `seat: true` (a `sit_chair` spot). Verify: `npm run typecheck`; the kit tests pass.
- [x] 3.2 `W2.json`: desk, chairs, mug, the two document props, Kerrigan and Pruitt, the trigger `wing_vault_desk`, anchors `vault_desk`, `kerrigan_post`, `kerrigan_stop`, `josh_vaults_jump`. `doors.json`: `D_W1_W2` locked, script. `W5a.json`, `W5b.json`: dim lights, thicker fog, the pacers and their route anchors. Verify: `npm test -- src/data/levels/readLevel.test.ts src/world/researchWing.test.ts` passes.
- [x] 3.3 Speakers `crew_kerrigan`, `crew_pruitt` in `speakers.json` and `voCast.ts` (D2). Verify: `npm test -- scripts/lib/voCast.test.ts` passes.

## 4. The story (design D3, D7, D8)

- [x] 4.1 Dialogue `src/data/episodes/ep02/dialogue/wing_vaults.json` (the ten lines of D7, `audio: null` until 5.1); objective `obj_wing_vault_wait`. Verify: `npm test -- src/data/contentFolders.test.ts` passes.
- [x] 4.2 Sequences `wing_vaults_stop` and `wing_vaults_restore` in `src/data/episodes/ep02/sequences/wing_vaults.json`. Verify: a new `src/world/wingVaults.test.ts` checks the names resolve, the guard post and pacers are in place, and plays the stop headless in order (flag, objective, checkpoint, event last); `npm test -- src/world/wingVaults.test.ts src/script/action.test.ts` passes.
- [x] 4.3 Jump `josh_vaults`; story jumps clear `obj_wing_vault_wait` and the documents' `read:` flags. Verify: `npm run typecheck`; it lands in the browser (6.2).
- [x] 4.4 `docs/PLAYTEST.md`: the jump, the stop, the papers, the vaults; `AGENTS.md`: documents in the episode row. Verify: `josh_vaults` appears in the research_wing rows.

## 5. Voice

- [x] 5.1 Generate VO for the ten lines (`scripts/vo-generate.ts --ids ... --apply`: Kerrigan and Pruitt on 3.8, Josh on 3.1); record the new speakers and lines in `docs/voice-casting-standard.md`. Verify: every line has an `audio` path whose file exists, or is listed as open after one retry.

## 6. Check it

- [x] 6.1 `npm run typecheck` and the test files touched, plus `src/script/action.test.ts`, `src/data/contentFolders.test.ts`, `src/world/researchWing.test.ts`, `src/data/levels/readLevel.test.ts`. Verify: all pass.
- [x] 6.2 On a private `npm run playtest:serve`, headless: `josh_vaults` (walk north: the stop plays through, control returns, the objective, the event), open and close both papers, the lobby door refuses, both vaults show a moving shape, a roar plays (logged) after the talk, a `wing_vaults` jump (no stop, guards idle), `josh_batch47` still lands, and Episode 1 at `jump=r16b`. Screenshots in the scratchpad; stop the server and close the browser. Verify: every beat fires in order with no console errors from this change.

## Notes from applying

- The coordinates in the first draft of the design read the grid as cells starting at `cell * 4`; they are centred on
  it. The first browser run showed the desk half inside the east wall with Pruitt and the chairs in it, so the post moved
  to the plain wall cell (22, 16) (desk at (87.95, 0, 64)) and the pace loops moved clear of the vault walls; design.md
  carries the corrected numbers, and `wingVaults.test.ts` checks chairs fit behind the desk and pace points sit inside
  their rooms with the centred convention.
- VO: the 3.8 TTS quota ran out after four requests and was retried line by line until all ten shipped. Josh's two-line
  batch came back with only the first line, so `wing_josh_lab_b` is re-cut from it and `wing_josh_one_sample` was its
  own request, its long pauses tightened in `scripts/vo-recuts.json`; `wing_kerrigan_orders` came back read twice and is
  re-cut to the first. `wing_pruitt_quiet` (4.5 s for two words) was flagged CHECK and ships uncut, for a listen.
- The sign-in sheet is a `form`: its page is wider with a smaller monospace font so each row of the columns stays one line.
- `src/world/wallClearance.test.ts` fails on W3's `wall_clock` (94.2, 0, 74.31); W3 is not touched here, so it is left
  for whoever owns the lab.
- Checked headless on a private `playtest:serve` (screenshots in the session scratchpad): the stop ran 25 steps in order,
  control returned, `obj_wing_vault_wait` active, `cp_wing_vaults` taken, `wing_vaults_stopped` set, the lobby door
  stayed `locked`; both papers opened (mode `paused`), closed on E and Esc and set `read:<id>`; both pacers moved
  between dumps; two roars played at cutoff 420 after the talk; `wing_vaults`, `josh_batch47` and Episode 1 `r16b`
  loaded with no console errors.
