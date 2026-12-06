# Design: gore-wall-spray

## Context

`GoreSystem` (`src/actors/gore.ts`) owns every runtime blood effect: droplets, chunks, severed pieces, floor pools (a procedural canvas blob, 28-ring), glass marks (20-ring), drop marks (160 instanced) and wall splats from pieces (a procedural blob, 12-ring). A piece's backend (`floorDebris` or `physicsDebris`) reports its first contact only. `markImpact` ignores any contact under 1.5 m/s, and the floor model reports no contacts at all. When the R09/R10 door severs the flood elite's forearms (`npcSever`, `action_tunnel.json`), the pieces leave at about 2.2 m/s. Their first contact is the sealed door, at a grazing speed, so they never mark anything.

Player hitscan (`fireShot` in `src/actors/shots.ts`) already traces each pellet against the level (`rayWorld`), then against bodies up to that distance. So the level distance behind a body hit is already known; only the face normal is missing. `CollisionWorld.raycast` returns the collider (an AABB) and the distance.

The photographic CC0 blood textures (`public/assets/textures/blood/*.webp`, 512 px RGBA, credited) are used by authored level decals (`bloodTextureMaterial` in `kit/transit.ts`) and body stains (`bodyBlood.ts`), but not by `GoreSystem`.

## Goals / Non-Goals

**Goals:** photographic blood wherever a severed piece lands (any speed, any backend) or strikes a wall; spatter on a wall within 2 m behind a body the player shoots; a fixed budget, freed with gore; a red-free reduced-gore variant; no new per-frame cost when nothing bleeds.

