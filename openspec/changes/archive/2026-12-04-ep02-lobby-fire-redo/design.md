# Design

## Context

See proposal.md (Why). The current state the design builds on:

- **`fire` prop** (`src/world/kit/fire.ts`): flames are a `THREE.Points` system of round soft discs, smoke a thinner
  `Points` system, a floor glow quad, all driven by one time uniform from the prop's tick; no light of its own (the room's
  lights take pattern `fire`). Used in `W1` (three burning, two smouldering in Jay's act) and Episode 1's `R14e`.
- **Volumetric fog** (`src/render/volumetricFog.ts`, spec `volumetric-fog`): one optional `fogVolume` box per room,
  ray-marched at half resolution (up to 16 steps), density `exp(-h * heightFalloff)` from the floor and cut off over the
  top 38% of the box: a floor-mist profile only. It is lit by up to `MAX_FOG_LIGHTS` (8) lights that
  `Level.collectFogLights` gathers from the visible rooms' pooled light slots and the flashlight. The `fogVolume`
  sequence step fades a room's density scale; `reset()` puts the scale back to 1. Quality `off` (Low) skips the pass.
  It does not leak through glass: glass and the wire glass do not write depth, so the march ends at the room's real
  surfaces and the box clips it to the room.
- **Lobby** (`W1.json`): 8 x 8 m (cells `19..20, 12..13`, x 74-82, z 46-54). `D_W0_W1` is in the west wall's north
  half (z 48); the glass partition to `W6` fills the west wall's south half (z 50-54); the fire door `D_W1_W2` is in the
  east wall's south half (z 52). The fire scene (`wing_lobby_fire` in `wing_breach.json`) sets `wing_fire`, puts `W1`'s
  lights on pattern `fire`, and seals the door; `wing_breach_restore` rebuilds the state on a load.
- **Props** are built by kit generators into a `PieceBuilder`; static parts merge into the room per material, screens
  and moving parts stay dynamic. Props with `shownWhen`/`hiddenWhen` are toggled by flags.
- **CCTV wall** (`cctv_wall` in `src/world/kit/slice.ts`): six canvas-drawn tiles in one draw call, labels by param, one
  live tile following `camera:feed`. It draws canned views, not a real render.

## Goals / Non-Goals

**Goals:**
- The lobby reads as on fire from the fire door window, the `W6` glass partition and from `W7` through the open door,
  and as burnt out when Jay walks through it.
- Everything new is reusable kit or renderer behaviour (smoke volumes, flames, `charred`), not lobby-only code.
- Stay at or above the `render-quality` 30 fps 1% low floor at High while the lobby burns in view.

**Non-Goals:**
- Fire spreading as a simulation, fire damage, or fire the player can walk into in Josh's act (he never enters `W1`
  while it burns).
- A smoke volume in Episode 1's `R14e` (it gets the new flames only).
- Heat haze or refraction through the glass.
- Redressing the rest of `W7` beyond the screens.

## Decisions

### D1. Smoke is a profile of the existing fog volume, not a new pass
The fog volume gains `profile: "smoke"` with `bank` (m below the ceiling where the dense layer ends, default 2.4 in a
3.6 m room, so dense smoke reaches about 1.2 m above the floor) and `haze` (the fraction of density below the bank,
default 0.15). In the march, smoke density is `haze + (1 - haze) * smoothstep(bankBottom - 0.5, bankBottom + 0.3, y)`,
modulated by the existing fbm wisps (scrolled more slowly and upward). Smoke uses a dark albedo (around `#2a2622`) and a
low ambient, so it absorbs what is behind it and takes its colour from the lights, and the per-volume opacity cap
(today 0.92) becomes a uniform so smoke can reach about 0.97.

*Alternatives:* a separate smoke pass (duplicates the march, the depth handling and the lighting); smoke particle
billboards filling the room (overdraw-heavy, and they show sprite edges against the glass); cards on the glass only
(break at the angled views from the fire door and the partition).

### D2. A fog volume can start empty: `startScale`
`fogVolume.startScale` (default 1) is the density scale a volume starts and resets to. `W1`'s smoke volume uses 0, so
it is empty until the fire. The ignition fades it 0 to 1 over 20 s with the existing `fogVolume` step; the breach
restore sets 1 at once after `wing_fire`; Jay's act restore sets about 0.2 at once (a thin haze lit brown by the failing
light). One authored volume serves all three states.

