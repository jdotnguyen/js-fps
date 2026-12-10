# Design

## Context

See proposal.md (Why) for what is wrong today, and the delta specs for the required behaviour. These facts about the
current engine shape the approach (surveyed 2026-12-06):

- **Ocean view.** A room shows the sea only through `ocean-zone` markers and only with `"hull": false`.
  - A marker must be a top-level `dynamic` child of its piece. The level scans only `room.group.children`, so a marker
    nested in the dome's group is never found.
  - Today's `C01_conservatory` has no markers and no `hull: false`. The hull plates steel around its 7x7 square, which
    is why its glass is black.
  - Fish per zone are clamped to 4-8, and at most 8 exterior lamps light at once (the nearest 8 win).
  - Custom `exterior-lamp` markers can aim beams, but the piece must build the visible cones itself.
- **Lighting.** The only `DirectionalLight` is the level-wide `keyFill`, with no shadows. Its colour and intensity follow
  the current room's ambient preset.
  - Rooms own only pooled light slots: range up to 40 m, intensity up to 500.
  - The set of real lights must stay constant during play (`render-lighting`).
  - Medium shadows 2 lights; High gives every opted-in visible light an atlas tile.
- **Fog.** Volumetric fog is one authored AABB per room, with a density ramp through `Level.setFogVolume` (or the
  sequence step `fogVolume`). Set pieces have no fog hook.
  - Low has no volumetric fog. Only `smoke` volumes get a Low stand-in (ceiling layers).
  - The room's `FogExp2` density is authored only, capped at 0.3, with no runtime override.
- **Squad.** Behaviours are `follow`, `combat`, `task`, `revive` and `downed`. There is no crouch, no cover-seeking and
  no keeping distance from a threat. Sequences drive NPCs (`npcMoveTo`, `npcFollow` `stay`, `npcAnim`, `say` `from`);
  set pieces do not touch the squad.
- **Footsteps.** `player:footstep {surface, sprint, crouch}` exists. `SurfaceMaterial` has `concrete`, `metal`, `grate`,
  `rubber` and `water`, with no soil. The current encounter ignores the event and guesses speed from position deltas.
- **Props.** Imported props are cloned (shared geometry) and merged into the room's static merge. There is no
  `InstancedMesh`, no `LOD` and no impostors.
  - Trees are about 5.4-5.9k triangles and about 5 MB each.
  - Shrubs and plants are about 1.8-3k triangles each.
- **Room size.** There is no cap on cells or radius; height must be 40 m or less. One Recast navmesh is built over the
  whole level (`cs` 0.1), so a 60 m room adds build time, not a hard limit.
- **Lift.** `LIFT 01` is a sealed column on the tower's north wall (x about -2, z about -6, y 0-36), with closed doors on
  every deck. The only indicator is on Deck 1. The strip at x -10..2, z -10..-6 next to the vestibule is free.
- **Fire bug.** The tank fire burns from load because `fire.ts` has no `lit` param, so `"lit": false` is ignored.
  Nothing emits `conservatory:restore`, so jumps and checkpoints never restore the encounter.
- **Player jump.** `jumpSpeed` 5 with `gravity` 20 gives an apex of about 0.63 m. `stepHeight` is 0.35 m.

## Goals / Non-Goals

**Goals:**
- The dome reads as one bright, warm, enormous sanctuary in the first second through the door.
- Every beat from the top of the stairwell to the Skybridge airlock has a jump, so it can be iterated on its own.
- The stealth runs on rules the player can read: surfaces, gait, mist and Giles's whispers.
- It stays within the existing light, shadow, fog and memory budgets on every tier.

**Non-Goals:**
- A general cover-and-stealth AI for every squadmate. Giles's shadow mode is driven only by this encounter.
- Restyling the Skybridge tube, or changing the relay climax beats.
- A level-wide sun or a scene-wide shadowed directional light.

## Decisions

### D1: Dome footprint and the rooms moved north
- **Footprint.** The dome centre is (4, 32, -40) with floor radius 30 m, so it spans x -26..34 and z -10..-70: cells
  x -6..8 by z -3..-17, which is 15x15. Its south point touches the vestibule's north wall (z -10).
