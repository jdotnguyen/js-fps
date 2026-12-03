# Tasks

Suggested model and effort per group (rigs and animation are Opus, high; data and docs are Sonnet):

| Group | Model, effort |
|---|---|
| 1, 2, 4 | Opus, high |
| 3 | Opus, high |
| 5 | Sonnet, medium |
| 6 | Opus, medium |

## 1. Living stand, search and head snap (creature-motion; D1, D4)

- [x] 1.1 Add the living-stand idle layer to `HybridGait`'s `standing` (breathing on `spine`/`neck`, head drift, a listen turn every 3–6 s toward `listen_cock_l/r`, a 0.2 s fade on mode change). Verify with `hybridGait.test.ts`: the scenarios "Standing after a sweep" and "Listening turns" (joint motion in every 1 s window, feet within 2 cm, root height within 5 mm), and that the existing "still while standing" scenario keeps passing.
- [x] 1.2 Add `search(point, radius, seconds)`: short prowl legs around the point, with a head-down probe sequence (new poses `sniff_low_l`, `sniff_low_r` in `src/data/creatures/stalker/poses.json`) at each stop. Verify with a test for "Searching a thrown object's landing point" (stays in radius, at least two stops, never still for more than 1.2 s).
- [x] 1.3 Add `snap(point)` (look target, weight 1, 0.12 s blend, tremble burst) and the `snap` and `search` cues. Verify with tests for "Glass breaks behind its shoulder" (reached within 0.2 s, feet unmoved) and the cue scenario.
- [x] 1.4 Switch `FreightHunter.search()` to the new `search` around its focus point, and its post-sweep wait to the living stand. Verify with `freightHunter.test.ts`: after a sweep the Stalker is never motionless for more than 1.2 s during its search time. No freight level data changes.

## 2. Charge, lunge, scripted moves and impact reports (creature-motion; D2, D3, D9)

- [x] 2.1 Add the `charge` mode on the bound's engine with bipedal offsets, a new `charge_run` pose and an arm-pump layer. Verify with tests for "Charging down an aisle" (head at 85% or more of standing height, no hand contact, foot reports, drift under 3 cm) and "The bound is still available".
- [x] 2.2 Add the `move` mode: timed 3D marks, a Catmull-Rom root path, a per-mark yaw, an optional sequence, and hand or foot `contacts` (fixed or followed points), with foot stepping suspended while foot contacts hold. Verify with tests for "Back-pedal drag" (marks within 0.1 m on time, held hand within 5 cm, feet slide under 3 cm) and "Haul up into a chute" (root rises, joints in limits), plus a no-jump check (under 0.3 m per frame).
- [x] 2.3 Author the Stalker poses and sequences the moves use: `lunge_reach`, `strike_r`, `strike` (sequence), `pin_hold`, `grab_low_r`, `drag_backpedal`, `haul_reach_up`, `haul_pull`, `shoulder_brace`, `shoulder_hit`. Build `lunge(point)` and `shoulderCharge(target)` as move wrappers that report the blow or impact once. Verify with tests for "Lunge from a stand-off" (hand within 0.25 m by 0.5 s, one strike report) and "Shoulder-charge into an object" (within 0.15 m at impact time), and that pose data loads with every joint in its limits.
- [x] 2.4 Report hard collisions from `FreightHunter`'s push-out (`onImpact` with point, normal, speed and surface, over 2 m/s and over 5 cm, 0.25 s per collider). Add optional `id` and `surface` to `Aabb` (D9), filled from each solid's material tag when the level builds its colliders. Verify with `freightHunter.test.ts` for "Clipping a rack while charging" and "A slow brush".
- [x] 2.5 Add the `charge`, `lunge` and `strike` cues and update `FreightHunter` to charge on investigations longer than 4 m. Verify with the cue scenario test and the existing freight hunter tests.

## 3. The Stalker as a kill attacker (infection-kills, creature-rig; D5, D6, D7, D8)