*Alternative:* two volumes swapped by flag. The pass supports one volume per room, and the density step already does
the work.

### D3. Fires feed the smoke as fog-only emitters
`PieceBuilder` gains a fog emitter slot (position, colour, range, intensity function of time), like its sound loops. A
`fire` prop adds one emitter at about 0.6 x its flame height, warm orange, range about 2.5 x its width, its intensity
flickering on the same time base as its flames; `flames: false` adds a dim ember emitter. `Level.collectFogLights` adds
the emitters of shown props in visible rooms to the list it already sends; they light only the fog pass, never
surfaces. The existing pattern-`fire` room lights keep lighting the walls and floor.

*Alternative:* real point lights at the fires. They would light the room too, but they eat the fill and shadow light
budget (Low has 12 fill lights and no shadows), and the room lights already carry the flicker on surfaces.

### D4. `MAX_FOG_LIGHTS` stays 8; emitters rank below lamps only by range
Selection already ranks lights by overlap with the volume. The lobby has two ceiling lights, at most four burning fire
emitters, and the flashlight, which is seven. A test pins the lobby under the cap so a fifth fire cannot silently drop a
lamp.

### D5. Low quality: smoke layers owned by the volume
For each smoke volume, the level builds three or four large horizontal quads stacked under the ceiling, their shader
scrolling fbm noise, dark, alpha scaled by the volume's current density scale. They draw only while the volumetric
quality is `off`, and the quality switch toggles them with no rebuild. They are not lit per light like the volume;
their tint follows the room's current light level and colour, so they flicker orange with the pattern-`fire` lights.

*Alternative:* scale up the fire prop's own smoke points on Low. It is tied to each fire, not the room, and still reads
as wisps.

### D6. Flames: Y-aligned billboard tongues with a procedural flame shader
Each `fire` prop scatters 4-7 flame tongues over its footprint. Each tongue is one quad that turns about the vertical
axis to face the camera (a cylindrical billboard, done in the vertex shader). The fragment shader draws a teardrop mask
eroded by domain-warped fbm scrolling upward, with per-tongue phase and speed, mapped through a temperature ramp (white
yellow, orange, deep red, transparent), brighter than 1 at the root for bloom. Tongues blend over what is behind them,
as the current flames do, because additive flames vanish against the station's pale fog. All of it is driven from the
one time uniform, so there is still no per-frame CPU work but setting it.

Looking down from standing height beside a fire stays good because the tongues' masks are tall and narrow and they are
scattered in depth. A cylindrical billboard never shows a card edge-on from any horizontal angle.

*Alternatives:* crossed static cards (edge-on artefacts at some angles; looking down shows the cross); a flipbook from
a CC0 sprite sheet (needs an asset and credits, and it repeats visibly at a fixed frame count); ray-marched volumetric
flames (too costly for several fires behind glass).

### D7. Embers are tiny points in the fire prop
Embers stay a `Points` system inside `fire.ts`, a few dozen small bright points rising with a curling drift and fading
before the ceiling, driven by the time uniform. The `Sparks` pool in `src/render/fx/sparks.ts` is for ballistic bursts
thrown by events, not a steady upward stream, so it is not reused. (The exploration suggested it; this replaces that
idea.)

### D8. The fire spreads from the desk by events; a load shows it at full
A `fire` prop may take an `id`. On `fire:ignite { id, delay, grow }` it stays dark for `delay` seconds, then grows from
nothing to full over `grow` seconds (tongue height and emitter intensity both scale). Without the event a shown fire is
at full at once, which is what a load or jump needs. The ignition scene emits the events in the same step that sets
`wing_fire`: the desk at once, the bin about 1.5 s later, the sofa about 3 s, the bench about 5 s.

*Alternative:* one flag per fire. It adds story flags to the restore and to the jumps for a few seconds of staging.

### D9. `charred` is a material remap at build time
A prop's top-level `charred: true` (a sibling of `shownWhen`, not a kit param, so it works for any kit) makes the level
remap the materials of the built object before its static parts merge. Each source material maps, cached, to a charred
`MeshStandardMaterial`: base colour pulled to near black with a little of the original value kept so shapes still read,
roughness 1, metalness 0, no emissive, no transparency except glass, which becomes sooty and near opaque. Canvas screens,
sign faces and lamp materials map to dead black glass; dynamic display meshes stop their ticks. Collision is untouched.

