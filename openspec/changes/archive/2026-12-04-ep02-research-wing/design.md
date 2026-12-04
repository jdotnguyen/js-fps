# Design

## Context

See proposal.md for why. Facts the layout rests on:

- Cells are 4 m (`docs/modular-grid-standard.md`); cell `[x, z]` is centred on world `(4x, 4z)`.
- `R16c` "Arrival Dispatch" is cells x 16-18, z 12, south of `R16b` (x 14-19, z 7-11). `D_R16b_R16c` is at cell
  `[17, 0, 11]` (rot 180), on `R16c`'s north edge. `R16c` has no props.
- No Episode 1 room uses x >= 10, z >= 14, nor x 19-24 at z 12-13. The nearest are `R09` (x 2-7, z 11-13), `R10`
  (x 8-9, z 12-13) and `R16a` (x 20-22, z 8-10).
- Freight storage is its own level today: `freight_hall` x 0-7, z 0-5 (32 x 24 m, 7.2 m ceiling),
  `freight_entry_hall` x -3..-1, z 1, `freight_exit_vestibule` x -2..-1, z 3. Both doors are on the hall's west wall,
  the exit two cells south (+z) of the entry.
- The freight setpiece reads its places from anchors, with fallbacks in code (`freightStorage.ts`).
  `src/world/kit/freight.ts` holds about 90 literal coordinates, not yet sorted into room-local and world ones.
  `session.ts` switches freight behaviour on `level.id === 'freight_storage'` (solo play, the death overlay, sounds,
  the freight jumps).
- An episode manifest names its starting level only, not a start point, so Episode 2 cannot yet start at the dock.

## Goals / Non-Goals

**Goals:**
- Every wing room at its true size and place, walkable, with working doors, reachable by a debug jump.
- The freight hall in the wing, its encounter working as before.
- Episode 1 unchanged: its level, in its own folder, holds no wing room, and its door to the wing stays a dead end.

**Non-Goals:**
- Finishes, props, lighting, sound, NPCs, dialogue, sequences, the vial puzzle in the room, the vault creatures, the
  fire, the trails, Josh as the player, Episode 2 starting at the dock, Jay's later pass. Each is a later change.
- Turning the moon pool into water. The dock has an opening in its floor for it, nothing more.

## Decisions

### D1. The wing is Episode 2's own level, `research_wing` (revised by the user, 2026-12-03)

The wing, the freight rooms and a copy of `R16c` make one level, `research_wing`, in
`src/data/episodes/ep02/levels/research_wing/`. It uses the station's grid as `slice01` does, so every cell, anchor and
freight coordinate in this design stays where it is; only the level that lists the rooms changes. Josh dies in its
`R16c`. Jay's pass starts inside that `R16c` with `D_R16b_R16c` shut behind him, so Episode 2 needs no concourse room
and there is no level change in a doorway.

Episode 2's `R16c` is a copy of Episode 1's, with the east cell given to `W0` and a door into it. Episode 1's `R16c` is
not changed. The copy keeps the room id `R16c` unless a check needs room ids unique across levels; then it is
`W16c` and the jump keeps its name.

*Accepted trade-off:* two copies of `R16c` can drift apart. The room has no props, and Episode 1 has no reason to
change it, so the risk is small.

*Superseded:* the wing was first built inside `slice01` (one level from the concourse to the dock), and `slice01` was
moved to the shared levels folder (the old D2). The user rejected both: an episode's level is never shared or moved
because a later episode plays in the same place, and Episode 1 must not carry rooms it never reaches. The rule is now
in spec `content-layout` ("Each episode owns its levels") and `AGENTS.md`.

### D2. `slice01` stays in Episode 1's folder

`slice01` stays at `src/data/episodes/ep01/levels/slice01/`. The move made earlier in this change is undone: the
folder comes back from HEAD, keeping only edits that are not the wing's (there were none when this was written: every
difference from HEAD under that folder was the wing, the freight rooms or `R16c`'s new doors), and the files that were
pointed at the shared path (tests, `scripts/walk-suggest.ts`, `scripts/ambience-generate.ts`, `AGENTS.md`, docs)
point back. Episode 1's `D_R16b_R16c` stays shut as in HEAD, a dead end.

