# Tasks

## 1. Blood decal layer

- [ ] 1.1 Add `src/actors/bloodDecals.ts`: the 1536 x 768 atlas (`spatter_01`-`05`, `drop_01`-`03`, loaded through `trackAsset`), one `InstancedMesh` with per-instance cell and reduced flag, the `MAX_BLOOD_DECALS = 48` ring, delayed grow-in, `clear()` and `dispose()` (design D1-D4). Verify with `src/actors/bloodDecals.test.ts`: ring cap and recycling, clear hides all, dispose frees the geometry, material and atlas, and the reduced variant is red-free.
- [ ] 1.2 Own the layer in `GoreSystem`: add it to the group, call `update`, `clear` and `dispose`, and return the atlas from `prewarm()`. Verify with `npm test -- src/actors/gore.test.ts`.

## 2. Severed pieces mark where they land

- [ ] 2.1 Have `physicsDebris` report up to 4 surface contacts per piece, with `landed` on the first only, and `floorDebris` report its first floor contact (D12). Verify that "each piece reports its landing once" still passes in `src/physics/debris.test.ts`.
- [ ] 2.2 Replace the procedural impact splats with decals. A landing puddle and spatter at any speed, once per piece. A wall spatter at 1 m/s or faster, once per piece, at the wall standoff. Clip planes and water clouds as before (D10). Verify by updating the wall-splat, bench and clip tests in `src/physics/debris.test.ts`, and adding a slow door-touching limb that still marks the floor and a bouncing limb that marks once.
- [ ] 2.3 Add the landing mark for a piece at rest without one (D11). Verify with a floor-model test in `src/physics/debris.test.ts`: a piece dropped with physics off leaves exactly one mark.
- [ ] 2.4 Update `docs/physics.md`: the marks text and the table (`WALL_MARK_SPEED`, the decal ring) match the code.

## 3. Wall spray from player shots

- [ ] 3.1 In `src/actors/shots.ts`, add `rayWorldHit`, `entryNormal` and `sprayable`, plus `ShotReport.sprays` for body hits with a wall face at most `SPRAY_REACH` (2 m) behind, for `by === 'player'` only (D5-D7). Verify in `src/actors/shots.test.ts`: within/beyond 2 m, a squad shot makes none, doors, glass and floors make none, and the normal for each face.
- [ ] 3.2 Add `GoreSystem.wallSpray(sprays)` with the per-shot cap of 6, face clamping, the standoff and the delay (D8, D9). Verify in `src/actors/bloodDecals.test.ts`: at most 6 per shot, decals stay on a narrow face, and the standoff bound against `WALL_RELIEF`.
- [ ] 3.3 Wire `report.sprays` to `ctx.gore.wallSpray` in `src/ai/enemyGame.ts`'s `weapon:fired` handler. Verify with `npm run typecheck`.

## 4. Integration checks

- [ ] 4.1 Run `npm test -- src/actors/bloodDecals.test.ts src/actors/gore.test.ts src/actors/shots.test.ts src/physics/debris.test.ts src/actors/goreClip.test.ts` and `npm run typecheck`; only the known Episode 3 failures may remain.
- [ ] 4.2 Browser check on `npm run playtest:serve`, `?slot=scratch&debug&jump=r10_ambush`. Verify by screenshots: blood where the elite's forearms land, and spatter on the wall behind infected shot near walls.
