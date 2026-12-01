# Tasks

## 1. Generalize CreatureRig for Blind, Two-Segment, Roll, and Spring Anatomy

- [x] 1.1 Update `src/data/types/creatures.ts` to make `jaw`, `tongue`, `eyes`, and `face` optional, add optional roles (`guts`, `toes.L`, `toes.R`, `roll`, `extras`), allow 3-joint legs (`[thigh, calf, ankle]`) without `hock` alongside 4-joint legs with `hock`, and validate optional `rolls` and `springs` arrays; verify with `npm test -- src/data/types/creatures.test.ts` (including new tests for optional face/2-seg legs/rolls/springs).
- [x] 1.2 Update `src/actors/creature/rig.ts`, `src/actors/creature/limbIk.ts`, `src/actors/creature/lookAt.ts`, and `src/actors/creature/sequences.ts` to support optional face/eye/jaw chains and 2-segment leg IK; verify existing Juggernaut tests stay green and add 2-segment leg IK and blind look-at / jawless sequence tests (`npm test -- src/actors/creature/*.test.ts`).
- [x] 1.3 Add roll-bone twist sharing (`rolls`) and damped spring secondary motion (`springs`) to `CreatureRig` (`rig.ts` plus helper modules if split); verify with unit tests proving roll twist tracks the driver share within limits and spring chains deflect on acceleration, overshoot slightly on a hard stop, and settle cleanly within 1.5 s (`npm test -- src/actors/creature/*.test.ts`).

## 2. Author the Stalker Creature Rig and Isolate `rusher.glb`

- [x] 2.1 Author `src/data/creatures/stalker/creature.json` (59-bone chain mapping for `public/assets/models/infected/rusher.glb`, hinge/ball limits, 2-segment legs, asymmetric arm IK poles, 6 roll bones, 3 gut spring chains, blind/jawless profile) and `src/data/creatures/stalker/poses.json` (`standing_prowl`, `crouched_coil`, `bound_reach`, `listen_cock_l`, `listen_cock_r`, `sweep_l`, `sweep_r`, plus `freeze_coil` and `frantic_sweep` sequences); add `src/actors/creature/stalker.ts` and `src/render/fx/stalker.ts`, and verify with `src/data/creatures/stalker/stalker.test.ts` (bind vertices within 1 mm in neutral, every pose inside limits, 2-segment feet plant on level and sloped ground).
- [x] 2.2 Remove `rusher` from `src/data/body-models.json` so `rusher.glb` is owned solely by the creature rig, add Stalker assertions to `src/actors/creature/isolation.test.ts`, and update `src/actors/bodyModel.test.ts` (replacing humanoid `rusher` assertions while keeping all other body models verified); verify with `npm test -- src/actors/creature/isolation.test.ts src/actors/bodyModel.test.ts src/ai/enemy.test.ts src/ai/spawner.test.ts`.

## 3. Implement Hybrid Predator Locomotion (`HybridGait`)

- [x] 3.1 Implement `src/actors/creature/hybridGait.ts` supporting `prowl` (bipedal, hands free, 0.7–1.2 m/s), `coil` (hard brake, torso drop, right-hand floor brace, aim head toward sound target), `bound` (3.5–4.5 m/s tripod/quadruped surge planting the oversized right arm and hind legs with a real flight phase, curvature banking, and touchdown callbacks), and `sweep` (planted feet, hands free, `frantic_sweep` sequence).
- [x] 3.2 Add `src/actors/creature/hybridGait.test.ts` verifying bipedal prowl accuracy/zero hand weight/foot drift (< 2 cm), explosive bound right-hand touchdowns/flight phase/limb drift (< 3 cm)/joint limits, corner banking roll, freeze-and-coil stopping/torso drop/hand plant, and frantic sweep completion; verify with `npm test -- src/actors/creature/hybridGait.test.ts`.

## 4. Multi-Creature Rig Sandbox and Documentation

- [x] 4.1 Refactor `src/sandbox/creatureRigSandbox.ts` to support `?creature=juggernaut|stalker` and a live creature selector, adapt head lookup/part toggles/face slider visibility per creature, add Stalker mode controls (`Prowl to handle`, `Freeze & Coil`, `Bound to handle`, `Frantic Sweep`, `Stand still`), and add a `Studio` vs. `Dark Storage` raking-shadow lighting toggle with simple storage rack/crate silhouette blocks; verify `npm run typecheck` passes cleanly.
- [x] 4.2 Document the generalized `CreatureRig`, `HybridGait`, Stalker data, and multi-creature sandbox options in `docs/creature-rig.md` and verify the documented test commands run cleanly.

## 5. End-to-End Verification and Visual Audit

- [x] 5.1 Run `npm run typecheck`, `npm test -- src/actors/creature/*.test.ts src/data/creatures/stalker/stalker.test.ts src/data/creatures/juggernaut/juggernaut.test.ts src/data/types/creatures.test.ts`, and `npm run build` to confirm all creature tests and production bundling succeed with no regressions.
- [x] 5.2 Start a private Vite dev server (per `AGENTS.md`, stubbing Vite HMR WebSocket), open `/sandbox/creature-rig.html?creature=stalker` and `/sandbox/creature-rig.html?creature=juggernaut` in headless Playwright (closing the browser and server when done), and inspect screenshots of the Stalker in `standing_prowl`, `crouched_coil`, mid-`bound`, `frantic_sweep`, and `Dark Storage` lighting to verify zero mesh tearing, grounded feet/hand plants, gut inertia, and scary shadow silhouettes.

## Workflow follow-up

- Review the Stalker movement in the sandbox with the user and tune poses/limits/strides if needed before archiving.
- Archive `rig-stalker` and sync specs once implementation and visual audit are complete.