### D3. The grid

```
  x:   10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25
 z 11   .  .  .  .  b  b  b  b  b  b  .  .  .  .  .  .   b  R16b (Episode 1 only; not in research_wing)
                             ^^ D_R16b_R16c (shut in both levels)
 z 12   .  .  .  .  .  .  c  c  0  L  L  .  .  .  .  .   c  R16c (research_wing's copy); 0 W0 decontamination
 z 13   .  .  .  .  .  .  .  .  r  L  L  S  S  .  .  .   L  W1 Security Lobby
 z 14   F  F  F  F  F  F  F  F  r  T  T  S  S  J  J  J   T  stalker vault
 z 15   F  F  F  F  F  F  F  F  r  T  T  S  S  J  J  J   J  juggernaut vault (8 m tall)
 z 16   F  F  F  F  F  F  F  F  x  x  .  S  S  J  J  J   S  W2 spine, 8 m wide
 z 17   F  F  F  F  F  F  F  F  .  .  .  S  S  O  O  O   O  W4 offices / break room
 z 18   F  F  F  F  F  F  F  F  e  e  e  S  S  O  O  O   e  freight entry hall
 z 19   F  F  F  F  F  F  F  F  .  .  .  S  S  B  B  B   F  freight hall
 z 20   .  .  .  .  .  .  .  .  .  .  .  S  S  B  B  B   x  freight exit vestibule
 z 21   .  .  .  .  .  .  .  .  .  .  .  S  S  .  .  .   B  W3 synth lab
 z 22   .  .  .  .  .  .  .  .  .  .  .  9  9  .  .  .   r  W6 service corridor; 9 W9 dock decontamination
 z 23   .  .  .  .  .  .  .  .  .  D  D  D  D  D  D  .   D  W8 docking bay (pool at x 21-22, z 24)
 z 24   .  .  .  .  .  .  .  .  .  D  D  P  P  D  D  .   P  moon pool opening, sub stand-in in it
 z 25   .  .  .  .  .  .  .  .  .  D  D  D  D  D  D  .
```

