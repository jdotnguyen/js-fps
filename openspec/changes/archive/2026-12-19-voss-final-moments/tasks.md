# Tasks

## 1. Record the original performance

- [x] 1.1 Add **Voss's Final Moments** to `docs/PLAYTEST.md`. On a private `npm run playtest:serve -- ep01` scratch copy with `&jump=drop`, verify the normal 80° FOV views from the aisle (7.10, 19.55), centre (8.10, 20.02) and sides (6.84, 21.08) and (8.83, 20.43) at standing height. Record the visible cart, last step, palms and face in this change's `playtest.md`.
- [x] 1.2 Save a baseline clip with sound and a cue log relative to `kill:panic`. Compare the live beat, step, prop, palm, print, sound, score, light and dialogue cues with the original schedule in `grownInside` and `drop.json`. Include the transition through still and creature. Record the baseline revision and any concurrent gallery edits. Stop the private server and rebuild after edits.

## 2. From the bench to the pane

- [x] 2.1 Shape the Voss-only hurt walk through the existing gags, rail catch, push and loss of support (design D2). Preserve the step contacts and timing. Follow `docs/mocap-sources.md` for any bake changes, document the recipe there and inspect the output for unrelated changes. Run `npm test -- scripts/rotateJoints.test.ts` and any touched bake tests.
- [x] 2.2 Continue the last step through the end of the clip. Author matching low arrival poses in Voss's cast data and the panic and glass tracks. Inspect Voss's joints and pose transitions in the cast motion sandbox, then verify the actual route in **Voss's Final Moments** at normal and quarter speed. Check the stomach hold, rail contact, clear gurney, stagger, planted foot and absence of a sudden stand or early hand contact. Compare step sounds with the baseline.
- [x] 2.3 Record the aisle and side comparisons in `playtest.md`. Run `npm test -- ep01 src/ai/killRoute.test.ts src/ai/killRun.test.ts` for route and clock behaviour. Check the approach in `jump=drop` with physics on and off.

## 3. Give the strikes weight

- [x] 3.1 Add validated opt-in support for retaining foot plants during a stationary kill beat and limiting procedural movement of loaded limbs (D3 and D4). Cover default behaviour, invalid options, preservation of a loaded foot, no duplicate footsteps and cleanup on exit, skip and reset in focused tests beside the affected modules. Run those files plus `npm test -- ep01 src/ai/npcKills.test.ts src/actors/animator.test.ts`.
- [x] 3.2 Author four Voss-specific efforts and recoveries against the existing touch windows. Check **Voss's Final Moments** from both sides at quarter speed for palm orientation, fingers, elbow compression, supporting feet, and alignment of each landing with its wet print, sound and score. Verify no hand crosses the pane. Run `npm test -- ep01 src/ai/labBSealed.test.ts src/ai/labBRun.test.ts`.
- [x] 3.3 Carry the gaze towards Okafor through the failed breath, soft knees, shoulder spasm and release into the original arch. Review the poses with hand detail on and off in the cast motion sandbox. In **Voss's Final Moments**, watch from centre at normal speed, then block Okafor at (9.04, 20.93) and repeat muted. Record whether the catch, appeal, panic and exhaustion are distinguishable and her last effort to look at him remains visible. Document the checks and results in `docs/PLAYTEST.md` and `playtest.md`.

## 4. Verify the complete drop

- [x] 4.1 Compare the original and revised authored schedules and same-rate live logs from **Voss's Final Moments**. Reject any shifted cue, extra impact or changed duration. Compare 30 and 144 fps runs against the same deadlines, allowing only frame sampling differences. Include a late squad, missing scream and a pause during the hold. Keep matched clips with sound and record results in `playtest.md`.
- [x] 4.2 Watch through the arch, chest reveal, backward fall, creature blows, blackout and pistol draw at `jump=drop`. Check free look, pre-drop replay and silent `cp_drop` restore. Check Priya's separate glass kill at `jump=r08_attack` for changes to shared behaviour. Run `npm test -- ep01 src/script/quiet.test.ts` and record results.
- [x] 4.3 Run all touched test files, `npm run smoke:sandboxes -- --only cast-motion`, `npm run typecheck` and `openspec validate voss-final-moments --strict`. Record results, close the browser and stop the private server with `npm run playtest:serve -- stop <port>`.