- **Rooms moved.** `B01_entry` moves from cell z -10 to -18. `B01_skybridge`, `H01_relay_gallery` and `H02_hale_booth`
  move 8 cells (32 m) north with it, along with their doors, checkpoints and anchors.
- **Relay constants.** The hard-coded positions in `relayClimax.ts` (`HALE_STAND`, `STALKER_ENTRY`, `OCEAN_WINDOW_POS`,
  `BUOY_POS` and the inline paths) move by -32 m in z. A level-contract test keeps those staging points inside their
  rooms.
- **Alternatives.**
  - Grow the dome to the east and west and keep the north exit at z -38: impossible, because a 30 m radius would overlap
    the stairwell tower.
  - Offset the dome so the vestibule enters on its side: breaks the straight walk south to north the story uses.
- **Dome height.** About 28 m to the crown (the room `height` is 30). The trees stand 12-18 m tall, so the canopy is
  something to look up into.

### D2: The dome kit is rebuilt as a ring of glass zones
`conservatory_dome` is rewritten for radius 30:
- **Glass and ocean.**
  - Glass ribs and panes run all the way around.
  - The room is `hull: false`.
  - 8 `ocean-zone` markers, one per 45° arc, are each added as top-level `dynamic` children so the level finds them.
    That gives 8 fish batches spread around the ring.
- **Floodlights.**
  - About 10 custom `exterior-lamp` markers aimed outward and down at fish lanes, with cone meshes built by the piece.
    Only the nearest 8 light at once, which suits a player who can only face part of the ring.
- **Walkway and handrails.**
  - The walkway is a 4 m wide ring (radius 26-30 m) raised 1.2 m above the forest floor, with a `grate` collider.
  - Ramps go down at the south entry, the lift lobby, the console, the tank and the north exit.
  - The handrail looks about 1.0 m tall. Its collider stops low enough that a jump clears it (D4).
- **Forest floor.** A `soil` collider (D6) with stone paths.
- **Machinery.** The climate console, O2 manifold, irrigation valve and lift indicator are built as detailed meshes, not
  plinth boxes.
- **Materials.** Clean painted steel, frosted glass and soil, set up by `threejs-aaa-graphics-builder` (D3, D5).
- **Alternative.** Keep the grid walls and dress them as glass: rejected, because the user asked for a real circle and
  the grid corners show.

**Notes: art-direction brief (task 1.2; guidance, not new decisions).** Baseline shots, shot list and pixel metrics:
`conservatory-baseline/` in the scratch folder (`shots.json`, `capture.mjs`, `metrics.json`), High and Low, 1600x900.
- **Baseline score (High, scorecard 0-3):** art direction 1, the dome as hero space 1, interactables 1, world 1.5,
  materials 1, lighting 1.5 (0 on Low), VFX 1. Stalker and HUD not scored (stills, overlays hidden). What drives it:
  - The glass reads as a painted teal wall, with no sea, beams or fish (contrast 44 at the glass).
  - The trees read as bare and dead, and there are only six of them.
  - The floor is flat green, the walkway is untextured grey, and the rocks glitter (specular aliasing).
  - The console is a plinth box with a screen, the tank two red capsules, and the tank fire burns from load.
  - On Low the dome is nearly black (mean luminance 4-8 of 255). Deck 9 is black on High (2 of 255).
- **Palette.** Warm inside, cold outside, with the glass as the line between them.
  - Inside: warm white key (about 3400 K, `#fff1d6`) and living greens from deep `#3f6a2e` to backlit `#a8c86a`.
  - Ground: dark loam soil (`#3b2a1c`) and warm grey stone paths (`#a49a88`).
  - Walkway: pale painted steel (`#c9cfc4`) over a dark grate (`#2b2f2e`), with safety-yellow kick strips as the
    only saturated accent.
  - Outside: sea from deep teal to ink (`#06222b` to `#020a0e`), with cool cyan-white floodlight beams (`#bfe9ff`).
- **Glass.** It is clear, not filled in.
  - Low roughness, a faint teal tint and a faint interior reflection, so the sea, beams and fish read through it.
  - Thin dark steel ribs. An optional frosted band along the lowest metre hides the walkway's join to the ring.