| Room id | Name | Cells | Doors and openings |
|---|---|---|---|
| `W0` | Decontamination | x 18, z 12 (was `R16c`'s east cell) | `R16c` (x 17/18, z 12), locked; lobby (x 18/19, z 12); service corridor (x 18, z 12/13) |
| `W1` | Security Lobby | x 19-20, z 12-13 | `W0` (x 18/19, z 12); spine (x 20/21, z 13) |
| `W2` | Research Spine | x 21-22, z 13-21 (8 x 36 m), a padded round tunnel 5.15 m to the crown (D11) | lobby, both vaults, offices, synth lab, freight entry hall, `W9` |
| `W5a` | Stalker Vault | x 19-20, z 14-15 | vault door to the spine (x 20/21, z 14), shut; observation glass (x 20/21, z 15) |
| `W5b` | Specimen Vault | x 23-25, z 14-16, 8 m tall | vault door to the spine (x 22/23, z 15), shut; observation glass (x 22/23, z 14) |
| `W4` | Research Offices | x 23-25, z 17-18 | spine (x 22/23, z 17) |
| `W3` | Synthesis Lab | x 23-25, z 19-20 | spine (x 22/23, z 19) |
| `W9` | Dock Decontamination | x 21-22, z 22 | spine (x 21, z 21/22); dock (x 21, z 22/23) |
| `W8` | Docking Bay | x 19-24, z 23-25 (24 x 12 m) | `W9` (x 21, z 22/23); moon pool x 21-22, z 24 |
| `W6` | Service Corridor | x 18, z 13-15 | `W0` south edge (x 18, z 12/13); exit vestibule (x 18, z 15/16) |

Room ids are working names and may be renamed before content lands. The vault doors are shut and stay shut in this
change. The player looks in through the **observation glass**: a pane from floor to ceiling, one cell wide, set in
each vault's wall onto the spine, with the vault lit dim behind it (user, 2026-12-03). The juggernaut's vault is two
decks (8 m) tall so its size reads through the glass.
Other rooms take a 4 m deck; the docking bay is as tall as the kit allows.

The **moon pool** is an opening 8 x 4 m in the dock floor with a plain block about 8 x 3 x 3 m standing in it for
Josh's docked sub, so the bay's scale can be judged against it (user, 2026-12-03). The sub's real model comes with the
dressing.

**Kit pieces (task 2.1).** Walls are `wall_plain` in the research palette's white (D9), floors the default `floor`, ceilings `ceiling`.
Observation glass is `wall_glass_partition` on the vault's side (as `R03` owns Lab B's glass), `acoustic: "sealed"`,
with the spine listing that side in `open` and both rooms in each other's `visibleFrom`. Height is the room's
`height` (8 for `W5b` and `W8`, as `slice01`'s tallest rooms). Where an 8 m room meets the 4 m spine, the 8 m room
closes the gap above the spine's ceiling with a `wall_plain` placed by hand on deck 1 (`extraPieces`, `height: 4`):
over `W5b`'s glass (the dock no longer opens onto the spine, D9), which is 4 m tall (`wallParams` height) so the spine looks into
the vault's full height from below. The kit had no opening in the floor: `floor_moonpool` is the dive bay's 2.4 m
lock trunk. Two pieces were added for the blockout: `floor_pool_opening` (a well 3 m deep with a coaming, a rail and
a 2.4 m barrier collider on the sides listed in `rim`, open on the others so two cells make one 8 x 4 m pool) and
`blockout_box` (a plain solid box, here 7.4 x 3 x 3 m standing 1.5 m deep in the pool for the sub). The guard post
desk that stood in the spine between the vault doors was taken out (user, 2026-12-03).

### D4. Freight is turned 180° about the vertical axis

Moving it without turning it leaves its exit south of its entry, so the way back north to `R16c` would cross the entry
hall. Turned 180° its doors face east toward the spine and the exit lies north of the entry.

The mapping, in metres: `(x, y, z) -> (68 - x, y, 76 - z)`, yaws turned by 180°, directions and offsets negated in x
and z. It places `freight_hall` at x 10-17, z 14-19, the entry hall at x 18-20, z 18, and the exit vestibule at
x 18-19, z 16. It is a rigid turn, so stairs, signs and text keep their handedness; a mirror would not.

How: a one-off script in the scratchpad applies the mapping to the freight room files, `doors.json` entries, the level's
freight checkpoints, the freight sequence's positions, and the setpiece fallbacks. The result is reviewed by hand and
committed; the script is not. (`AGENTS.md`: no script writes the level files, so none is kept that does.) The
coordinates in `kit/freight.ts` are sorted first: room-local ones stay, world ones go through the mapping.

**Coordinate audit (task 3.1).**
- `src/world/kit/freight.ts`: all room-local. Every literal is in its piece's own frame (`FREIGHT_FAN`, `HOIST_POSES`,
  `MEZZANINE`, `HOPPER_BOXES`, `HOPPER_LAMP`, `HOPPER_FROM_MASSACRE` and the geometry in each piece); a piece turns
  with its prop's `rot`, and light-slot aims turn with the prop's matrix (`level.ts`). Nothing changed.