**Non-goals:** spray from squad or enemy shots; spray on floors, ceilings, doors, glass or solids under 2 m; changing sever-point pools, glass marks, drop marks or body stains; clearing gore on restart (gore keeps today's lifetime).

## Decisions

### D1. One instanced mesh over a texture atlas
The decals are one `InstancedMesh` of a unit plane. The material is a `MeshStandardMaterial` over an atlas made in a canvas from 8 of the blood textures: `spatter_01`-`05` and the fresh puddles `drop_01`-`03`. Each texture gets a 384 px cell, in a 4 x 2 grid, so the atlas is 1536 x 768. Two per-instance attributes choose the cell and the reduced look. The shader patch is in `onBeforeCompile`, with its own program cache key.

One draw call for the whole layer, one texture, one program. Separate meshes per decal would add up to 48 draw calls. A material per texture would add 8 textures and 16 programs.

Alternatives considered:
- Reusing `bloodTextureMaterial`'s cached textures would pull the world kit into the actors chunk, and it ties their lifetime to the level kit.
- Separate textures with 512 px cells would cost about 11 MB of GPU memory, against about 6 MB for the 384 px atlas.

### D2. Budget: 48 decals, oldest recycled
`MAX_BLOOD_DECALS = 48`. This holds about 8 pistol hits' spray plus a dozen landings before the first one goes. It is its own ring, so it never pushes out scripted glass marks (the reason the impact splats had their own ring). Hidden slots have zero scale, as in the drop-mark mesh. The old 12-mark procedural splat ring (`MAX_IMPACT_MARKS`) is removed: piece wall strikes now use the decal layer.

### D3. Loaded at construction, counted in the post-load baseline
In a browser the 8 images load when `GoreSystem` is built, through `trackAsset`, so the loading screen's `assetsSettled()` waits for them. They are drawn into the atlas as they arrive. `prewarm()` returns the atlas, so it is uploaded with the level's textures. The instanced mesh lives in `gore.group`, which the shader warm-up reveals. The atlas and the mesh are part of the runtime-memory post-load baseline, not growth during a session.

The cost is one GPU texture of about 4.7 MB, 6.3 MB with mips, plus the canvas copy on the JS side. That is well under the 15 % reporting threshold of runtime-memory. With no DOM (Node tests), the atlas is a stub canvas and the material keeps a plain dark colour.

### D4. Reduced gore: texture alpha only, neutral dark colour
A reduced decal keeps the texture's alpha, so the shape stays. Its colour is replaced by a neutral `vec3(0.045)`, the same in red, green and blue. That makes it red-free by construction, unlike tinting a red texel, which stays red. Reduced gore severs nothing, so landing marks do not occur in it. Wall spray still happens there, dark, as bullet blood does in reduced mode. The flag is per instance and fixed when the decal is stamped, like the other marks.

### D5. Wall spray comes from `fireShot`, and only for `by === 'player'`
`fireShot` already knows, per pellet, the distance to the level (`wall`) and to the body (`hit.distance`). `rayWorldHit` (new; `rayWorld` now wraps it) also returns the box that was hit. For a body hit with `wall - hit.distance <= SPRAY_REACH` (2 m), `fireShot` adds a `WallSpray { point, normal, dir, gap, box }` to the new `ShotReport.sprays`. It does this only when `by === 'player'`, so the rule lives in one tested place. Squad fire never goes through `fireShot` today, and if it ever does, it still won't spray.

`enemyGame.ts`, which handles `weapon:fired` (the player's gun only), hands `report.sprays` to `ctx.gore.wallSpray`. That keeps the wiring out of `session.ts`.

### D6. Face normal from the AABB
`entryNormal(box, point, dir)` picks the face whose plane is nearest the hit point, among faces that look back against the ray (`normal · dir < 0`). The colliders are axis-aligned, so the normal is a unit axis. A vertical normal (floor, ceiling, top of a prop) is not sprayed. Floors already get drop marks from the burst, and blood decals on floors are the landing marks' job.

### D7. What is never sprayed
Never sprayed:
- **Boxes under 2 m tall (`WALL_BOX_HEIGHT`).** A collision box is not always the visible shape. The browser check found this: spray from a body at the R09 tunnel walkway landed on a handrail's box and hung in the air between the rails. Counters, crates and railings are left out, so spray goes only on walls and wall-height solids.
- **Door colliders (`tag` starting with `door:`).** The door opens and the decal would hang in the air.
- **Glass partitions (`acoustic` set).** Glass has its own crack and mark system, and authored clear view bands that spray must not cover.
- **Player-only boxes.** The ray already skips these.

All other colliders are static. A wall-height box with no tag (a `BoxColliders` test world) counts as a wall. When a body stands at a railing, the shot's line stops at the railing's box, so the wall further behind gets no spray either. That is accepted.

### D8. Spray shape and cap
At most `WALL_SPRAY_PER_SHOT = 6` decals per shot. The first spraying pellet gets 2 or 3 decals and each further pellet 1, until the cap. A shotgun at point blank reaches 6, and a pistol hit makes 2 or 3.

Size and spread grow with the gap, because blood spreads with distance. The size is 0.28 to 0.58 m, times a random 0.8 to 1.25. The spread radius is 0.05 to 0.25 m. Roll is random. A decal appears after a short delay, `gap / 15 m/s`, and grows in over 0.08 s, so it lands after the burst rather than with the shot. The textures' streaks have no up direction that matters.

### D9. Kept on the face, in front of the relief
`clampToFace` keeps the whole decal on the struck box face. It moves the centre in from the face's edges by half the decal size, and shrinks the decal to the face when the face is smaller. Spray beside a doorway never hangs in the opening.

The standoff from the face is `WALL_DECAL_STANDOFF = 0.064` m for a box at least 2 m tall: a wall, whose relief stands up to 0.06 m (panels and trim, `WALL_RELIEF`) in front of its collider face, plus `DECAL_STANDOFF` (0.004). Shorter boxes (props) would get 0.006 m, but D7 keeps spray off them. A test asserts the bound against `WALL_RELIEF`, so it cannot fall behind the kit.

Pilasters (0.16 m) can still cover part of a decal. That is accepted, because the runtime has no wall-tile lookup. Each new decal also stands a further `(slot % 8) * 0.0008` m out, so overlapping decals do not z-fight.

### D10. Piece marks: once per floor, once per wall, at any landing speed
`DebrisPiece` gains `landMarked` and `wallMarked`. In `markImpact`:
- **Floor or prop top (normal.y > 0.6).** At any speed, if the piece has no landing mark yet: a puddle decal (`drop_*`) that grows over 1.6 s, and a spatter beside it. The water splash (`onLand`) keeps its 1.5 m/s threshold. Under standing water, the landing makes a blood cloud as `pool()` does.
- **Wall.** At 1 m/s or faster (`WALL_MARK_SPEED`, was 1.5), if the piece has no wall mark yet: a spatter with the wall standoff (D9; the impact has no box, so a wall is assumed).
- **Ceiling.** Nothing, as before.

Marks still respect the gore clip planes.

### D11. Landing mark at rest
In `updateDebris`, a live piece that is asleep and has no landing mark gets one where it lies. The point is under its lowest probe, at `max(floorY(x, z), lowestProbe.y - radius * scale)`, so a piece on a bench marks the bench top. This covers the floor model with physics off and any contact the physics engine never reported, such as a piece that came to rest on another piece.

### D12. More impact reports from physics, one landing sound
`physicsDebris` reports up to `MAX_IMPACT_REPORTS = 4` surface contacts per piece instead of 1. It reports contact starts only, never piece-on-piece. Its `landed` callback, for the thud, still fires on the first only, so the "A landing piece is heard" requirement is unchanged.

`floorDebris` now reports its first floor contact as an impact: point on the floor, normal up, speed the downward velocity. Before, it reported none. A landing then marks at once instead of after the piece falls asleep.

### D13. No clip planes for wall spray
Gore clips are infinite axis-aligned planes, kept in a registry from scripted kills. The spray point comes from a real ray that reached a non-glass wall, so it cannot be on the far side of a pane. Clamping it to a stale clip from another room would move spray onto empty air. Wall spray therefore ignores clips. Piece marks keep clamping (severed-debris).

## Risks / Trade-offs

- **A decal 6.4 cm off a plain plate wall (relief 0.04 m) floats 2.4 cm.** It is visible only at grazing angles. The level-kit rule (in front of the relief) wins.
- **Pilasters can hide part of a spray decal** (D9).
- **A piece striking a short prop's side gets the wall standoff** and floats 6 cm, because the impact has no box. This is rare and accepted.
- **Up to 3 decals per landing, at most 6 per shot, in a 48-ring.** A long fight recycles the earliest spray. That is the intended trade for a fixed budget.
- **Gore is still not cleared on a death restart.** Decals behave like today's pools, which also stay. Changing that is out of scope.

## Verification

- **Unit tests (rules).**
  - Ring cap and recycling.
  - Freed on `dispose()`, and cleared by `clear()`.
  - The reduced variant draws no red (the shader constant is neutral, and the instance flag is set).
  - `entryNormal` on each face.
  - `clampToFace`.
  - Spray only within 2 m, only for `player`, never on doors, glass, railings or floors.
  - At most 6 per shot.
  - A slow, door-touching limb leaves a landing mark (physics test room).
  - A resting piece with no reported contact gets a mark.
  - One landing mark per piece.
  - The landing sound plays once.
  - The standoff bound against `WALL_RELIEF`.
- **Browser.**
  - The actors sandbox (`/sandbox/actors.html?physics`, J throws a limb at a wall).
  - `jump=r10_ambush` (the door chop and shooting infected near walls) on the playtest server, with screenshots of the landing blood and the wall spray.
