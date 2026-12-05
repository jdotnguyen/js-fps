# Tasks

Model and effort by group:

| Group | Model, effort |
|---|---|
| 1 (objectives, doors) | Sonnet, medium |
| 2 (wayfinding) | Sonnet, medium |
| 3–4 (audio, by `docs/audio-assets.md`) | Sonnet, medium |
| 5–6 (Stalker AI and the seen test) | Opus, high |
| 7 (integration) | Sonnet, medium |

Run only the test files touched (`npm test -- <file>`). Browser checks use `npm run playtest:serve` and `?level=research_wing&debug&slot=scratch` with the `freight_*` jumps (`docs/PLAYTEST.md`).

## 1. Objectives and doors (D1, D3)

- [x] 1.1 Add `obj_freight_gate` and `obj_freight_release` to `src/data/episodes/ep02/objectives.json`, retitle `obj_freight_power`, and retarget `obj_freight_escape` to the grille opening. Verify `npm test -- src/world/researchWing.test.ts` (objective ids unique, targets resolve).
- [x] 1.2 Add an anchor for the release console in `rooms/freight_hall.json`. In `sequences/freight_storage.json` and `freightStorage.ts`, set the gate objective on entering, the power objective at the blackout, release on hoist park, and escape on grille open. Each restore state maps to its objective. Verify with a freight set-piece test that steps the states and asserts the active objective.
- [x] 1.3 At the blackout, lock `D_W2_freight` and jam `D_freight_entry` pried about 0.8 open; re-apply both in every restore after `dark`. Verify with a test asserting the door states after `freight:cutscene1_done` and after a restore at `cp_freight_open`.

## 2. Wayfinding through open passages (D2)

- [x] 2.1 Extend `buildRoomAdjacency` (`src/ui/wayfinding.ts`) and its caller (`src/game/guidance.ts`) with layout open edges, each with a marker point at the shared edge's middle. Verify with a new case in `src/ui/wayfinding.route.test.ts`: from `freight_hall`, an objective in `freight_exit_vestibule` marks the gate opening, not `D_freight_entry`.
- [x] 2.2 Update `openspec/specs/hud-wayfinding` wording via this change's delta (already written), and check Episode 1 routes still pass: `npm test -- src/ui/wayfinding.test.ts src/ui/wayfinding.route.test.ts`.

## 3. Station-wide sounds and echoes (D4, D5, D6)

- [ ] 3.1 Add `scope?: 'station'` to the sound definition type. In `src/audio/engine.ts`, play a station-scoped sound centred and ignore its position. Mark `powerDown`, `freightBackupOn`, `trainPowerDown` and `lockdownAlarm`. Verify with a unit test in the audio engine tests that a positioned play of a station sound has no panner.
- [ ] 3.2 Add a content test that scans every sequence `sfx` step and the freight cue tables, and fails on a position for a station-scoped id. Fix any use it flags. Verify `npm test -- <new test file>`.
- [ ] 3.3 Generate `stationShutdownSlam` with ElevenLabs per `docs/audio-assets.md`, add it to `src/audio/sounds/power.ts` with `scope: 'station'`, and record it in `CREDITS.md`. Play it with `powerDown` in `endCutscene1()`. Verify that the credits test passes, and in the browser (`freight_*` jump to the denied grille) that the blackout is loud from the grille.
- [ ] 3.4 Replace the fixed echo walls in `src/app/session.ts` with points derived from `freight_hall`'s world bounds, passed from the set piece. Verify with a test that builds `research_wing` and asserts every echo copy of a grid of cue points lies inside `freight_hall`.

## 4. Stalker sounds (D7)

- [ ] 4.1 Regenerate the prowl and bound concrete steps and the hand slam without ticks (`scripts/creatures-generate.ts`). Add `stalkerClawScrape` (3 takes). Lower `stalkerIdleBed` to about 1.15 and peak-limit it. Raise the step gain by about 3 dB. Rewrite `src/audio/creatureLoudness.json`. Verify by listening in the creature rig sandbox, and by `CREDITS.md` entries.
- [ ] 4.2 Play the claw scrape on some touchdowns (about 1 in 4 prowl, 1 in 3 bound, at most once per 1.2 s) from the freight step handler. Verify with a unit test of the scrape picker's rate limit.
- [ ] 4.3 Extend `src/audio/stalkerAudio.test.ts` to every `stalker*` id except `stalkerCatchRoar` (within 9 dB of the distract roar, peak ≤ −0.5 dB), with the idle bed at least 6 dB under the steps. Verify `npm test -- src/audio/stalkerAudio.test.ts`.

## 5. The seen test (D9)

- [ ] 5.1 Add `isSeenByPlayer(point, radius)`: camera frustum, unblocked eye ray, and lit by a light or the flashlight cone. Verify with unit tests for on-screen and lit, on-screen and dark, behind a rack, and in the flashlight beam.
- [ ] 5.2 Guard `hunter.reset()` and every non-cutscene instant placement with it: defer and path when the place is seen; restores before the first frame are exempt. Verify with a hunter test that a reset to a seen point does not move the model in one frame.

## 6. The Stalker stays, hunts the corridor and charges the gate (D8, D10)

- [ ] 6.1 Stop `onExitTrigger` from calling `setDormant(true)`. Add the `gate_charge` state, which paths to the grille in view or by the darker flank when unseen, slams the bars (lunge, grille shake, metal impact, shriek), then goes back to prowl. Verify with a hunter test of the state sequence, and in the browser by backing through the grille while watching and while not watching.
- [ ] 6.2 Add `freight_entry_hall` to the hunter's nav and catch area through the jammed doorway, keeping body-width planning. Make `freight_storage_enter` run once with load-only restore, so walking into the corridor no longer resets the hunter. Verify with tests: route into the corridor exists at 0.72 m width; `room:entered freight_entry_hall` during the hunt does not move the Stalker.
- [ ] 6.3 Update freight-storage tests that asserted dormancy on exit. Verify `npm test -- src/world/setpieces/setpieces.test.ts` plus the freight test files.

## 7. Integration

- [ ] 7.1 Run `npm run typecheck` and the touched test files. In the browser, play the `freight_*` jumps from arrival to exit and confirm each of the following, with screenshots for the PR:
  - the objectives at each step;
  - the marker at the gate after the Mezzanine;
  - the loud blackout;
  - the steps and the scrape;
  - the Stalker in the corridor;
  - the gate slam;
  - no pop-in.

## Workflow follow-up

- Archive the change and sync its specs (freight-storage, hud-wayfinding, audio-mix) after review.