- `src/world/setpieces/freightStorage.ts`: world. Every numeric point (`BIN_START` to `STAIR_LUNGE_FROM`, the dark
  drag cues, the vault path, the anchor fallbacks, the catch camera, the player fallback, the search snap: 47 points)
  went through the mapping. World yaws turned by pi (`REVEAL_YAW`, the vault's first yaw, `c1StalkerYaw`), the two
  world offsets were negated (the fallback Stalker beside the player, the crunch beside the grab), and
  `inExitVestibule`'s bounds turned. `atan2` yaws computed from points needed nothing. Added: `outsideHall`, so the
  Stalker ignores a player who has left the hall for the entry hall or the wing.
- `src/world/setpieces/freight/freightHunter.ts`: one world yaw, the restore facing (`placeAt(..., Math.PI)`), turned
  to 0. Its other numbers are relative. `freightThrows.ts`: camera-relative and spin values only, unchanged.
- `src/data/kills.json` `freightAnkleDrag`: the crawl's route faces a world yaw, `face: 180`, turned to 0.
- `src/data/episodes/ep02/sequences/freight_storage.json`: anchors only, no positions.
- Tests: `src/world/freightStorage.test.ts` checks the hall's geometry against itself, so it builds the freight rooms
  turned back to their authored frame (`freight/freightTestLevel.ts`; the turn is its own inverse) and keeps its
  numbers. The set piece tests (`freight/freightStorage.test.ts`, `freightAnkleDrag.test.ts`) run the hall where it
  stands: their hall-frame numbers go through `S`/`SV` and readings come back through `H`; the grille raycast's
  direction is negated. `freightHunter.test.ts`, `freightThrows.test.ts` and `bodyModelRange.test.ts` read no hall
  positions and only needed the level id.
- The freight rooms' map area became `research` (in `slice01`, `dock` is Episode 1's Docking Ring); the palette is
  unchanged, since an area without a palette takes the dock's. Episode 2's freight objectives name `research` too.

### D5. Freight switches on by room, not by level id

The checks on `level.id === 'freight_storage'` become checks that the level has the freight rooms, and "solo" (no
squad) applies while the player is in the freight rooms rather than to the whole level. The freight jumps
(`freight_entry`, `freight_dark`, `freight_booth`, `freight_open`, `freight_cover`) move with it into `research_wing`.

*As built:* a level with the freight hall is `research_wing`, and solo covers all of it, `R16c` included: Josh walks it
alone and Jay's pass will start in it without the squad. Solo hides the mates'
bodies, not the squad's group: a hidden body keeps its weapon light in the scene at intensity 0, so the number of
scene lights, and with it every lit material's program, stays as the loading screen built it. (Hiding the group took
two spot lights out of the scene and recompiled about 20 programs on landing in the wing.)

### D6. Episode 1 cannot reach the wing

The wing is not in Episode 1's level, so nothing has to keep Episode 1 out of it. `D_R16b_R16c` stays shut there, as
in HEAD. In `research_wing`, `D_R16b_R16c` leads to no room and stays shut; `D_R16c_W0` is the copy's door into `W0`.

*As built (7.2):* the door validator and the door builder need a room on each side of every door (`between` names two
rooms; `bodyModelRange`, `bodyStreaming` and the map read both). Rather than teach them a one-room door, the level has
a sealed one-cell stub, `W16b` (cell x 17, z 11, 8 m tall so the door frame keeps Episode 1's height), that only
`D_R16b_R16c` touches. The door is `locked` by script with nothing to unlock it, so the stub is never entered, and
nothing but the door's frame shows it exists. `researchWing.test.ts` checks this.
(*Superseded:* while the wing was in `slice01`, `D_R16c_W0` was locked by script against Episode 1.)

### D7. Debug jumps

Added to the debug jump table: `wing_dock`, `wing_dock_decon`, `wing_lab`, `wing_offices`, `wing_vaults`, `wing_lobby`,
`wing_decon`, `wing_r16c`, `wing_service`, each landing at an anchor in its room facing into it, in the
`research_wing` level (`?debug&level=research_wing&jump=wing_dock`). The freight jumps move to that level too. A wing jump opens every wing door, so the whole
blockout can be walked from any landing. Jumps play as Jay with the squad left behind, since Josh as the player does
not exist yet.

### D8. Story for later changes (recorded, not built here)

The beats in the proposal, plus details settled while exploring:
- Josh carries Batch 47 north toward the train because Voss waits in Lab B (`R04`). This all happens before Episode 1's
  train reaches `R16`, and before Voss dies.
- The papers on the guard post desk (to be dressed in; the blockout has none) give a scientific name, a label only (writing rule 5). Proposed: *Hadalophagus* sp.
  nov. "B-47", echoing Batch 47 and the redacted B-47 report in the sub.
- The muffled vault roars are the juggernaut's existing roars, low-passed and heavy in the bass. Scripted sounds skip
  wall occlusion (`in-world-audio`), so the muffled versions are made as their own assets or by a muffle option on the
  sequence sound cue.
- The fire is seen through the fire shutter's wire glass (flame sprites, flickering light, smoke and a muffled roar of
  fire), not in the open; nothing in the game draws fire today. In Jay's pass the lobby is burnt out.
