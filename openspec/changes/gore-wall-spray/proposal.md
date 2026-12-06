# Proposal: gore-wall-spray

## Why

Severed limbs often land without leaving any blood. A piece marks only its first contact, and only at 1.5 m/s or faster. When the R09/R10 door chops the flood elite's forearms, the pieces leave at about 2.2 m/s and touch the door first, so they reach the floor clean. When a mark does appear, it is a procedural blob, not the photographic CC0 blood textures the levels use. Shooting a body also never marks the wall behind it, so a close-range kill against a wall leaves the wall clean. The user asked for both, with these decisions final: (a) blood decals made from the real blood textures wherever a severed limb lands, from a door chop or a shot; (b) blood spatter on a wall up to 2 m behind a body the player shoots, from player shots only.

## What Changes

- A ring-buffered layer of photographic blood decals in `GoreSystem`. It is one instanced mesh over a small atlas built from `public/assets/textures/blood/` (spatters and fresh puddles). It has a fixed cap, recycles the oldest decal first, and is freed by `clear()` and `dispose()`. In reduced gore it uses a dark, red-free variant.
- Severed pieces mark where they land. A floor or prop-top landing leaves a growing puddle and a spatter at any speed, once per piece. A wall strike leaves a spatter. A piece that comes to rest without having marked a floor or top leaves the puddle where it lies. The physics backend reports up to four contacts per piece instead of only the first; the landing sound still plays once. The ballistic floor model now reports its first floor contact too.
- These photographic decals replace the procedural splat ring (`MAX_IMPACT_MARKS`) for piece impacts. Pools from a sever point, glass marks and drop marks are unchanged.
- A player shot that hits a body traces on past the hit. If a wall face is within 2 m behind the hit along the shot, blood spatter sprays onto that face: a few decals spread around the point and kept within the face, with a cap per shot. Squad and enemy shots never spray. Doors, glass panes and solids under 2 m tall (railings, counters) are skipped.

## Capabilities

### New Capabilities
- `blood-decals`: photographic blood decals made during play (wall spray behind shot bodies, landing marks of severed pieces): their budget, placement on the surface, the reduced-gore variant, and freeing them.

### Modified Capabilities
- `severed-debris`: "Marks follow the real landing point" now requires a mark wherever a piece lands or comes to rest, not only at its first fast impact, made with the photographic blood textures.

## Impact

- Code: `src/actors/gore.ts` and the new `src/actors/bloodDecals.ts` (decal layer and atlas), `src/actors/debrisBackend.ts` (floor model impact, per-piece mark flags), `src/physics/debris.ts` (up to four impact reports), `src/actors/shots.ts` (wall behind a body hit, face normal, `sprays` in `ShotReport`), `src/ai/enemyGame.ts` (sprays from player shots go to gore). `session.ts` is not touched.
- Docs: `docs/physics.md` (marks table and text).
- Memory: one extra GPU texture (the atlas, about 6 MB with mips) and one instanced mesh, both built when the level loads, so they are part of the post-load baseline (runtime-memory).
- Tests: `src/actors/bloodDecals.test.ts` (new), `src/actors/shots.test.ts`, `src/physics/debris.test.ts`, `src/actors/gore.test.ts`.
