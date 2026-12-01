# Design

## Context

See `proposal.md` (Why) for motivation. Inspecting `public/assets/models/infected/rusher.glb` (*"Zombie Monster Walk"* by `LostBoyz2078`, `CC-BY-NC-4.0`, 1 skinned mesh, 22,044 triangles, 59 bones) and the existing `CreatureRig` pipeline (`src/actors/creature/`, `src/data/types/creatures.ts`) established:

- **Anatomy in `rusher.glb`**:
  - Long sprinter legs: `Bone_SM_Thigh_L/R` -> `Bone_SM_Calf_L/R` (52.5 cm) -> `Bone_SM_Ankle_L/R` (49.7 cm) -> `Bone_SM_Toes_L/R` (16.4 cm). These are 2-segment legs (3 IK joints), unlike the Juggernaut's 3-segment digitigrade legs (4 IK joints + `hock`).
  - Strongly asymmetric arms: left arm is ~50 cm (`28.55 + 21.6 cm`) with 4 articulated claw fingers (~40 cm); right arm has an extra muscular hump (`Bone_SM_Shoulder_R_59`), a 47.63 cm forearm (>2x the left), and 3 massive claw fingers (~50 cm), giving ~1.28 m total reach whose fingertips nearly reach the floor even upright.
  - Built-in deformation & secondary bones: 6 roll bones (`Bone_SM_ThighRoll_L/R`, `Bone_SM_UpperArmRoll_L/R`, `Bone_SM_ForeArmRoll_L/R`) and 3 hanging gut chains (`Bone_SM_Guts1_60` and `Bone_SM_Guts3_61` on `Spine1`, `Bone_SM_Guts2_62` on `Pelvis`).
  - No jaw, tongue, or eye bones — the head ends at `Bone_SM_Head_17`.
  - Bind pose is mid-stride (left ankle at ~13 cm, right ankle lifted to ~30 cm). Keeping the bind pose as `neutral` inside `CreatureRig` avoids any runtime `Poser.aim()` distortion; resting/prowl poses straighten and plant it cleanly via joint rotations and leg IK.
- **Zero Episode 1 runtime dependency**: No Episode 1 level or sequence spawns `rusher`. Only `src/data/body-models.json`, `src/data/enemies.json`, and unit tests reference it.
- **Current `CreatureRig` assumptions**: `creatures.ts`, `rig.ts`, `limbIk.ts`, `lookAt.ts`, `sequences.ts`, and `creatureRigSandbox.ts` currently assume `jaw`, `tongue`, `eyes`, and `face` poses always exist, legs always have 4 joints + `hock`, and only the Juggernaut loads in the sandbox.

## Goals / Non-Goals

**Goals:**
- Generalize `CreatureRig`, `LimbSolver`, `LookAt`, and `SequencePlayer` so both the Juggernaut (unchanged) and the blind, jawless Stalker run cleanly on one rig implementation.
- Add roll-bone twist sharing and damped spring secondary motion (`guts`) inside `CreatureRig` so the Stalker's 59-bone anatomy moves with realistic mass and zero candy-wrapper pinching.
- Add a hybrid locomotion controller (`HybridGait` / gait modes on `CreatureRig`) covering **bipedal prowl**, **freeze & coil**, **fast tripod/quadruped bound** (3.5–4.5 m/s with flight phase and banking), and **frantic sweep**, emitting touchdown callbacks for every foot and planted-hand strike.
- Author `src/data/creatures/stalker/creature.json` and `poses.json`, remove `rusher` from `src/data/body-models.json`, and upgrade `/sandbox/creature-rig.html` so both creatures can be audited under studio and dark raking-shadow lighting.

**Non-Goals:**
- Live blind sound-hunting AI, perception wiring, or Episode 2 Port Wing rooms (handled in follow-up changes once the movement is audited in the sandbox).
- Carving a synthetic jaw bone into `rusher.glb` (the Stalker stays blind and jawless unless visual inspection in the sandbox reveals an articulated mouth cavity worth carving later).
- Humanoid dismemberment, severing, or gore on the Stalker (it is a solo unkillable stealth mini-boss).

## Decisions

### D1. Optional face/eye chains and generalized `Role` set in `creatures.ts`
Move `jaw`, `tongue`, and `eyes` from `REQUIRED_ROLES` to `OPTIONAL_ROLES`, add optional roles `guts`, `toes.L`, `toes.R`, `roll`, and `extras` (for `Bone_SM_Shoulder_R_59`, root/pelvis helper wrappers), and make `CreatureDef.face` optional (`face?: { jawOpen?: string; tongueExtend?: string; tongueCurl?: string }`).
- *Alternatives considered:* Supplying dummy zero-weight bones in `rusher.glb` to satisfy Juggernaut's required roles. Rejected because it pollutes the GLB and breaks `creature-rig`'s "keep original joints" guarantee.
- *Impact on existing code:* `LookAt` checks `rig.chain('eyes')` (empty array -> neck + head only); `SequencePlayer` builds `trembleJoints` from present `neck`, `head`, and optional `jaw`; `rig.setFace()` ignores channels whose partial pose is absent.

