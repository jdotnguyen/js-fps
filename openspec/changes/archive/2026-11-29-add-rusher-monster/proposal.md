# Proposal

## Why

The action half currently relies on only `shambler`, `playDead`, and the slow `hero` brute for live combat encounters. Adding a fast, aggressive `rusher` enemy variant backed by the downloaded asymmetric mutant model (`zombie_monster_walk.glb`) gives `R11 Power Bay`'s upcoming bulkhead breach (and future encounters) a distinct, high-urgency threat while letting us validate its rig, mid-stride bind-pose straightening, and dismemberment in isolation before wiring it into level choreography.

## What Changes

- **Import and compress the rusher GLB asset.** Process `C:\Users\justi\Downloads\zombie_monster_walk.glb` into `public/assets/models/infected/rusher.glb` (compressing/resizing its embedded textures and stripping unused animation tracks so the runtime GLB stays lean, ~1–2 MB instead of 9.96 MB) via a reproducible script under `scripts/`, and record its `CC-BY-NC-4.0` attribution in `CREDITS.md`.
- **Support `Bone_SM_` / `null_` / `_guideBn_` rig prefixes in `bodyModel.ts`.** Extend `normaliseBoneName()` so center-chain bones (`Bone_SM_Pelvis_1`, `Bone_SM_Spine1_14`, `Bone_SM_Spine2_15`, `Bone_SM_Neck_16`, `Bone_SM_Head_17`) map onto the 21-joint game skeleton alongside its limb bones, and verify mid-stride bind-pose straightening produces clean standing proportions, hit capsules, and severable limbs.
- **Add the `rusher` enemy variant.** Register `'rusher'` in `ENEMY_VARIANT_IDS`, `SPAWN_VARIANTS`, `src/data/enemies.json` (fast walk ~1.6 m/s, frequent aggressive lurch bursts, ~80 HP, fast ~0.48 s attack windup, 1.65 m reach, low grab chance in favor of lunging slashes), `src/data/body-models.json` (`variants: ["rusher"]`, `share: 1`), and debug spawning (`?enemies=rusher` + debug menu action).
- **Out of scope:** Placing the `rusher` into `slice01` rooms or sequences (`R11` bulkhead breach choreography will follow in a separate change).

## Capabilities

### New Capabilities

### Modified Capabilities
- `imported-body-models`: Support `Bone_SM_` / `null_` / `_guideBn_` exporter prefixes so rigged mutant models with those prefixes map all required joints, straighten cleanly from mid-stride bind poses, and keep severable limb pieces.
- `enemy-encounters`: Add the `rusher` enemy variant with fast pursuit, frequent aggressive lurch bursts, medium-high health, and fast close-quarters slashes, selectable in spawn points and debug spawns.

## Impact

- Assets & scripts: `public/assets/models/infected/rusher.glb`, `scripts/fix-rusher-glb.mjs`, `CREDITS.md`.
- Code: `src/actors/bodyModel.ts` (`normaliseBoneName`), `src/ai/enemyData.ts` (`ENEMY_VARIANT_IDS`, `validateEnemyTable`), `src/data/types/level.ts` (`SPAWN_VARIANTS`), `src/ai/enemyGame.ts` (debug menu spawn action).
- Data: `src/data/enemies.json`, `src/data/body-models.json`.
- Tests: `src/actors/bodyModel.test.ts`, `src/ai/enemy.test.ts`, `src/ai/spawner.test.ts`, `src/data/contentFiles.test.ts`.
