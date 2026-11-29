# Design

## Context

See `proposal.md` for motivation and scope. Investigation of `guard1` (`public/assets/models/crew/guard_1.glb`), `Humanoid`, `FootIkSolver`, `bodyModel.ts`, `heldProps.ts`, and `heldGrip.ts` revealed two stacked defect chains:

1. **Standing squat and hunch:** `FootIkSolver` defaults to `ANKLE_CLEARANCE = 0.065 m`, which matches the procedural reference skeleton (`skeleton.ts`) but sits 2.6 cm below `guard1`'s rest ankle (`0.091 m`). `Humanoid.solveIk` only passes a per-body `ankleHeight` for the blade creature, so `FootIkSolver` drives `guard1`'s ankles down into the floor, triggers `pelvisDrop = 0.044 m`, and bends both knees `26°–31°` while standing still. On top of that, `dock_guard_idle_wand` abducts `guard1`'s already-wide shoulders (`upperArm_R` at `x = 0.214 m`), and `dock_guard_wand_down` adds a `-38°` trunk hunch and `-42°` knee squat while pulling the wand tip back to `z = -0.22 m` (nearly a meter short of Ruiz at `arch_scan`, `1.15 m` away).
2. **Misaligned wand and flat open hand:** `guard_1.glb` contains a full 30-bone Mixamo finger rig, but `guard1` omits `handRig: true` in `src/data/body-models.json`. Moreover, all `*4` tip-end bones in `guard_1.glb` carry zero skin weight and identity inverse-bind matrices (`bindInv = (0, 0, 0)`), so simply enabling `handRig: true` causes `bodyModel.ts` to compute `segDir` toward the world origin and flip `curlAxis` 180° backwards on every distal phalanx (`*3`). Finally, `makeHeldWand()` ignores `GripFrame`, uses hardcoded `WAND_IN_HAND = (-0.03, -0.06, 0)` with zero rotation (projecting the wand out past the fingertips along `-Y`), and skips `solveHeldGrip`.

## Goals / Non-Goals

**Goals:**
- Remove `guard1`'s standing knee collapse by passing each body's actual rest ankle height to `FootIkSolver`.
- Enable `handRig: true` on `guard1` with a safe tip-bone check in `bodyModel.ts` so all phalanges curl inward.
- Reuse the existing `GripFrame` + `solveHeldGrip` architecture for `'wand'`, holding the handle across the palm with the paddle pointing past the thumb/index side.
- Re-author `dock_guard_idle_wand`, `wand_attend`, `dock_guard_wand_up`, and `dock_guard_wand_down` for upright posture and realistic scan reach.

**Non-Goals:**
- Rewriting `intro_shift_change.json`, `DockGuardRoutine`, or adding new mocap clips.
- Switching `dock_guard_idle_wand` onto `crew_m` mocap (which has a `-15°` chest slump on `guard1`; his authored idle with `idleLife` breathing stays cleaner and matches `dock-guard-routine` D1).
- Overhauling post-intro seated desk behavior beyond verifying `place_wand` still hands off cleanly onto `desk_wand`.

## Decisions

### D1. Derive upright human `ankleHeight` from prepared `jointOffsets`
In `Humanoid`, compute the body's rest ankle height at reference scale once from `this.geo.jointOffsets` (summing `pelvis.y + thigh.y + shin.y + foot.y`, averaged across L/R, falling back to `ANKLE_CLEARANCE` if invalid) and pass it as `ankleHeight` to `FootIkSolver.solve` (while `this.blade` keeps its explicit `blade.ankleHeight` override).

- *Why:* Procedural bodies sum to exactly `0.065 m` (`ANKLE_CLEARANCE`), so their behavior is unchanged, while imported bodies (`guard1` at `0.091 m`, etc.) keep their feet on the floor without artificial pelvis drop or knee collapse.
- *Alternative considered:* Hardcoding an override only for `guard1`. Rejected because the 2-line offset sum is simpler, requires no special-case model ID checks, and prevents the same bug on every other imported human.

### D2. Guard zero-bind fingertip end-bones in `bodyModel.ts`
When computing `nextPos` for `pf.phalanx === 3` in `prepareBodyModel`, validate `pf.tipBoneIdx` before using `posNorm(pf.tipBoneIdx)`: ignore any tip bone whose bind position is degenerate (e.g., `bind[tipBoneIdx]` has zero/near-zero translation when the parent phalanx is far from the origin, or `nextPos - cur` points backward relative to `prevDir` with `dot < 0.2`). Fall back to `prevDir` (already the path when `tipBoneIdx === null`).

