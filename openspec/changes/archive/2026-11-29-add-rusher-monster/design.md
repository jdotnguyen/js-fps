# Design

## Context

See `proposal.md` for motivation and scope. Inspection of `C:\Users\justi\Downloads\zombie_monster_walk.glb` (*"Zombie Monster Walk"* by `LostBoyz2078`, `CC-BY-NC-4.0`) established:
- **Geometry & materials:** 1 skinned mesh, 1 material, 22,044 triangles (within the crowd budget), 2 embedded textures (`5.2 MB` PNG + `4.9 MB` JPEG = `9.96 MB` raw GLB), and 1 unused animation clip (`GltfAnimation 0`, 2.97 s).
- **Rig:** 59 bones using `Bone_SM_` / `null_` / `_guideBn_` prefixes (e.g. `Bone_SM_Pelvis_1`, `Bone_SM_Spine1_14`, `Bone_SM_Spine2_15`, `Bone_SM_Neck_16`, `Bone_SM_Head_17`, `_guideBn_UpperArm_L_19`, `Bone_SM_ForeArm_R_54`, `Bone_SM_Guts1_60`). All limb bones already map in `bodyModel.ts`; only the 5 center-chain bones fail because `normaliseBoneName()` does not strip `Bone_SM_` / `null_` / `_guideBn_` before `^`-anchored center checks.
- **Bind pose:** Exported mid-stride (right knee lifted/bent, asymmetric oversized right arm/hand ~5x the vertex weight of the left arm). `prepareBodyModel()` already straightens limbs and spine via `Poser.aim()`.

## Goals / Non-Goals

**Goals:**
- Compress `zombie_monster_walk.glb` reproducibly to `public/assets/models/infected/rusher.glb` (~1–2 MB, textures resized/WebP or JPEG compressed, unused animation stripped).
- Map all 21 required joints cleanly in `bodyModel.ts` without affecting any existing model.
- Wire `'rusher'` as a first-class `EnemyVariantId` across `enemyData.ts`, `level.ts`, `enemies.json`, `body-models.json`, `enemyGame.ts`, and `CREDITS.md`.
- Verify standing deformation, hit capsules, severing, and fast combat pursuit in unit tests and the browser.

**Non-Goals:**
- Authoring `R11` spawns or sequence choreography (handled in the follow-up `action-flow-and-r11-climax` change).
- Adding a separate creature-rig system (`rig: 'blade'` style) — the rusher uses the standard humanoid enemy rig so dismemberment, gore, hit capsules, and enemy AI work out of the box.

## Decisions

### D1. Compress textures and strip unused animation via `scripts/fix-rusher-glb.mjs`
Write a small Node script (`scripts/fix-rusher-glb.mjs`, following `scripts/fix-gamechar-glb.mjs` / `scripts/fix-necromorph-glb.mjs`) that reads the source GLB, strips the unused `animations` array (the procedural/mocap animator drives all enemies), re-encodes/resizes the two embedded textures (e.g. max 1024px JPEG/WebP via `sharp` or existing repo texture tools), and writes `public/assets/models/infected/rusher.glb` targeting <= 2 MB while keeping the 22,044-triangle single-mesh skin intact.

- *Why:* 22,044 triangles is already under the 30k crowd budget and 1 draw call; 99% of the 9.96 MB file size is the two uncompressed textures. Re-encoding textures avoids geometry artifacts while slashing download and GPU memory cost.

