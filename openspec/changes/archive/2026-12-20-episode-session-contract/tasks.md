# Tasks

Groups 1 to 4 are phase 1 and can start now. Groups 5 to 8 each wait for the gate in their heading (design.md D9).
Every port follows the build-beside-then-swap order in design.md D8: stage only this change's hunks and commit at once.

Model and effort: Opus, high for groups 1 to 7 (a large refactor of shared code); Sonnet, medium for group 8.

## 1. Contract and runner (phase 1)

- [x] 1.1 Add `src/app/episodeSession.ts` with the entry, body, hooks, gates and `SessionServices` types from design.md D1 to D4, holding only the members freight and the hide view need; verify with `npm run typecheck`
- [x] 1.2 Add `export const sessionModules` to `src/world/episodes/ep01.ts` to `ep05.ts` (empty arrays, one appended line each) and concatenate them in `all.ts`; verify with `npm run typecheck` and `npm test -- scripts/episodeScope.test.ts`
- [x] 1.3 Add a runner (`src/app/episodeSessionRunner.ts`) that selects the entries that apply to a level, loads their bodies, wires them, calls each hook for every active module in registration order, combines gates by the most restrictive answer and disposes each once; cover it in `src/app/episodeSessionRunner.test.ts` with fake modules (applies by level, a module that does not apply is never loaded, hook order, gate combination, dispose once)
- [x] 1.4 Call the runner from `createPlaySession` at each hook point in design.md D2, with no modules registered yet, and build the `SessionServices` object; verify with `npm run typecheck` and that `npm run playtest:serve -- ep02` loads the jump `wing_dock` as before

## 2. Episode 2 debug jumps (phase 1)

- [x] 2.1 Move `FREIGHT_JUMPS`, `WING_JUMPS`, `STORY_JUMPS`, `FREIGHT_DONE`, `upTo` and the `WING_*` lists they use from `session.ts` into `src/app/episodes/ep02/jumps.ts`, exposed through an Episode 2 entry's `jumps`, and have `sessionStartRoom`, `resolveEntryAudioState` and the jump handler read jumps from the active entries; verify with `npm run typecheck`, and, since no test reads these tables today, add `src/app/episodes/ep02/jumps.test.ts` asserting every jump's anchor exists in `research_wing` (read with `readLevel`) and every flag passed to `upTo` is in the story-flag list
- [x] 2.2 Browser check on a scoped Episode 2 copy: the jumps `wing_dock`, `josh_lab`, `josh_comms` and `jay_lobby` land where `docs/PLAYTEST.md` says, with the same flags, items and objectives

## 3. Freight and the hide view (phase 1)