- Neil Ashby's trail into the freight entry hall is his own blood, and it vanishes between the north racks where he
  crawls out in cutscene 1.

### D9. A sterile white wing behind two decontamination rooms (user, 2026-12-03)

After the first walk the user asked for every wing surface in a clean white, and for a sterilization room before the
wing and another between the spine and the dock.

- **White.** The `research` area palette paints walls, ceilings, trim, pipes, door panels and surrounds in a new
  `sterileWhite` material, floors included (they were a white tile, `sterileTile`, until the user asked for pure
  white floors too; that slot is gone). `sterileWhite` is pure white: not a photo slot
  (a tinted photo texture kept its grey pattern), but a plain material with no texture and a little self-light
  (`STERILE_WHITE_GLOW`, 0.35) so it still reads white after eye adaptation and tone mapping. At 1.0 the doors lost
  their shape. A new palette key,
  `metal`, paints the bare steel that was otherwise always steel: door frame trim and leaf hardware, wall kick plates,
  and the moon pool's coaming, rail and well. Palettes without it keep their steel, so no other area changes. Hazard
  stripes stay (the clean hazard), as do the jamb screens, door signs and glass.
- **Freight keeps its look.** Its rooms stay in the `research` area (for room logic and solo play, D5) but set a new
  room field, `palette: "dock"`, which picks the kit palette in place of the area. Episode 1's rooms are untouched.
- **Decontamination rooms.** `R16c` gives up its east cell (x 18, z 12) to `W0`, so both ways into the wing (the lobby
  and the service corridor) pass through it, behind the one locked door `D_R16c_W0`. The spine ends a cell short: its
  last row (z 22) is `W9`, with a door at each end, and the dock's mouth is a wall. The rooms are plain white cells
  for now; their spray, lights and cycle come with the dressing.
- **Light.** White surfaces under the dark station fog read grey, so the wing's fog turns pale (`#c9d2d6`). The
  lights keep their first strength: brighter, the pure white blew out. The vaults stay dark.

### D10. Windows into every room (user, 2026-12-03)

Every wing room has a window wherever it shares a free wall with a room the player can walk: a `wall_glass_partition`
(sill, floor-to-2.6 m glass, wall above), `acoustic: "sealed"`, owned by the room it looks into, with the neighbour
listing that edge in `open` and each room in the other's `visibleFrom`, as the vault glass is built.

| Owner | Glass edge | Looks out to |
|---|---|---|
| `W4` offices | x 23, z 18, west, beside its door | spine |
| `W3` synthesis lab | x 23, z 20, west, beside its door | spine |
| `W9` dock decontamination | x 22, z 22, north and south, beside each door | spine and docking bay |
| `W1` security lobby | x 19, z 13, west | service corridor |
| `W5a`, `W5b` vaults | as D3 | spine |

The dock (8 m) closes the gap above `W9`'s 4 m glass with a `wall_plain` on deck 1, as `W5b` does over its glass.
`W0` has none: its four walls are `R16b` (Episode 1) and three doors. Freight storage gets none, so the white spine
does not show the encounter's rooms early.

### D11. The spine is a padded round tunnel (user, 2026-12-03)

The user imagined the spine as a round tunnel with white padded walls, with red siren lights evenly down its walls for
later. The grid stays as it is: the tunnel is the spine's ceiling kit, `ceiling_tunnel_padded` (`kit/tunnel.ts`).

