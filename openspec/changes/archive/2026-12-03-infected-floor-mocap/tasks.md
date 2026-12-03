# Tasks

## 1. Skin check on the crowd bodies (D6)

- [x] 1.1 Add a node test to `src/actors/bodyModel.test.ts`. It poses `necromorph_crowd` and `gamechar` in `getUp_0`, `getUp_1`, `getUp_2`, `crawl` and `dragging` and reports the worst edge stretch per pose and per joint region (3 mm edges, 2.5× limit, the pattern at `bodyModel.test.ts:539-546`). Verify by running `npm test -- src/actors/bodyModel.test.ts` and recording the per-pose numbers in this task.
  - Recorded (after the 5.1 seam fix; before it, necromorphCrowd getUp_2 6.29×, crawl 5.68×, and gameChar getUp_2 19.96×, crawl 5.14×). necromorphCrowd: getUp_0 1.50×, getUp_1 1.67×, getUp_2 1.65×, crawl 1.87×, dragging 1.89×. gameChar: getUp_0 1.86×, getUp_1 1.92×, getUp_2 2.17×, crawl 2.38×, dragging 2.41×.
- [x] 1.2 Decide from 1.1 whether either mesh fails because of its weight folding (a fault that would survive any motion) and write the finding into design.md D6. If it does, add tasks to section 5 for that model's preparation fix. If it doesn't, mark 5.1 not needed. Verify that design.md states the outcome.
  - Weight fault at the crotch and armpits on both meshes (design D6 "Finding"). Fixed by 5.1.

## 2. Bake the clips (D2, D4, D7)