- [x] 3.1 Before any change, run the existing kill tests (`npm test -- src/ai/npcKills.test.ts` and the R08 and Lab B kill tests found beside it) and record the passing baseline.
- [x] 3.2 Extract the `KillAttacker` interface from `npcKills.ts`'s attacker use, type `KillWorld.find` with it, and make `NpcActor` satisfy it unchanged. Verify `npm run typecheck` and that the 3.1 tests still pass ("R08 is unchanged").
- [x] 3.3 Add `killJoints` to `src/data/creatures/stalker/creature.json`, validated against the rig, and fail loading on an unknown joint. Verify with tests for "The Stalker's claw" and "Unknown joint in the map".
- [x] 3.4 Implement `StalkerAttacker` (`src/actors/creature/stalkerAttacker.ts`) per the D5 table, plus the `busy` hand-off with `FreightHunter` (D8). Verify with unit tests for "The Stalker takes hold" (no snap over 0.3 m, in-reach start), "An ankle drag" (ankle within 0.1 m of the claw), "Pinned on the floor" (within 0.25 m, blood within 0.4 m), "Missing attacker model" (warning, end state), and a hunter test for a kill starting mid-investigation.
- [x] 3.5 Add `orient` to `NOTICED_KINDS` (target, hold, `turnBody`) through the existing notice timing. Reject Stalker kill data naming unknown Stalker poses or sequences. Verify with tests for "Glass falls behind the victim" and the modified "Fixed beat clock" scenario run with `orient`.
- [x] 3.6 Let non-R08 `mauled` styles play their own listed beats (the modified "Mauled kill beats play in order"). Verify with a test for "Another mauled style" over a test-only style in the shared test data, not in an episode folder.

## 4. Sandbox (creature-rig)

- [x] 4.1 Add Stand, Search, Head Snap, Charge, Lunge & Strike, Drag, Haul and Shoulder-Charge controls to `/sandbox/creature-rig.html?creature=stalker`, each runnable beside the reference figure. Verify by opening it on a private dev server (`npx vite --port 5200` per AGENTS.md Shared Machine, Vite's WebSocket stubbed) and running each control in Dark Storage lighting with no console errors.
- [x] 4.2 Add a kill preview that plays any Stalker `mauled` style on a stand-in crew body (`botanist1`), with pause, frame-step and 0.25x–1x speed, and shows the hold distance every frame. Verify with the "Previewing a Stalker kill" scenario, using a test-only drag-and-pin style.
- [x] 4.3 Tune the claw grip offset, `charge_run` and the new poses by eye in the sandbox, then update the sandbox doc (`docs/creature-rig.md`, or the doc the sandbox already cites) with the new controls. Verify the doc's listed controls match the page.

## 5. Victim motion capture (mocap-library; D10, D11)

- [x] 5.1 Audition the CMU takes from design.md's table (crawl `111_03`, `133_01`/`133_02`; creep `17_03`, `77_29`–`77_32`; creep-and-freeze `77_34`; backward `69_34`–`69_41`, `76_09`, `76_11`; stumble `22_12`; on the back `77_18`, `139_18`, `140_08`) in the cast motion sandbox (`docs/cast-motion-sandbox.md`), after `node scripts/mocap-fetch.mjs`. Pick one take and a time range per need. Verify by recording the picks, and whether a belly crawl exists, in `docs/mocap-sources.md`'s "What each source has" table.
- [x] 5.2 Add cast looks `freight_sci_a` (`botanist1`) and `freight_sci_b` (`botanist2`), each with `body.json` and `motion.json`, listed in `src/data/bodyModelFiles.ts`/`src/data/motionFiles.ts` as required. Verify the data loads (`npm test -- src/data/`) and neither look uses a restore50 or SidewalkNZ model. (`freight_sci_b` was later removed with the fan-pool kill, `ep02-freight-storage` design 16.)
- [x] 5.3 Add the picked clips to `scripts/mocap.sources.json` with `pack` set to the look that plays them, then run `node scripts/bake-mocap.mjs` and `node scripts/bake-mocap.mjs --check`. Verify the new packs are written, the core library stays at or under 2 MB, and `castMotionCoverage.test.ts` passes.
- [x] 5.4 Author the dragged-on-back clawing arm poses for `freight_sci_a` (D11) in its `poses.json`, listed in `src/data/poseFiles.ts`. Verify in the cast motion sandbox that they load with no pose name clash.

## 6. Integration check

- [x] 6.1 Run a test-only Stalker kill end to end in the sandbox kill preview: the Stalker charges in, lunges, grips an ankle, drags 5 m with `freight_sci_a` playing the crawl then the flail layer, pins, and the beat ends. Verify the hold distance never exceeds 0.25 m, and that `npm run typecheck`, `npm run build` and the test files touched in groups 1–5 pass.

## Workflow follow-up

- `ep02-freight-storage` then authors the Cutscene 1 ankle-drag kill and the fan-pool blind kill on these systems, and uses the impact report for sparks and sound.
- Sync and archive this change after review.