### D2. Support both 2-segment (3-joint) and 3-segment (4-joint) legs in `LimbSolver`
Allow `leg.L` / `leg.R` chain length to be `3` (`[thigh, calf, ankle]`) or `4` (`[thigh, shin, third, foot]`). Make `LegIk.hock` required only for 4-joint legs.
- In `LimbSolver`, a 3-joint leg sets `root = chain[0]`, `hinges = [chain[1]]`, `end = chain[2]`, `hingeOffsets = [0]`, and keeps the exact same sole-contact and ground-normal alignment math as a 4-joint leg (finding the child toe bone `Bone_SM_Toes_L/R` automatically).
- *Alternatives considered:* Writing a separate `TwoBoneLegSolver`. Rejected because `LimbSolver` already solves arbitrary 1-hinge limbs (arms) using the exact same distance-to-hinge + root-aim + pole-roll math.

### D3. Roll-bone twist sharing (`RollRig` layer inside `CreatureRig`)
Add an optional `rolls` list in `CreatureDef`: `Array<{ joint: string; driver: string; axis: Vec3; share: number }>`. After base pose, per-joint adjustments, and limb IK (before the final matrix update), extract the driver joint's twist relative to neutral about `axis` using the existing `swingTwist()` utility (`limits.ts`), and apply `share` (typically `0.45–0.55`) to the roll bone, clamped to its joint limit.
- *Why:* `rusher.glb` provides `Bone_SM_UpperArmRoll_L/R`, `Bone_SM_ForeArmRoll_L/R`, and `Bone_SM_ThighRoll_L/R`. Without twist sharing, planting the 1.28 m right arm on the floor during a tripod bound twists the forearm vertices tightly near the wrist/elbow.

### D4. Damped spring secondary motion (`SpringChains` layer inside `CreatureRig`)
Add an optional `springs` list in `CreatureDef`: `Array<{ joint: string; axis: Vec3; freq: number; damping: number; accelGain: number; maxDeg: number }>`. Each frame in `rig.update(dt)`, compute the root's world-space linear velocity/acceleration and angular yaw velocity (with `dt === 0` or reset zeroing velocity so snaps/restarts never spike), integrate a critically/lightly damped second-order spring per joint, and apply the resulting rotation clamped inside the joint's limit.
- *Why:* Drives `Bone_SM_Guts1_60`, `Bone_SM_Guts2_62`, and `Bone_SM_Guts3_61` with realistic lag during explosive sprints and visible settle-swing when the Stalker snaps dead still in `freeze_coil`.
- *Determinism:* Pure function of `dt` and root motion; zero RNG, so unit tests and sandbox frame-stepping reproduce identically.

### D5. Hybrid predator locomotion (`HybridGait` in `src/actors/creature/hybridGait.ts`)
Keep `CreatureGait` (`gait.ts`) untouched for Juggernaut's slow diagonal knuckle-walk, and add `HybridGait` (sharing the same touchdown callback signature `(side, point, kind)` and root ownership) with four explicit modes that transition smoothly:
1. **`prowl` (0.7–1.2 m/s, bipedal)**: Only `leg.L` and `leg.R` plant on the floor (`duty ~ 0.62`, `stride ~ 1.35 m`); both arms stay at `weight = 0` so the hunched `prowl` base pose lets the 1.28 m right arm hang/sway low near the floor with subtle shoulder-drop bob and blind head-sweeps.
2. **`coil` (0 m/s, freeze & coil)**: Immediately brakes root travel (`speed -> 0`), finishes or plants the feet cleanly, blends into `crouched_coil` (torso drops ~0.35 m, head cocks toward the look/sound target), and brings `arm.R` IK weight `0 -> 1` so the massive right hand slams/braces onto the floor ahead while the gut springs swing past and settle.
3. **`bound` (3.5–4.5 m/s, asymmetric tripod/quadruped surge)**: High-energy stride (`stride ~ 2.6–3.2 m`, short `duty ~ 0.34–0.40` producing a genuine airborne flight phase between push-off and landing). Plants `arm.R` ahead on the floor as a vaulting crutch (and optionally `arm.L` lightly in a rotary gallop offset: `leg.L -> leg.R -> arm.R -> (flight)`), banks torso roll into path curvature, pitches spine dynamically between extension (flight) and compression (landing), and reports every foot and heavy right-hand slap via `onTouchdown`.
4. **`sweep` (0 m/s, frantic sweep)**: Plants both feet, releases both hands (`weight -> 0`), plays the `frantic_sweep` sequence (rears upright, slashes wide left/right within shoulder limits, pauses listening with head cocks, settles to `prowl`).
- *Alternatives considered:* Forcing all four modes into `CreatureGait`. Rejected to keep `CreatureGait`'s Juggernaut math and tests pristine while letting `HybridGait` cleanly express bipedal/tripod phase offsets, flight phases, and curvature banking.

