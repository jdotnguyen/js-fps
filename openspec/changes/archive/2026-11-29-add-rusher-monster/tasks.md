# Tasks

## 1. Asset Compression & Attribution

- [x] 1.1 Create `scripts/fix-rusher-glb.mjs` to strip unused animations and compress/resize the embedded textures from `C:\Users\justi\Downloads\zombie_monster_walk.glb` into `public/assets/models/infected/rusher.glb` (<= 2 MB, 1 skinned mesh, < 30,000 triangles), run it to produce `public/assets/models/infected/rusher.glb`, and record the `CC-BY-NC-4.0` attribution (`Zombie Monster Walk` by `LostBoyz2078`) in `CREDITS.md`; verify the output GLB exists, is <= 2 MB, and parses cleanly.

## 2. Rig Mapping & Body Model Registration

- [x] 2.1 Update `normaliseBoneName()` in `src/actors/bodyModel.ts` to strip `Bone_SM_` and `_guideBn_` prefixes (not `null_`: see design D2), register `"rusher"` in `src/data/body-models.json` (`variants: ["rusher"]`, `share: 1`), and add unit tests in `src/actors/bodyModel.test.ts` verifying `rusher.glb` maps all 21 required joints, stands facing `-Z` with valid limb pieces and hit capsules, supports limb severing, and leaves existing models unchanged (`npm test -- src/actors/bodyModel.test.ts`).

## 3. Rusher Enemy Variant & Debug Spawning

- [x] 3.1 Add `'rusher'` to `ENEMY_VARIANT_IDS` and `validateEnemyTable` (`src/ai/enemyData.ts`), `SPAWN_VARIANTS` (`src/data/types/level.ts`), `src/data/enemies.json` (fast walk ~1.6 m/s, frequent lurch bursts, ~80 HP, fast ~0.48 s attack windup, 1.65 m reach, low grab chance), and the debug spawn menu (`src/ai/enemyGame.ts`); add unit tests in `src/ai/enemy.test.ts` and `src/ai/spawner.test.ts` verifying `rusher` spawning, pursuit speed, and spawn-point validation (`npm test -- src/ai/enemy.test.ts src/ai/spawner.test.ts src/data/contentFiles.test.ts`).

## 4. Integration & Visual Verification

- [x] 4.1 Run `npm run typecheck` and affected tests (`npm test -- src/actors/bodyModel.test.ts src/ai/enemy.test.ts src/ai/spawner.test.ts src/data/contentFiles.test.ts`) and verify all pass.
- [x] 4.2 Inspect a live `rusher` in a private browser session (`npm run playtest:serve` with `?level=demo&debug&slot=scratch&enemies=rusher`) to confirm clean mid-stride straightening (no hip/knee/arm kinks), readable silhouette and textures, aggressive rush/slash behavior, and clean dismemberment, then stop the private server.
