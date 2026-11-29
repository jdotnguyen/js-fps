# Tasks

## 1. Foot IK Ankle Height

- [x] 1.1 Compute each body's reference rest ankle height from `this.geo.jointOffsets` in `src/actors/humanoid.ts` and pass it as `ankleHeight` to `FootIkSolver.solve` (preserving `this.blade.ankleHeight` for the blade creature and `ANKLE_CLEARANCE` fallback), and add/update a unit test confirming `guard1` standing in `idle_wand` keeps `pelvisDrop` near 0 and planted knee bend under 15° (`npm test -- src/actors/motionProfiles.test.ts src/actors/mocapPosture.test.ts`).

## 2. Guard Finger Rig & Distal Curl Guard

- [x] 2.1 Guard `prepareBodyModel` in `src/actors/bodyModel.ts` against degenerate zero-bind `*4` tip bones when computing distal phalanx (`phalanx === 3`) `segDir` / `curlAxis` (falling back to `prevDir` when `tipBoneIdx` is at the origin or points backward), enable `"handRig": true` on `guard1` in `src/data/body-models.json`, and add a unit test in `src/actors/crewBodies.test.ts` verifying `guard1` builds 30 finger bones with inward-aligned `curlAxis` on all distal phalanges (`npm test -- src/actors/crewBodies.test.ts src/actors/bodyModel.test.ts`).

## 3. Wand Grip Frame & Solved Finger Wrap

- [x] 3.1 Update `src/actors/heldProps.ts` (`WAND_IN_HAND`, `wandGripFrameFor`, `wandRotation`, `makeHeldWand`, `makeHeld`), `src/actors/heldGrip.ts` (add `'wand'` to `SolvedItem`, `wandClearance`, and `HELD_SHAPES`), and `src/actors/humanoid.ts` (solve and feed `solvedGrips.wand` into `handPhysics.update`) so the wand handle sits across the right palm along the knuckle row with the paddle extending forward past the thumb/index side and fingers/thumb wrapping cleanly; keep `desk_wand` in `src/world/kit/props.ts` lying flat on the desk, and add grip-wrap assertions for `guard1` in `src/actors/heldGrip.test.ts` and `src/actors/heldProps.test.ts` (`npm test -- src/actors/heldProps.test.ts src/actors/heldGrip.test.ts src/actors/handPhysics.test.ts`).

## 4. Upright Guard Poses & Scan Sweep

- [x] 4.1 Re-author `dock_guard_idle_wand`, `dock_guard_wand_up`, and `dock_guard_wand_down` in `src/data/cast/dock_guard/poses.json` and `wand_attend` in `src/data/poses/work.json` so `guard1` stands upright with relaxed arms tucked naturally, keeps low carry height at rest, and performs an upright-to-modest-bend scan sweep whose paddle extends forward toward Ruiz at `arch_scan`; verify with `npm test -- src/actors/placedPoses.test.ts src/actors/motionProfiles.test.ts src/ai/dockGuardRoutine.test.ts`.

## 5. Integration & Browser Verification

- [x] 5.1 Run `npm run typecheck` and affected tests (`npm test -- src/actors/crewBodies.test.ts src/actors/heldProps.test.ts src/actors/heldGrip.test.ts src/actors/handPhysics.test.ts src/actors/motionProfiles.test.ts src/actors/placedPoses.test.ts src/ai/dockGuardRoutine.test.ts src/world/dockCheckpoint.test.ts`) and verify all pass.
- [x] 5.2 Inspect the dock guard in a private browser session (`npm run playtest:serve` or cast-motion sandbox) from Jay's intro viewpoint (`post_front`) across `idle_wand`, `wand_attend`, Ruiz's `wand_up` -> `wand_down` sweep, and the `place_wand` desk handoff to confirm upright posture, aligned palm/finger wand grip, and clean desktop transfer, then stop the private server.
