# Proposal

## Why

In the Docking Ring shift-change intro, the dock security guard looks hunched like an ape and his handheld metal detector floats misaligned against a flat open hand. Fixing his standing foot-IK squat, enabling his hand rig, gripping the wand realistically across his palm, and cleaning up his checkpoint poses makes the intro read cleanly without heavy rework on a one-scene NPC.

## What Changes

- **Match Foot IK ankle clearance to each body's actual skeleton.** Derive each upright human body's rest ankle height from its prepared joint offsets instead of forcing imported models down to the procedural `0.065 m` clearance, eliminating `guard1`'s 4.4 cm standing pelvis drop and 26°–31° knee squat.
- **Enable the `guard1` finger rig safely.** Turn on `handRig: true` for `guard1` and guard `prepareBodyModel` against degenerate zero-bind fingertip end-bones (`*4` bones with identity inverse bind matrices) so distal phalanges curl inward rather than flipping 180° backwards.
- **Fit the scanning wand to the hand's real grip frame.** Place the held wand across the right palm (grip along the knuckle row, paddle extending forward past the thumb and index) using a rig-adaptive `GripFrame` and solved finger/thumb wrap (`solveHeldGrip`), matching the mug and pistol grip pipeline.
- **Re-author upright checkpoint poses for the guard.** Update `dock_guard_idle_wand`, `wand_attend`, `dock_guard_wand_up`, and `dock_guard_wand_down` so the guard stands upright with relaxed shoulders (no wide arm flare, no -38° forward hunch or -42° crouch) and sweeps the wand realistically near Ruiz during her scan.
- **Out of scope:** New mocap captures, sequence rewrites, or broader post-intro guard behavior (the guard is only featured in the intro).

## Capabilities

### New Capabilities

### Modified Capabilities
- `dock-checkpoint`: The dock guard stands upright at post without knee collapse and performs an upright, natural wand sweep that reaches near the person being scanned rather than crouching deeply.
- `held-props`: The held scanning wand sits in the character's palm grip frame with the paddle extending forward past the thumb/index and, on finger-rigged bodies, fingers and thumb wrap the handle without clipping.

## Impact

- Code: `src/actors/humanoid.ts` (rest ankle height for `FootIkSolver`, wand solved grip), `src/actors/bodyModel.ts` (degenerate tip-bone guard when computing finger curl axes), `src/actors/heldProps.ts` (wand `GripFrame` and orientation), `src/actors/heldGrip.ts` (add `'wand'` to `SolvedItem` and `HELD_SHAPES`).
- Data: `src/data/body-models.json` (`handRig: true` on `guard1`), `src/data/cast/dock_guard/poses.json` and `src/data/poses/work.json` (upright guard poses tuned for the new wand grip).
- Tests: `src/actors/heldProps.test.ts`, `src/actors/heldGrip.test.ts`, `src/actors/handPhysics.test.ts`, `src/actors/motionProfiles.test.ts`, `src/actors/crewBodies.test.ts`, `src/ai/dockGuardRoutine.test.ts`.