- **Ground.** No flat colour anywhere.
  - Soil gets texture with leaf-litter and moss variation, and stone-flag paths get edges and joints.
  - Rocks keep their roughness at 0.6 or more, so they stop glittering.
- **Foliage density.** Alive and layered, never bare.
  - About 60-80 full-leaf canopy trees 12-18 m tall, a shrub midstorey, and hundreds of ferns and undergrowth.
  - Paths of 1.2 m or more between trunks.
  - One clear sightline from the entry through the clearing to the north exit, so the reveal frames depth.
- **Walkway.** A deliberate, loud metal route that reads apart from the soft forest.
  - A 4 m grate ring with a painted edge beam and toe kicks.
  - A rail about 1.0 m tall with posts about every 2.5 m, and a cheap emissive strip under the rail so the walkway is
    never black.
- **Vestibule (beat 2).** A cold steel pressure lock that promises the warmth beyond.
  - Keep the cool teal key (`#b8ece0`).
  - Add a warm amber bar of light under the dome door (`#ffcf8a`), condensation on the door and frame, and a pressure
    gauge or status lamp.
  - Today it reads as a plain corridor, and the dome shows through only once the door opens.

### D3: Light: one grow-light "sun" plus an ambient preset
No room may own a directional light, and the light set must stay constant. So the sun is built from what rooms can own:
- **The sun.** One pooled ceiling slot at the crown, at intensity and range near the caps (500, 40 m), with a wide
  custom cone aimed straight down. It is the room's main shadow light, with `priority` set so it wins Medium's 2
  shadow slots. A large emissive sun-disc mesh with bloom sells it as the source.
- **Fill.** A new `conservatory` ambient preset raises `keyFill` and the hemisphere fill to a warm, bright level while the
  player is in the dome. It is lerped like every other preset, so the change from the dark stairwell is a felt rise in
  light.
- **Ring lights.** 6-8 low-intensity, shadowless ceiling slots around the ring keep the walkway from going dark. Today
  its edges are black.
- **Alternatives.**
  - A room-owned `DirectionalLight` with shadows: violates `render-lighting` and doubles shadow cost.
  - Many shadowed spots: blows the Medium budget.

**Notes: sun and light targets (task 1.2; guidance, not new decisions).**
- **Sun.** One warm emissive disc, 3-4 m across, at the crown.
  - Its cone should cover at least the clearing (about 18 m radius), with the canopy breaking its shadow into dappled
    light. Today's eight ceiling bars plus a small oculus read as stage lights, not a sun.
  - Bloom belongs on the disc only, not on every fixture.
- **Brightness targets.** Measured by `metrics.mjs` on the baseline poses (mean luminance of 255; baseline in brackets):
  - Reveal shot: 90 or more on High (71) and 50 or more on Low (8).
  - Walkway shot: 45 or more on High (38).
  - Glass shot contrast: 90 or more (44), because floodlit fish add the contrast.
  - On Low the ambient preset has to carry the dome on its own: the baseline Low reveal is 95% near-black pixels.

**Notes: why the rebuilt dome was dark (playtest bug 5, fixed 2026-12-09).**
- **Root cause.** Episode 3 starts with Episode 1's flags, `station_power: backup` among them, so `action_restore` puts the
  station on backup power. Under backup every room's ambient was swapped for `BACKUP_AMBIENT`, so the `conservatory`
  preset never applied. The dome was lit only by its pooled lights, and eye adaptation sat on its 1.6 ceiling.
- **Own circuit.** An ambient preset can set `ownCircuit`, which keeps it under backup power. Only `conservatory` sets
  it; its lights were already `backupScale: 1`.
- **Own exposure.** With its ambient back, adaptation pulled the dome down to the 0.7 floor, to the station's neutral
  grey. A preset can now set `exposure`, which scales the adaptation key. It eases with the rest of the preset and is 1
  for every other preset (unit tested). `conservatory` uses 2.6.
- **Retune.** The hemisphere ground is a lighter green bounce (`#8a8752`), so leaf undersides and trunks under the
  canopy are not murky. The glass adds a Fresnel reflection of the warm forest, the floodlight beams are brighter, and
  the lift lobby's key light is 90 (was 14), so the Stalker steps out of the lift in full light.