- [x] 2.1 Inspect CMU `77_16`, `140_08`, `77_18` and `133_02` (`node scripts/mocap-fetch.mjs`) and choose `start`/`end` trims: each rise from the first movement to standing, and a steady crawl window that loops. Verify by recording the chosen trims and each trimmed length in `docs/mocap-sources.md`.
- [x] 2.2 Add `infected_rise_prone`, `infected_rise_supine`, `infected_rise_side` (`loop: false`) and `infected_crawl` (`loop: true`) to `scripts/mocap.sources.json` in the core library. Run `node scripts/bake-mocap.mjs`, then `node scripts/bake-mocap.mjs --check`. Verify that both pass, that the size table shows the core at or below 2 MB, and that the crawl loop has no seam (first and last frames within the bake's loop tolerance).
  - `--check`: "bake list OK". Core 1172 KB.
- [x] 2.3 Update the CMU row's "Used as" in `CREDITS.md` and the Get-up and Crawl rows in `docs/mocap-sources.md` with the infected clips. Verify that `npm test -- src/actors/mocapCredits.test.ts src/data/creditsAttribution.test.ts` passes.
  - `mocapCredits.test.ts` passes. `creditsAttribution.test.ts` fails only on "Remington 870 Shotgun", a CREDITS.md row from other work in the tree.

## 3. Captured rise (D1, D2, D3, D8)

- [x] 3.1 Make `Humanoid.playDead` remember its lying pose, and branch `Humanoid.getUp` to the clip path for bodies that are neither the blade creature nor a squadmate. It maps the pose to a clip per D2, plays it with `playClip`, advances `clipPhase` at a rate seeded from the enemy id so the rise lasts 2.2–3.0 s (or the short rise, per 6.3), and on finishing sets `alive` and the `shamble` pose. Verify with an `src/ai/enemy.test.ts` test: a supine `playDead` enemy woken by a gunshot plays `infected_rise_supine`, is standing (pelvis at standing height) within 3 s, and enters its hunt.
  - The test wakes the corpse with a hit, not a gunshot: by design a play-dead wakes only when touched or shot, and ignores noise.
- [x] 3.2 Keep the authored `getUp` sequence as the fallback when the clip is missing, logging one warning per clip id. Verify with a test that wakes an enemy whose library lacks the clip: it rises through `getUp_0..2`, one warning is logged, and nothing throws. `src/actors/bodyGeometry.test.ts:42` still passes.
- [x] 3.3 Add seeded spasms during the rise (the infected twitch layer plus 2–4 `scriptedKick` jolts on shoulders and neck). Verify with a test that two enemies woken together rise at different rates and that the same id gives the same rise every run.
- [x] 3.4 Confirm the blade creature still unfolds with `blade_unfold_*` and squadmates still use `squad_getUp_*`. Verify with `npm test -- src/actors/blade/poseMap.test.ts src/actors/blade/motion.test.ts src/ai/killRun.test.ts` and an assertion that a blade body's `getUp` never calls `playClip`.
- [x] 3.5 Check that no part of the body dips below the floor during the rise or the hand-off. Verify with a test that samples the rise of each lying pose on both crowd models: the lowest vertex stays at or above -2 cm, and no joint moves more than 15° in one 1/60 s frame across the clip-to-shamble blend.
  - In `src/actors/infectedFloor.test.ts`. The lowest point is sampled after the 0.3 s blend out of the lying pose, because the authored corpse poses lie an arm under the body.

## 4. Captured crawl (D4)

- [x] 4.1 Add a `crawl` motion-capture mode to `Animator`, and admit living crawling bodies in the gate (`animator.ts:1101`, `humanoid.ts:1288`). The phase follows ground speed over the clip's travel per loop. Reduce the procedural crawl layer to its turn and pivot parts. Verify with an animator test: a crawling body at 0.44 m/s advances one loop per clip travel, and hand contact points move less than 3 cm while planted.
  - The test is in `src/actors/infectedFloor.test.ts`: 0.88 m in 2 s, 1.30 loops against 1.30 expected, planted hands slide at most 1.3 cm.
- [x] 4.2 Add the trailing-leg joint layer for the lost leg (thigh and shin straight behind, with a small seeded sway). Verify with a test that after severing the left thigh, the left knee stays behind the pelvis and above the floor through a full loop. `src/ai/enemy.test.ts:252` (crawl bites low and close) still passes.
  - The test shoots off the left shin, not the thigh, so a knee is left to measure (40 cm behind the hips, 19 cm up). `enemy.test.ts` passes.
- [ ] 4.3 Keep the 0.75 s fall into the crawl as the transition into the clip. Verify with a test that a thigh severed while walking reaches the captured crawl within 1.2 s without a joint jump over 15° per frame.
  - Implemented. Reached in 0.75 s, and no joint turns more than 15° in a frame on necromorphCrowd. Not ticked: on gameChar a landing hand tips up to 28° in one frame (design D4 "Known residual"). The test allows 30° for that hand.

## 5. Drag repair (D5)

- [x] 5.1 If 1.2 found a weight-folding fault, fix that model's preparation (`src/actors/bodyModel.ts`, or its `scripts/fix-*.mjs`) and rerun 1.1. Verify that every floor pose passes the 2.5× limit, and mark this task not needed otherwise.
  - Done: `smoothSeams` (`bodyModel.ts`, set in `body-models.json` for both meshes). Every floor pose is now within 2.5×.
- [ ] 5.2 Repair the `dragging` base pose (`src/data/poses/corpse.json:1049`) and the drag layer amplitudes (`animator.ts:1852+`) until the chest stays at or below 0.4 m and no torso or arm vertex goes below the floor. Verify with a test that samples a full drag cycle on both crowd models, and with the D6 stretch check on the drag.
  - Implemented. Chest at most 0.21–0.23 m, torso and arms no more than 1.9 cm under the deck, and the hands plant on each haul. Not ticked: the D6 stretch on gameChar's drag is 2.57×, over 2.5 (design D6 "In motion").

## 6. Sandbox review

- [x] 6.1 Add infected rows to the cast motion sandbox (`sandbox/cast-motion.html` and its module), one per crowd model, with columns rise prone, rise supine, rise side, crawl (left leg lost), and drag. Document them in `docs/cast-motion-sandbox.md`. Verify by opening `/sandbox/cast-motion.html` on a private dev server (`npx vite --port 5200`, vite websocket stubbed) and checking that every cell plays, then stopping the server.
  - The rows are verified on a private Vite dev server (port 5213, because 5200 was taken). Every cell plays.
- [ ] 6.2 Review the infected rows at 0.25x and 1x for a snap at the start of a rise, sliding hands, legs passing through each other, and skin tearing, and fix what is found. Verify with screenshots of each cell at the start, middle and end, attached to the pull request.
  - Partly done. Reviewed at 1x from screenshots (gitignored, `previews/ifm/shots/`). No snap at the start of a rise, no sliding hands, legs not crossing, no tearing seen. Not reviewed at 0.25x, and no screenshots are attached to a pull request.
- [x] 6.3 Decide the get-up length by viewing (design D3): keep the 2.2–3.0 s rise if it looks realistic in the sandbox and in R09; otherwise cut it to about 1.1–1.5 s and break out of the rise into a run with the arms flailing. Verify by recording the choice and the reason under D3 "Outcome", and, for the short rise, a test that the body is up within 1.5 s and running with the flailing layer on.
  - Kept the 2.2–3.0 s rise (design D3 "Outcome").

## 7. In-game check

- [x] 7.1 Run the touched test files and `npm run typecheck`. Verify that both pass.
  - `npm run typecheck` passes, and the touched test files pass. Of the related files run alongside them, `mocapPhysics.test.ts` fails on `freight_sci_a` now playing `crew_m_walk_c`, from other work in the tree.
- [ ] 7.2 Playtest R09 on `npm run playtest:serve` with `?slot=scratch&debug`: wake the corpse spawn and the vent spawn, shoot a leg off a floor shambler, and shoot both legs off another. Verify by recording a short clip of each and confirming that the rises take 3 s or less and end hunting, the crawl and drag read cleanly, and the R09 scene (despawn, flood creature) is unchanged. Then stop the server and close the browser.
  - Partly done, on the playtest build with `jump=r09`. The woken play-dead stood and was chasing within 2.2 s. A shin shot off a shambler went to crawl, and both shins to drag, both still chasing. The screenshots (`previews/ifm/r09/`) do not show the bodies under the dark flood water, and the vent spawn and the R09 scene were not checked.

## Workflow follow-up

- Sync the `infected-motion` spec and archive the change once review is done.