- [x] 3.1 Write `src/app/episodes/ep02/freight.ts`: the freight block (throws, sound cues and their echo copies, the Stalker's idle loop, the cutscene camera and field of view, the death overlay and its controller buttons, the interlock toast, the startle, restart and reset handling, voice and sample preloading) as a body returning hooks, with `applies` testing for the `freight_hall` room; nothing imports it yet; verify with `npm run typecheck`
- [x] 3.2 Write `src/app/episodes/ep02/hideView.ts` for the research wing's `wing:hide_view` and `wing:hide_breath` handling, with `applies` testing for the `research_wing` level; verify with `npm run typecheck`
- [x] 3.3 Register both entries in `src/world/episodes/ep02.ts` and, in the same step, remove the inline freight and hide-view code from `session.ts` (the block, the physics-step call, the sidearm and PA gates, the freight half of `solo`, the render camera takeover, the pause-menu button lookup, the preload and promote calls, and the now-unused imports); verify with `npm run typecheck` and `npm test -- ep02 src/world/setpieces/freight/freightStorage.test.ts src/world/setpieces/freight/freightThrows.test.ts src/world/setpieces/freight/freightCue.test.ts`
- [x] 3.4 Browser check on a scoped Episode 2 copy (`npm run playtest:serve -- ep02`): the jumps `freight_entry`, `freight_dark`, `freight_booth`, `freight_open`, `freight_cover` and `josh_service` play as `docs/PLAYTEST.md` describes (throws, cutscene camera and zoom, Stalker sounds, death screen and restart, sidearm blocked while throwing, PA silent in the hall), and `josh_breach` plays the hide with its locked view and breathing; stop the server afterwards
- [x] 3.5 Browser check on a scoped Episode 4 copy that a level without the hall loads and plays its first jump, to confirm nothing depended on the removed code

## 4. Guard and map (phase 1)

- [x] 4.1 Add `src/app/sessionEpisodes.test.ts`: fails, with a message naming `src/app/episodes/<episode>/`, if `session.ts` contains any import path or identifier on the ported list in design.md D7; verify it passes, and that it fails when a `freight` reference is put back temporarily
- [x] 4.2 Extend `scripts/episodeScope.test.ts` so an Episode 4 scope does not reach `src/app/episodes/ep02/`; verify the test passes
- [x] 4.3 Add an "episode session module" row to the "Where Things Live" table in `AGENTS.md`, pointing to `src/app/episodes/<episode>/`, its registration in `src/world/episodes/epNN.ts` and the guard test; verify the row reads correctly beside the set-piece row
- [x] 4.4 Build the opening credits from the running episode's headline (`loadEpisodeCredits`, awaited during loading) and remove the Episode 1 `credits.json` import from `session.ts` (design.md D10); add a test that the headline handed to the opening credits is the running episode's, and browser-check on a scoped Episode 1 copy that a new game's intro still shows its five cards as the `intro-sequence` spec describes
- [x] 4.5 Run `npm test` and `npm run build` once phase 1 is in, at a time no other agent is mid-edit; verify both pass

## 5. Episode 3 (phase 2; start only when no agent is working on Episode 3)

- [x] 5.1 Port `stairwellWiring.ts` (chase and objectives), `stairwellCheckpoints.ts` and `conservatoryWiring.ts` to `src/app/episodes/ep03/` as session modules, with the inline `stairwell` code around them (the brace, the death screen hand-off), adding any hook or service member they need to the contract, and remove their calls and imports from `session.ts`; verify with `npm run typecheck` and their existing tests under an `ep03` scope
- [x] 5.2 Port `signalsWiring.ts` and `relayClimaxWiring.ts` the same way; verify with `npm run typecheck` and their existing tests under an `ep03` scope
- [x] 5.3 Add the ported names to the guard's ported list and verify the guard passes
- [x] 5.4 Browser check on a scoped Episode 3 copy: the stairwell chase, conservatory, signals wing and relay climax jumps in `docs/PLAYTEST.md` play as before, including a checkpoint restart in each

## 6. Episode 1 (phase 3; start only when no agent is working on Episode 1)

- [x] 6.1 Port the inline commons, Grow Hall, tag-desk and intercom code to session modules in `src/app/episodes/ep01/`, and move the `commonsDepartures` and `overheard` imports out of `session.ts`; verify with `npm run typecheck` and the commons and overheard tests
- [x] 6.2 Add the ported names to the guard and verify it passes
- [x] 6.3 Browser check on a scoped Episode 1 copy: the commons breakfast, Grow Hall and tag-desk jumps in `docs/PLAYTEST.md` play as before

## 7. Episode 4 (phase 4; start only when no agent is working on Episode 4)

- [x] 7.1 Port `upper` to a session module in `src/app/episodes/ep04/`: move `wireUpperDeck`'s call site, the `visit` value's seven uses (model preload, difficulty, objective position, art review, sidearm gate, entry placement) and the `U14` half of `solo` behind the contract; verify with `npm run typecheck` and `npm test -- ep04 src/game/upperDeck.test.ts`
- [x] 7.2 Add the ported names to the guard and verify it passes
- [x] 7.3 Browser check on a scoped Episode 4 copy: the Upper Deck story visit and the `ud_armfight` jump in `docs/PLAYTEST.md` play as before

## 8. Episode 5 and closing (phase 5; after groups 5 to 7)

- [x] 8.1 Port `south` to a session module in `src/app/episodes/ep05/`; verify with `npm run typecheck`, `npm test -- ep05 src/game/southLine.test.ts` and a browser check of the South Line jumps on a scoped Episode 5 copy
- [x] 8.2 Delete the `sessions` export from every episode world file and `all.ts`, and replace the guard's ported list with "no episode id and no import under an episode folder"; verify with `npm run typecheck` and the guard
- [x] 8.3 Run `npm test` and `npm run build`; verify both pass

## Workflow follow-up

- Sync the `content-layout` delta into the main spec and archive the change once group 8 is done.