### D6. Stalker bind pose, data layout, and humanoid isolation
- Store the Stalker rig data in `src/data/creatures/stalker/creature.json` and `poses.json`, validated by `validateCreatureDef` / `validateCreaturePoses` in `src/actors/creature/stalker.ts`.
- Keep `public/assets/models/infected/rusher.glb` in its existing compressed form (no destructive geometry edits needed because `CreatureRig` uses the true bind pose as neutral and `aimMarker` points to `Bone_SM_Head_17`).
- Remove `"rusher"` from `src/data/body-models.json` so `rusher.glb` is strictly isolated from the 21-joint humanoid pipeline (`creature-rig` spec). For the unused `rusher` entry in `src/data/enemies.json` / `ENEMY_VARIANT_IDS`: keep `rusher` mapped to existing crowd models (or remove only if cleanly unused — check tests; keeping `enemies.json`'s fast-enemy variant falling back to `necromorphCrowd`/`gameChar` avoids breaking `enemy.test.ts` / `spawner.test.ts` while strictly removing `rusher.glb` from `body-models.json`).
  - *Rationale:* `enemy.test.ts` and `spawner.test.ts` test the `'rusher'` variant tuning independently of the mesh. Removing `rusher.glb` from `body-models.json` (and updating `bodyModel.test.ts`) achieves full `creature-rig` isolation with minimal blast radius.

### D7. Multi-creature sandbox & shadow-audit lighting (`src/sandbox/creatureRigSandbox.ts`)
Refactor `creatureRigSandbox.ts` to read `?creature=juggernaut|stalker` (default `juggernaut`, plus a top-of-panel dropdown to switch live):
- Discover head joint from `rig.chain('head')[0]` (replacing hardcoded `'head_09'`), discover mesh parts dynamically from skinned/mesh child names (keeping Juggernaut's friendly labels), and hide the Face section when `!rig.def.face`.
- Add a **Lighting** toggle (`Studio` vs. `Dark Storage`: low ambient, dark fog, a raking low-angle shadow-casting spotlight + simple crate/rack silhouette blocks on the floor) so the user can audit the Stalker's shadow silhouette and motion readability in conditions matching the Episode 2 dark storage room.
- For the Stalker, show mode buttons (**Prowl to handle**, **Freeze & Coil**, **Bound to handle**, **Frantic Sweep**, **Stand still**) alongside the shared pose/joint/limit/time controls and solver readout.

## Risks / Trade-offs

- **Mid-stride bind pose affects neutral standing contact height** -> `rusher.glb`'s right ankle sits ~17 cm higher than the left in bind pose, so `LimbSolver`'s `lowestSkinY` and `HybridGait`'s standing home offsets must be measured from a planted standing pose (`standing_prowl`) rather than raw bind pose. Mitigation: measure `HybridGait` home points after applying the creature's standing base pose (just as `CreatureGait` documents), and assert in unit tests that both soles land within 2 cm of `y = 0`.
- **Extreme tripod bound angles could pinch shoulder/hip skin** -> Mitigation: author tight anatomically-checked hinge/ball limits in `src/data/creatures/stalker/creature.json`, wire roll-bone twist sharing (D3), and inspect at 0.25x speed in `/sandbox/creature-rig.html?creature=stalker` with joint-limit readouts before signing off.
- **High bound speed (4+ m/s) can cause foot sliding if phase decouples from travel** -> Mitigation: drive `HybridGait` phase strictly from distance travelled along the path (same invariant as `CreatureGait`), and test planted-limb drift (< 2 cm while planted) in `hybridGait.test.ts`.
- **Removing `rusher` from `body-models.json` changes `bodyModel.test.ts`** -> Mitigation: replace the humanoid `rusher` tests in `bodyModel.test.ts` with Stalker `CreatureRig` tests under `src/data/creatures/stalker/stalker.test.ts` and `src/actors/creature/isolation.test.ts` (asserting neither `body-models.json` nor `mocap` lists `rusher.glb` / `stalker`).

## Migration Plan

1. Generalize `creatures.ts`, `rig.ts`, `limbIk.ts`, `lookAt.ts`, `sequences.ts` (verify all existing Juggernaut tests stay green at every step).
2. Add roll-bone twist sharing and spring secondary motion to `CreatureRig`, with unit tests.
3. Add `HybridGait` and tests.
4. Author `src/data/creatures/stalker/creature.json` + `poses.json`, `stalker.ts` loader, and remove `rusher` from `body-models.json`.
5. Upgrade `creatureRigSandbox.ts`, run unit tests + typecheck + visual browser audit of both Juggernaut and Stalker in `/sandbox/creature-rig.html`, and update `docs/creature-rig.md`.