- **Measured** (`fix-M` in the scratch folder, 1600x900, the same poses before and after; mean luminance of 255):

  | Shot | High | Medium | Low | Before (High / Low) |
  | --- | --- | --- | --- | --- |
  | Reveal (target 90 High, 50 Low) | 94.5 | 94.6 | 93.4 | 38 / 41 |
  | Walkway (target 45) | 127 | 127 | 91 | 90 / 55 |
  | Bench view | 98 | 101 | 98 | 25 / 29 |
  | Tank | 102 | 101 | 98 | 42 / 45 |
  | Glass contrast, p95-p5 (target 90) | 153 | 152 | 156 | 95 / 95 |

  The old `metrics.mjs` is gone, so the glass contrast here is the p95-p5 luminance spread. Its RMS contrast rose from
  30 to 48.

### D4: Handrails you can jump over
Jump apex is about 0.63 m. The handrail keeps its visual height (about 1.0 m), but its collider is a low kerb whose top
is below what a standing jump clears. A unit test asserts this bound against the motor's numbers.
- Coming back up from the forest, the walkway is 1.2 m above the floor, more than a jump can reach. So the player
  returns by the ramps, and the walkway stays a deliberate, loud route.
- **Alternative.** A mantle ability: out of scope.

### D5: Dense forest through an instanced scatter kit
One JSON prop per plant does not scale to a dense 2,800 m² forest. A new `foliage_scatter` kit piece takes:
- the imported prop kinds and their weights,
- a seed, a density, the scatter radii,
- exclusion zones (the paths, the clearing, the walkway, the machinery, the bench spots).

It places plants with Poisson-disc spacing. Each placement keeps a walkable gap of 1.2 m or more between tree trunk
colliders, and the placements are deterministic from the seed.
- **Rendering.** Each kind renders as one `InstancedMesh` per material, sharing the imported GLB's geometry.
- **Distance.** Trees farther than about 25 m switch to a cheaper LOD: a decimated mesh or crossed cards baked from the
  GLB.
- **Colliders.** Only tree trunks get them (the existing trunk recipe). Undergrowth is not solid.
- **Budget.** A triangle-and-bytes budget in the scatter kit is unit tested as a bound under `runtime-memory`. As a target,
  about 60-80 trees and a few hundred undergrowth instances within the current imported-prop byte budget, because
  instances add no bytes.
- **Benches and hero trees.** The benches (4-6), Giles's bench and a few hero trees near the clearing stay hand-placed in
  `C01_conservatory.json` for composition.
- **Alternatives.**
  - Hand-place every plant: hundreds of JSON entries, and impossible to retune.
  - Merge all copies into the static merge: triangle cost scales and there is no LOD.

### D6: Surface noise model and the soil surface
- **Soil.** `soil` is added to `SurfaceMaterial` and to the footstep sounds, as a soft, quiet step.
- **Hearing.** The encounter drops its position-delta speed guess and listens to `player:footstep`. Radii come from a
  table keyed by surface and gait. As a starting point:
  - `grate` and `metal`: walk 9 m, sprint 16 m, crouch 3 m.
  - `soil`: walk 2.5 m, sprint 7 m, crouch 0 m.
  - `concrete` (paths): walk 4 m, sprint 9 m, crouch 1 m.
- **In mist.** Walking and crouching are muted, and sprinting is cut to 2 m.
- **Tests.** Only the orderings in the spec (walkway louder than soil; crouch < walk < sprint; sprinting in mist is still
  heard up close) are unit tested. The numbers themselves are tuned in the browser.
- **Alternative.** Reuse the infected director's `noise()` radii: a different creature, different tuning.

### D7: The blinding mist
- **Volume.** `C01_conservatory` gets a tall `smoke`-profile fog volume, dormant at density 0. Its `heightFalloff` is
  large enough to fill the canopy height.
- **Hook.** `SetPieceLevel` gains an optional `setFogVolume(room, scale, seconds)` hook, wired to
  `Level.setFogVolume`. The encounter ramps it to whiteout in about 1.5 s when the sprinklers start, and back to 0 over
  about 3 s when they stop.
