# Tasks

## 1. Reproduce the reported pose — Codex

- [x] 1.1 Capture Giles from above and both sides in a private Episode 1 scratch playtest at `jump=r06` before approaching the panel. Check that the lowered pose matches the report. Use `jump=r06_entry` for extra approach time if needed.
- [x] 1.2 Confirm the handoff for groups 2 and 3 against `Humanoid.update` and `ik.ts`. Record the existing prop coordinate frame, the live pose and action flags, and the helper's inputs in the implementation notes. Check that neither parallel group needs to edit `humanoid.ts`.

## 2. Right-hand fit — Codex

Run alongside group 3 after group 1. Own `squadPistol.ts`, `heldGrip.ts` and the related prop tests under `src/actors/`.

- [x] 2.1 Add a regression check comparing the proxy and loaded mesh in the same frame along the solved index chain on the prepared Giles rig. Demonstrate that the current gap fails the bound, using skin thickness and clearance as the basis for the bound. Keep visual judgments and specific pose angles out of the test.
- [x] 2.2 Refine the local surface and cached finger fit per D1. Verify the geometric bound, existing penetration limit and unchanged marker transforms with `npm test -- src/actors/squadPistol.test.ts src/actors/heldProps.test.ts`. Check that the solve still works before the model loads.
- [x] 2.3 Review the detailed Giles aim loop in `/sandbox/cast-motion.html` from above and both sides. Confirm the rendered fingertip follows the silhouette and the other fingers stay seated. Compare the mug and wand poses for regressions.

## 3. Left-arm contact and release — Opus 5.5 High

Work from D2 and D3 in `src/actors/pistolSupport.ts` and `src/actors/pistolSupport.test.ts` only. Return the helper signature, test result and any remaining visual concerns to Codex. Leave the shared update loop and browser sessions to group 4.

- [x] 3.1 Implement contact eligibility and blend state for lowered and raised poses, including the cast override. Test transitions, reload, explicit hand targets, injury, hidden items, resets and unrelated characters with `npm test -- src/actors/pistolSupport.test.ts`.
- [x] 3.2 Implement the left-arm correction with the existing two-bone solver, local palm target and stable elbow fallback. In the same focused test file, move the parent between frames and verify current-frame transforms, finite results at the reach limit, no writes at zero weight and an untouched right-hand hierarchy.

## 4. Integration and visual review — Codex

Start after groups 2 and 3. Own `src/actors/humanoid.ts`, any localized hand-shape adjustments, Giles's pose file and the review documentation.

- [x] 4.1 Integrate the helper after the final right-arm correction. Verify target tracking and release with the moving target and reload control in `/sandbox/squad-sidearms.html`. Check a staged Giles grab in `/sandbox/squad-hits.html` for interference and stale contact on recovery.
- [x] 4.2 Compare the group 1 views with a fresh Episode 1 `jump=r06` build. Review idle, movement, panel work and return to carry. Tune only the remaining wrist or finger issues in Giles's lowered pose or scoped hand shape. Confirm both hands stay together without a visible gap, clipping or a snap.
- [x] 4.3 Update `docs/cast-motion-sandbox.md` with the lowered and raised review routes and the expected handoff to reload. Verify the documented routes and check that Okafor stays unarmed in game.
- [x] 4.4 Run `npm run typecheck` and `npm test -- src/actors/squadPistol.test.ts src/actors/heldProps.test.ts src/actors/pistolSupport.test.ts src/actors/handPhysics.test.ts src/ai/squad.test.ts` plus any other edited test files. Report results alongside the before and after views.
