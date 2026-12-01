# Proposal

## Why

Episode 2's playable prologue (Josh Burrill, in the new Port Wing beyond `R16`) centers on a stealth sequence against a solo, unkillable, blind, sound-sensitive mini-boss — the **Stalker**. Today its model (`public/assets/models/infected/rusher.glb`) sits in the humanoid crowd pipeline and plays the slow shambler `zombie_walk` clip at 2x speed, leaving its oversized 1.28 m right arm, 24 clawed fingers, 6 limb roll bones, and 3 dangling gut bones rigid and unconvincing. Moving it onto the standalone `CreatureRig` with generalized two-segment legs, secondary spring motion, and hybrid bipedal-prowl / asymmetric-bound locomotion — and auditing it in the creature rig sandbox — lets us make the monster genuinely fast, realistic, and terrifying before building its live sound-hunting AI and dark storage room encounter.

## What Changes

- **Generalize `CreatureRig` and `CreatureDef` (`src/data/types/creatures.ts`, `src/actors/creature/`)**:
  - Make `jaw`, `tongue`, `eyes`, and `face` partial poses optional so blind, jawless creatures validate and run cleanly (with `LookAt` and `SequencePlayer` gracefully omitting absent eyes/jaw).
  - Support two-segment legs (`thigh`, `calf`, `ankle`, 3 joints) in `LimbSolver` alongside the Juggernaut's three-segment digitigrade legs (4 joints + `hock`).
  - Add optional secondary-motion spring chains (for dangling anatomy such as `guts`) and limb roll-bone twist distribution (`UpperArmRoll`, `ForeArmRoll`, `ThighRoll`) so extreme arm plants and sudden stops move realistically without skin pinching.
- **Add hybrid predator locomotion (`src/actors/creature/`)**:
  - Extend creature locomotion with a hybrid mode supporting **bipedal prowl** (hunched low, hands free with heavy trailing right arm, irregular stalking steps), **freeze & coil** (sudden halt while inertia settles dangling chains, head cocks toward a sound target, right arm braces toward the floor), **explosive tripod/quadruped bound** (3.5–4.5 m/s surge planting the oversized right arm and hind legs with a real airborne flight phase, banking lean, and touchdown callbacks), and **frantic sweep** (rear up, wide claw swipes, listen, settle).
- **Author the Stalker creature rig (`src/data/creatures/stalker/`)**:
  - Add `creature.json` (59-bone rig mapping, joint limits, 2-segment leg IK, arm IK, roll bones, gut spring chains, blind/jawless profile) and `poses.json` (standing prowl, crouched coil, bound reach, listen head-cocks, claw sweeps, plus `freeze_coil` and `frantic_sweep` sequences).
  - Add a loader (`src/actors/creature/stalker.ts` / `src/render/fx/stalker.ts`) using `public/assets/models/infected/rusher.glb` directly in its bind pose (no runtime `Poser.aim()` straightening distortion).
  - **BREAKING (internal model registry)**: Remove `rusher` from `src/data/body-models.json` (so `rusher.glb` belongs solely to the creature rig per `creature-rig` isolation; no Episode 1 level spawns `rusher`) and retire or reassign the unused humanoid `rusher` body-model tests accordingly.
- **Upgrade the creature rig sandbox (`/sandbox/creature-rig.html`)**:
  - Support switching between `juggernaut` and `stalker` (via `?creature=stalker` and a UI selector), adapt controls to each creature's chains (hiding face sliders when absent), expose Stalker gait modes (**Prowl**, **Freeze & Coil**, **Bound**, **Frantic Sweep**), and add a **dark raking-light** preset so shadow silhouettes can be audited alongside neutral studio lighting.

## Capabilities

### New Capabilities
<!-- None: extends the durable `creature-rig` and `creature-motion` capabilities rather than introducing a separate overlapping capability. -->

### Modified Capabilities
- `creature-rig`: Support blind/jawless creatures (optional `jaw`, `tongue`, `eyes`, and `face` poses), two-segment legs alongside three-segment legs, asymmetric/mid-stride bind poses, roll-bone twist sharing, secondary spring chains, Stalker isolation from the humanoid pipeline, and multi-creature selection plus shadow-audit lighting in the sandbox.
- `creature-motion`: Add hybrid bipedal-prowl and fast tripod/quadruped-bound locomotion (with flight phase, banking lean, freeze-and-coil inertia, and touchdown reporting) alongside the Juggernaut's diagonal knuckle-walk.

## Impact

- **Creature rig & motion**: `src/data/types/creatures.ts`, `src/actors/creature/rig.ts`, `src/actors/creature/limbIk.ts`, `src/actors/creature/lookAt.ts`, `src/actors/creature/sequences.ts`, `src/actors/creature/gait.ts`, plus new modules for secondary springs, roll-bone twist, hybrid gait, and Stalker loading.
- **Data**: New `src/data/creatures/stalker/creature.json` and `src/data/creatures/stalker/poses.json`; `src/data/body-models.json` removes the humanoid `rusher` entry (`enemies.json` `rusher` tuning is either retired or falls back to existing infected crowd models — no Episode 1 level references `rusher`).
- **Sandbox & tests**: `src/sandbox/creatureRigSandbox.ts`, `docs/creature-rig.md`, colocated unit tests under `src/actors/creature/` and `src/data/creatures/stalker/`, and `src/actors/bodyModel.test.ts` updated for the removed humanoid `rusher` entry.
- **Explicitly out of scope** (follow-up changes): live blind sound-hunting AI (`src/ai/`), player crouch/crawl and throwable distraction props, and the Episode 2 Port Wing dark storage room.