- **Low tier.** Volumetric fog is off there, so the level gains a runtime override of the room's `FogExp2` density:
  `setRoomFog(room, density, seconds)`, which lerps and is restored on reset. The same hook drives it on every tier as
  a safety net under the volume.
  - At density 0.3, an object 4 m away is about 24% visible, which matches "about 3-4 m".
  - **Why Low did not blind (playtest bug 4, fixed 2026-12-09).** The `FogExp2` reached 0.3 on Low, but two things
    drew without it:
    - The 12 additive sprinkler cones. Scene fog mixes an additive material toward the fog colour, so the far cones grew
      brighter. They lit the canopy as a white band, with the fogged trees in front of it as silhouettes. The cones now
      fade to nothing with the fog.
    - The Low smoke stand-in layers, a `ShaderMaterial` with no fog, 20-30 m up. They now take the scene fog. In the
      other smoke room, `W1`, at density 0.008 and a few metres away, the change is under 0.2%.
  - **Result.** Low whiteout: edge density 0.072 → 0.039 and p95-p5 spread 157 → 67. Shapes past about 4-5 m are gone,
    as on High. The dome clears as before once the burst ends.
- **Flashlight.** Its clear zone of 1-3 m is kept, so the player is not blind at arm's length.
- The sprinkler cones and spray from today's kit stay as dressing.
- **Alternative.** Particle-only mist: does not hide anything at 4 m and costs fill rate.

### D8: The lift climb and the lift lobby
- **Changed by D15.** The lobby is now the closed, dark head of the shaft, and the doors stand in the dome wall; the
  tower keeps a plain wall on Deck 9. The timeline below still holds.
- **Lobby.** A new one-cell room `C00_lift_lobby` sits in the free strip north of the tower (cell x -1, z -2). It joins
  the back of `LIFT 01` to the dome's south walkway, so the Stalker comes out close to the way the player came in.
- **Tower changes.** `stairwellTower.ts` gets rear lift doors on Deck 9 facing the lobby. Their front doors on the shaft
  side stay sealed.
- **Indicator.** A deck indicator panel (lamps 1-9) hangs above the lobby arch, visible from Giles's bench.
- **Timeline.** Data-driven, not hard-coded: a list of deck times with the gaps shrinking (about 6 s, then down to about
  1.2 s). Each deck fires a lamp, a positional bang and cable sound from the shaft. Giles's radio hail sits between
  decks 3 and 5, with static back.
- **Pry-open.** The lobby doors are pried apart with a scripted door animation, then the encounter enters
  `reveal_cutscene`.
- **Alternative.** A duct entry: the user chose the lift for its set-up and slow build.

### D9: Walk-past as a sequence, the Stalker as a set piece
- **The sequence.** The walk-past camera and characters live in a new sequence,
  `src/data/episodes/ep03/sequences/conservatory_walkpast.json`. It uses the existing steps: `playerLookAt` framing,
  `npcFollow stay`, `npcAnim` crouch freeze on Giles, `say` with `from: npc:giles` for the static burst, and the
  cutscene lock.
- **The set piece.** It still owns the Stalker's motion and timing, and starts and joins the sequence through events.
  This keeps the authored framing in data and the creature logic in code.
- **The moving shot (added after the final check).** From the pause until the Stalker is past, the set piece sends its
  head position every frame (`conservatory:walkpast_frame`) and the camera eases after it. A fixed `playerLookAt` point
  lost it, because the side it passes on depends on where Giles's radio is.
- **Static burst.** A positional handheld sound on Giles, following the diegetic-comms rule.
- **Alternative.** All in code: today's movement lock without camera work, which is the problem.

### D10: Giles's shadow mode
- **The mode.** A scripted squad mode `shadow`, entered and left by the encounter through an event and squad API. Giles
  is held `scripted`, uses a crouched move pose, and picks his next spot from authored `cover` anchors in the room
  (about 20 around the forest).
- **Scoring.** Each spot is scored by its distance to the Stalker (inside the 8-14 m band), a cover blocker between them
  (a tree trunk collider on the line) and its path length.
- **Re-planning.** He re-plans when he leaves the band, at most every 1.5 s.
- **Whispers.** Hints play from a small set of trigger rules (Stalker turning to face the player within 10 m; mist ending
  in 3 s; player on the walkway within 12 m of the Stalker), each gated by a minimum interval. They play quietly at
  Giles's position.