- *Why:* Mixamo GLBs exported via Sketchfab frequently leave unweighted `*4` tip-end bones with identity inverse-bind matrices. Falling back to `prevDir` matches the existing non-tip-bone path and guarantees `curlAxis` points consistently across all three phalanges.
- *Alternative considered:* Using `bones[i].getWorldPosition()` instead of `boneInverses`. Rejected because `Poser` operates strictly in inverse-bind space across re-pose transforms; checking/falling back to `prevDir` is localized and zero-risk to already-working rigs.

### D3. Model the wand as a `SolvedItem` in `heldProps.ts` + `heldGrip.ts`
Extend `SolvedItem = 'mug' | 'pistol' | 'wand'` and give `'wand'` a `wandGripFrameFor` + `wandRotation` + `wandClearance`:
- **Grip placement & orientation:** Start from `gripFrameFor(handBones, HELD_GRIP_RADIUS.wand)` (with a matching canonical fallback `WAND_IN_HAND` oriented along `-Z` instead of `-Y` for rigs without finger bones). Orient the wand's grip axis along `frame.up` (the knuckle row, toward thumb/index) with the paddle extending toward `+up` (forward past thumb/index, optionally pitched slightly forward ~15–20° in the palm plane if natural for sweeping) and the flat paddle face aligned parallel to the palm/forearm plane so sweeping across a torso presents the wide sensor face.
- **Geometry origin:** Keep `makeWandGeometry()` compatible with `desk_wand` (`src/world/kit/props.ts#L149`) or adjust `desk_wand`'s local placement to match the updated wand local frame so the resting desk wand still lies flat on the desktop.
- **Finger wrap:** Define `wandClearance(p)` from the wand's handle cylinder (`r = 0.019 m`) + neck + paddle box, with `turnHandle: false`, so `solveHeldGrip` closes all four fingers and an opposing thumb cleanly around the handle and `Humanoid` feeds `this.solvedGrips.wand` into `handPhysics.update` (`heldGripR`) instead of the legacy `heldRadiusR`.

- *Why:* Reuses the battle-tested `solveHeldGrip` path already verified for mugs and pistols, guarantees zero clipping and clean thumb opposition on `guard1`, and keeps `handPhysics.ts` free of wand-specific hacks.
- *Alternative considered:* Tweaking `WAND_IN_HAND` Euler angles + keeping `heldRadiusR`. Rejected because `guard1`'s fingers wouldn't adapt to his actual knuckle offsets and thumb opposition wouldn't be guaranteed.

### D4. Re-author upright guard poses tuned to the new wand orientation
Adjust `dock_guard_idle_wand`, `dock_guard_wand_up`, and `dock_guard_wand_down` in `src/data/cast/dock_guard/poses.json` (plus shared `wand_attend` in `src/data/poses/work.json`):
- `dock_guard_idle_wand`: Upright trunk (`spine`/`chest` near `0°`), shoulders relaxed without outward flare, right arm hanging naturally by the thigh (preserving `guardHandY < otherHandY - 0.08` for `motionProfiles.test.ts`), left arm tucked comfortably near the hip, planted right leg nearly straight and left knee softly unlocked (small pelvis shift, no deep crouch).
- `wand_attend`: Upright attentive posture shifting weight slightly toward the arch with the wand raised modestly to ready position.
- `dock_guard_wand_up` & `dock_guard_wand_down`: Keep the trunk upright to modestly inclined (`<= 12–15°` total forward bend in `wand_down`, knees `<= 15–20°`), keep the left arm natural at the hip/side, and angle the right shoulder/elbow/wrist so the across-palm wand paddle sweeps smoothly from Ruiz's upper torso down toward her lower side/leg in front of the guard rather than pulling back beside his knee.

## Risks / Trade-offs

- **Passing `restAnkleY` to `FootIkSolver` for all imported humans could shift standing height slightly on other cast members** → Verify existing posture/foot-IK/motion tests (`src/actors/mocapPosture.test.ts`, `src/actors/motionProfiles.test.ts`, `src/actors/placedPoses.test.ts`, `src/ai/dockGuardRoutine.test.ts`) to confirm no regressions; procedural bodies remain bit-for-bit identical (`0.065 m`).
- **Changing wand local orientation/origin affects `desk_wand` (`src/world/kit/props.ts`)** → Update `desk_wand` rotation/offset alongside `makeHeldWand` and verify the desktop placement and `place_wand` transfer in `dockGuardRoutine.test.ts` and the browser.
- **Enabling `handRig: true` on `guard1` adds 30 finger bones to his skeleton** → Only one `guard1` instance exists in `slice01`, so runtime cost is negligible; verify `crewBodies.test.ts` and `heldGrip.test.ts` pass on `guard1`.