### D2. Strip `Bone_SM_`, `null_`, and `_guideBn_` prefixes in `normaliseBoneName()`
Update `normaliseBoneName()` in `src/actors/bodyModel.ts` to strip leading `(?:bone_sm_|null_|_guidebn_)` (case-insensitive) alongside `mixamorig` and `bip`. Keep `_guideBn_UpperArm_*` / `_guideBn_ForeArm_*` as the structural arm pivots (they sit at the true shoulder/elbow pivots while `Bone_SM_UpperArm_*` / `Bone_SM_ForeArm_*` are roll children below them, so `mapRig`'s shallowest-bone pivot selection picks the true pivots automatically and folds roll/gut weights cleanly).

- *Why:* One-line change in `normaliseBoneName()` fixes all 5 unmapped center bones (`pelvis`, `spine`, `chest`, `neck`, `head`) with zero impact on existing Mixamo, Renderpeople, or Creature rigs.
- *Amended during apply:* `null_` is **not** stripped. `null_Spine_13` is an unweighted helper sitting at `Bone_SM_Spine1_14`'s pivot; counted as a third spine bone it became the `spine` pivot with a zero-length segment and handed the whole torso to `chest`. Left unrecognised, it folds into the pelvis as a detail bone, and the spine splits as intended: `Spine1` -> `spine`, `Spine2` -> `chest`.
- *Texture note:* about 1% of the base colour is real cut-out alpha inside the UV islands, so the material is kept as a cut-out (`BLEND` -> `MASK`). `bodyModel.ts` gives cut-out surfaces no sick tint, so `sickTint` has no visible effect on this model.
- *Verification:* If straightening the mid-stride right leg or forward-leaning neck in `prepareBodyModel()` produces any visible hip/knee kink or twisted foot in browser review, fix it in `fix-rusher-glb.mjs` (baking frame 0 or neutral pose) or `bodyModel.ts` before marking complete.

### D3. Tune `rusher` stats for high-urgency bulkhead breach combat
Add `"rusher"` to `src/data/enemies.json`, `ENEMY_VARIANT_IDS` (`src/ai/enemyData.ts`), `SPAWN_VARIANTS` (`src/data/types/level.ts`), and `src/data/body-models.json` (`variants: ["rusher"]`, `share: 1`, `gender: "m"`, `sickTint: 0.25`):
- `baseHp: 80` (above shambler `45`, below hero `180` — rewards Breacher Shotgun blasts)
- `walk: 1.6` (2x shambler's `0.8` m/s)
- `lurch: [1.85, 0.9, 2.2, 4.0]` (frequent aggressive speed bursts)
- `attack: { range: 1.65, windup: 0.48, recover: 0.45, cooldown: 0.75, damage: 22, biteDamage: 12, grabChance: 0.15, grabDps: 10 }`
- `stagger: 0.55`, `alertDelay: [0.15, 0.3]`, `wanderRadius: 4`

- *Amended during apply:* no enemy code read `walk` before this change. Bodies chased at `WALK_SPEED.enemy` (0.8 m/s), and `walk` only divided the lurch speed. `enemy.ts` now sets the chase `speedScale` to `walk / ENEMY_WALK_SPEED` and the lurch to `lurch[0] / ENEMY_WALK_SPEED`, so both are real m/s. Existing variants are unchanged, because every one of them has `walk: 0.8`.
- *Why:* Gives a clear mechanical identity distinct from both `shambler` (slow attrition) and `hero` (slow tank), specifically tuned for bursting through a parting bulkhead at close range.

## Risks / Trade-offs

- **Mid-stride bind pose deformation** → `zombie_monster_walk.glb` was exported mid-stride (right ankle lifted). `Poser.aim()` straightens legs automatically, which can occasionally introduce a thigh/knee twist on extreme bind poses. Mitigation: inspect the prepared model in unit tests (joint positions, part sizes) and in-browser (`?level=demo&debug&slot=scratch&enemies=rusher`) and adjust if any kink appears.
- **`CC-BY-NC-4.0` license** → Non-Commercial attribution. Mitigation: record full attribution and exact license in `src/data/body-models.json` and `CREDITS.md` so licensing status is transparent.
- **Updating `ENEMY_VARIANT_IDS` / `SPAWN_VARIANTS`** → Any exhaustive `Record<EnemyVariantId, ...>` map will require a `rusher` entry. Mitigation: `npm run typecheck` catches every exhaustive switch/record immediately.