The intact and charred copies of each lobby prop are two placements: intact `hiddenWhen: "act_jay"`, charred
`shownWhen: "act_jay"`. Burnt props can also be knocked or sunk lower (a sofa as a frame on a heap) by placing a
`debris_pile` under them.

*Alternatives:* a burnt variant written per prop kit (much more work, and only some kits would have one); a dark tint
overlay (keeps gloss and lit screens, which is the giveaway).

### D10. The lobby layout
```
             N  (z=46)
   x=74 +--------------------------------------+ x=82
        |  SECURITY CHECKPOINT sign            |
        |  [security desk: console_bank,       |
 W0 ==> |   wall screens, paper]               |
 (z=48) |         gate  gate   metal detector  |
        |   . . . route . . . . . . . . . .    |
 z=50   |                               .      |
 W6     |  sofa*      low table    vending  .  |
 glass  |  plant      bin*                  .  |==> D_W1_W2 (z=52)
        |  bench*         notice board (S wall)|
        +--------------------------------------+
             S  (z=54)                * = burns
```
The desk keeps the north wall (the `SECURITY CHECKPOINT` sign stays). The gates and the detector stand across the lane
from `D_W0_W1` east, and the route turns south-east to the fire door, a lane at least 1.4 m wide, which the drag trail's
decals follow. The waiting area takes the south-west quarter, facing the glass partition, so the partition looks onto
the sofa and bench fires and the fire door window looks across them. `guard_lobby`, `wing_fire_core` (moved to the
desk), `wing_lobby_jump` and `jay_lobby_jump` keep their meaning. Exact positions are settled in the browser.

### D11. `W7`'s screens: a `cctv_wall` over the console
A `cctv_wall` hangs on `W7`'s north wall above the rail-comms console, clear of the clock and the beacon, its bottom
above the console's screens. Its labels name wing cameras (spine, dock, synthesis lab corridor, vault doors), and the
`R16` tiles are on static. The canvas wall already animates its tiles, so it costs one draw call.

### D12. Stretch, only if time allows: a live lobby feed in `W7`
A `security_monitor` in `W7` takes a real camera feed of the lobby (camera-feeds, 10 fps, 320x180), turned on with the
call and off when Heins leaves. It is a second render of `W1`, smoke pass included, while it is in view. It ships only if
the 1% lows hold. Its requirement is added to `research-wing` only if it ships.

## Risks / Trade-offs

- [Smoke at half resolution shows blocky edges against the glass frame] → the pass already upsamples with depth
  awareness; check the partition's mullions in the browser and tune the edge fade.
- [16 march steps band visibly in a dense, 8 m deep volume] → jitter is already there; raise the smoke profile's steps
  only on High if banding shows.
- [The dark smoke turns the lobby into a black hole when its lamps fail in Jay's act] → the brown failing light, the
  ember emitters and `ambient` keep it readable; density 0.2 is a starting point.
- [Fog emitters plus lamps exceed 8 in a future room] → the cap test (D4) fails loudly, and selection drops the weakest.
- [Charred remap of a material shared with unburnt props] → the remap clones into a cache keyed by the source material;
  it never edits the source.
- [`researchWing`, `wingBreach`, `wingJayPass` tests pin today's lobby props] → they are updated with the new layout
  and still pin what matters: fires only in `W1`, scorch shown by `wing_fire`, smoulder only in Jay's act.
- [The in-flight `ep02-keeper-and-track-escape` change also describes Jay's burnt lobby on load] → whichever archives
  second reconciles `research-wing`; its text describes the lobby as burnt out, which this change keeps.
- [`W7.json` and the lobby files have uncommitted edits by other agents] → edit the live files, never older copies, and
  stage only this change's hunks.

## Migration Plan

No saves change shape: the smoke density comes from the restores, and the new fields have defaults. Episode 1's `R14e`
fire changes look only. A rollback is a revert of the change.

## Open Questions

- The smoke's exact bank height, haze and colour, and Jay's haze density, are tuned in the browser.
- Whether the bench burns or only scorches is a staging choice made in the browser.