- The Stalker excludes Giles from hearing and catching.
- **Alternative.** A general cover AI: a non-goal.

### D11: The Stalker moves on the navmesh
- **Movement.** Patrol, alert and the lure use `level.navGraph().findPath`, as the freight hunter does, with
  `NAV_RADIUS` matched to its body.
- **Patrol points.** Authored anchors across the forest and walkway replace the fixed 14-waypoint ring.
- **Fallback.** If no path is found, it waits at its current spot rather than walking straight.
- **Nav at Deck 9.** The fallback nav graph's grid fill stops at the spawn deck. So the dome kit supplies `b.nav` points
  dense enough (a ring plus a forest grid) for the no-navmesh fallback.

### D12: Framing the Flight 8B collapse
When `stairwell:collapse_8b` fires, the chase calls `playerLookAt` on the flight for about 1.5 s, under a short
cutscene lock. Sparks and an emissive glow light the falling span. A low-pass "ringing" duck runs for about 2 s before
Giles's line. A new jump `stairwell_top` restores `collapsed` and lands at `cp_stairwell_top`.

### D13: Restoring on jumps and checkpoints, and the dormant fire
- **Fire.** `firePiece` gains a `lit` param (default `true` for existing users). With `lit: false` it stays hidden, gives
  no light and stays dormant until `fire:ignite`, including after `level:reset`.
- **Restore.** The session emits `conservatory:restore` for the Conservatory checkpoints and the jumps `conservatory`,
  `conservatory_lift`, `conservatory_stealth` and `conservatory_clear`, as it already does for `stairwell` and `relay`.

### D15: Second look at the dome: black water, a closed lift, clear paths
From the user's playtest of the rebuilt dome.
- **Water.** The teal came from the panes' tint and sheen, so the glass is now near-black and almost clear. The flakes
  were marine snow drawn on floodlight beams: the dome's fish zones also counted as station windows, so each got the
  hull's snowy lamps. A zone can now say `floodlights: false`, and the dome's own beams carry no snow.
- **Ground outside.** The station's sea floor is 36 m below this deck, beyond any lamp. The dome gets its own rock shelf:
  about 3.6 m below the deck at the glass, climbing 3 m to a ridge some 12 m out so it shows over the waist panels from
  the walkway, then falling into the dark. It drops away to the north, so the Skybridge still crosses open water.
- **Wall.** Solid panels to 1.0 m, glass above, and a solid band where the knee wall meets the cap. The bays beside the
  doorways are solid to the band.
- **Lift.** The tower's rear doors stood off the lobby's centre behind an open arch, so the room and the sea showed past
  them. The doors now stand in the dome wall, shut, centred on their ramp and path, with a near-black shaft head behind.
  The dome owns their colliders and opens them on `conservatory:lift_doors`.
- **Trees.** Plants were centred on their crowns, up to 4 m from their trunks. They are now centred on the trunk foot,
  with the sand skirt sunk. Roots keep off paths, ramps and pads, low limbs stay inside the rail (`rail`) and crowns
  inside the glass (`rim`). `island_tree_03`, a mangrove on a 14 m2 sand slab, is no longer planted.
- **Machinery.** The console, tank and valve stand on raised concrete pads (0.15 m, a step) in a steel frame, each with a
  stone spur to the path. Loose cylinders stand strapped in a rack.
- **Benches.** Four, on the paved circle, facing its middle.
- **Birdsong.** Six PA speakers play recorded birds and woodland while the calm music plays. They die with the first bang.

## Risks / Trade-offs