- **Profile.** Across the 8 m hall: pads stand straight up 0.35 m in from each wall (`TUNNEL_INSET`, clear of door
  frames and wall faces) to the spring line at 1.5 m, then turn on a circle of radius 3.65 m centred on the hall's centre
  line, so the crown is 5.15 m up. The room's `height` is 5.15, so its flat end walls close the tube.
- **One quarter per cell.** Each cell builds the quarter of the tube on its own outer side, from the floor to the crown,
  given by the new layout field `ceilingParams` (per-cell ceiling params, as `floorParams`): `side` and `opening`.
- **Pads.** Quilted cushions 0.5 m wide, in rows about 0.7 m tall, puffed 6 cm into the hall and flat-topped, with sharp
  seams between. The first pads were 1 m by 1.5 m and soft; seen up close their long rows read as big flat triangles.
- **Openings.** Doors and windows stay on the cell edge where the grid puts them. In front of each the tube has an
  opening 3 m wide up to 3 m (`door`: from the floor; `glass`: above a padded sill at 0.75 m), with reveals back to the
  edge. A test checks every opening stands where a door or a neighbour's glass is.
- **Collision and lights.** The flat walls behind the tube still collide (the tube is no more than 0.5 m in front of them
  below head height); the tube has no collider. Each lit cell's light hangs on the crown in a strip housing. Their
  volumetric shafts are off (`shaft: 0`): under the crown the low-poly shaft cones showed as big see-through wedges.
- **Above 4 m.** The dock decontamination room (4 m) meets the spine's 5.15 m end: a `wall_plain` 1.15 m tall on deck 1
  closes the gap above its glass; doors take the taller room's height already.
- **Sirens.** Six red rotating beacons a side (`transit_rotating_beacon`), 6 m apart from z 53 to 83, on the tube at
  3.3 m, above every opening. They are off and claim no light slot. The beacon kit gained an `event` param; the wing's
  answer `wing:sirens` (`{ on: true }`), so a later change switches them on without touching Episode 1's R16 beacons.

## Risks / Trade-offs

- [Two copies of `R16c` drift apart] → accepted (D1); the room has no props and Episode 1 does not change it.
- [Undoing the move loses another agent's edit to an Episode 1 room] → before restoring `slice01` from HEAD, diff
  every file under the shared copy against HEAD and carry over any change that is not the wing's.
- *Superseded by D1/D2 (the wing left Episode 1's level):* [Episode 1's memory grows with the wing and the freight hall's physics cargo] → measure Episode 1 with
  `?slot=scratch&memprobe` before and after; if it grows past the `runtime-memory` budget, load the freight kit only
  when a wing door first opens.
  *Measured 2026-12-03* (headless Chromium, default quality, `?level=slice01&debug&slot=scratch&memprobe&nosplash`,
  sampled 20 s after landing; this build against HEAD without the wing, at `jump=r05` and `jump=r16b`): GPU texture
  memory +29 MB (+1.7%), GPU buffer memory +29 MB (+18%), decoded audio +11 MB (+1.3%), JS heap used +8-9 MB (+9-10%),
  geometries +426-472, programs +5. The listed measures stay under the 15% the `runtime-memory` spec asks a change to
  explain. Buffers grow most: the freight hall's racks and cargo, built with the level. Loading the freight kit late is
  left for when Episode 1's budget needs it.
- [A coordinate in `kit/freight.ts` or a test is world-space and is missed by the turn] → the freight tests run at the
  new place, and the freight jumps are walked in the browser: the fan, hoist, hopper blood, rack knockdowns and both
  cutscenes.
- [Episode 1 room triggers or sequences fire in the wing] → also moot: Episode 1's level has no wing rooms.

## Migration Plan

Nothing of this change was committed before the split, so the `slice01` move never lands: Episode 1's level stays where
HEAD has it. Each step is its own commit and can be reverted alone: the `research_wing` level with the wing rooms and
doors, the freight move into it with its code changes, the jumps and docs. Reverting the freight move restores the
`freight_storage` level from git.