- **[Risk] Draw calls and memory from a dense forest.** Mitigations:
  - Instancing plus distance LOD.
  - A scatter budget tested as a bound.
  - A memory check with `?slot=scratch&memprobe` on the conservatory jumps.
  - `threejs-debug-profiler` checks draw calls and triangles in view from the walkway.
  - **Measured 2026-12-06** (task 4.4; production build, headless Chromium on the D3D11 GPU, 1600x900, vsync off).
    The forest is 63 canopy trees (20 of them placed beside cover spots), 79 mid-storey shrubs and 331 undergrowth
    plants: about 640k triangles if every plant drew at full detail, against a tested bound of 900k. Draw calls and
    triangles count every GL draw in a frame (shadow, normal and post passes included):

    | Tier | View | Draw calls | Triangles | Shadowed spots | Frame |
    | --- | --- | --- | --- | --- | --- |
    | High | walkway | 629 | 1.71M | 2 | 6.8 ms |
    | High | clearing | 272 | 0.92M | 0-2 | 3.8 ms |
    | Medium | walkway | 623 | 1.71M | 2 | 5.4 ms |
    | Medium | clearing | 260 | 0.89M | 2 | 2.7 ms |
    | Low | walkway | 262 | 0.68M | 0 | 2.6 ms |
    | Low | clearing | 227 | 0.81M | 0 | 2.3 ms |

    With vsync on, every view holds 60 fps (17.2-17.5 ms) on every tier. The LOD distances stay as designed: trees
    switch to their far copy at 26 m, shrubs cull at 38 m and undergrowth at 24 m. The density stays at the count above.
    - Memory (`?slot=scratch&memprobe&jump=conservatory`, High, after load and at the walkway and the clearing,
      unchanged between them): JS heap 207 MB, GPU textures 3,276 MB in 454 textures, GPU buffers 32 MB in 4,171
      buffers, decoded audio 578 MB, 1,017 geometries.
    - The scatter loads no model the room did not already load: its kinds are the imported trees, shrubs and plants
      the room placed one by one before. It adds only instance matrices and the three trees' thinned far leaf copies,
      well under 1 MB. So no figure rises by 15% or more.
  - **Re-measured 2026-12-09** after the brightness fix (bug 5). The fix adds no light, draw or pass: a preset change,
    a glass shader term, brighter beams and a brighter lobby light. Same build and GPU, 1600x900. Draws and triangles
    are per frame over every pass (`renderer.info` reset each frame; these poses, so not comparable to the table
    above):

    | Tier | View | Draw calls | Triangles | Shadowed spots | Frame, vsync off (mean / p95) |
    | --- | --- | --- | --- | --- | --- |
    | High | walkway | 214 | 0.53M | 0 | 9.4 / 20.9 ms |
    | High | clearing | 252 | 0.80M | 2 | 9.4 / 21.3 ms |
    | Medium | walkway | 208 | 0.53M | 2 | 9.6 / 22.5 ms |
    | Medium | clearing | 246 | 0.80M | 2 | 9.4 / 21.2 ms |
    | Low | walkway | 189 | 0.53M | 0 | 9.3 / 20.7 ms |
    | Low | clearing | 227 | 0.80M | 0 | 9.3 / 20.3 ms |

    With vsync on, the `?perf` overlay reads 57 fps (1% low 54, 17.4-17.5 ms) at both views on every tier, as before.
- **[Risk] One shadowed sun cannot shade a 60 m room on Medium.** Mitigations: the ambient preset carries the brightness;
  the sun is the single shadow priority; the ring fills have no shadows. On Low, with no shadows, it relies on contrast
  in the materials.
- **[Risk] The 8-lamp exterior cap leaves dark arcs behind the player.** Mitigation: lamps sit on the arcs the player
  faces at each beat (the entry view, the bench view, the console).
- **[Risk] A larger navmesh makes level load slower.** Mitigation: measure the build time. If it is too slow, coarsen the
  dome's collider slabs (one floor disc, not many boxes).
- **[Risk] A whiteout on Low via `FogExp2` also fogs the whole room's far view.** Accepted: the dome is the whole view
  during the burst.
- **[Risk] Moving the north rooms breaks relay tests or the relay buoy credits.** Mitigation: a level-contract test for
  room adjacency and staging points, then a browser pass on `?jump=skybridge`, `relay_climax` and `relay_post_flood`.
- **[Trade-off]** The handrail collider is lower than its look. Players may notice clipping when vaulting. This is
  accepted for jump-over freedom.

## Migration Plan

Episode 3 is `comingSoon`, and no saves exist at the moved positions. Its checkpoints move with the rooms. Old scratch
saves in the moved rooms are not migrated.

## Open Questions

- The exact count of trees and undergrowth instances, set in the browser within the tested budget.

## Decided during capture

- The calm dome music is a new short loop made for this breather (the roadmap calls for calm music here, and Episode 3
  has no calm cue). It fades out at the first bang from the lift shaft.
