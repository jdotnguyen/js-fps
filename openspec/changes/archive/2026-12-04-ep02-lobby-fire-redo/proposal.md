# Proposal

## Why

The research wing's lobby fire (`W1`), Episode 2's showpiece seen through the fire door's wire glass and through the
service corridor's glass partition while Josh takes Heins's call in `W7`, reads as three campfires on a clean tile floor
in an empty, tidy room: round glowing sprite blobs, a few wisps of smoke, and the far wall's sign plainly legible.
A room that has burned for minutes is black with smoke to head height, and the fire burns on something. The lobby
itself is a near-empty box (a console, a bench, a sign), and in Jay's act its furniture would stand untouched under the
soot.

## What Changes

- **Ceiling-banked smoke.** The volumetric fog pass gains a smoke mode: dark, light-absorbing smoke densest under the
  ceiling, banking down to about head height and thin below. Fire props feed the pass flame-height light points (not
  scene lights), so the smoke glows and flickers orange from below. The lobby's smoke builds over about 20 s after
  ignition, a load or jump applies it at once, and in Jay's act it is a thin haze. On Low quality, where the pass is
  off, dark smoke cards under the ceiling stand in for it.
- **Flames that read as flames.** The `fire` prop's round point sprites are replaced by noise-shaped flame tongues on a
  few crossed cards per fire, cooling white to orange to deep red, with rising embers. Episode 1's `R14e` fire gets the
  same flames.
- **The lobby rebuilt as a screening point.** A security desk on the north wall, staff gates and a walk-through metal
  detector between the decontamination door and the spine, and a waiting area (sofa, bench, plant, low table, bin,
  notice board, vending machine) in the south half that both glass views look into. The fires burn on that furniture,
  starting at the desk. The route from the decontamination door to the fire door, and the juggernaut's drag trail along
  it, stay clear.
- **Burnt furniture in Jay's act.** A new prop flag, `charred`, draws any prop in charred black materials with its
  screens and lamps dead. In Jay's act the lobby's furniture is charred, with soot, smouldering heaps and the haze.
- **Surveillance screens in `W7`.** A CCTV wall over Heins's rail-comms console, its tiles showing wing cameras, the
  `R16` tiles on static. Optional stretch: one `W7` monitor shows the burning lobby live through a camera feed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `volumetric-fog`: a smoke volume banked from the ceiling, lit from below by fire props, with a Low-quality stand-in.
- `level-kit`: the `fire` prop's flames and embers; fires feed the smoke's light; the `charred` prop flag.
- `research-wing`: the lobby's layout and furniture, the fire burning on it with the smoke building, the burnt lobby
  in Jay's act, and the CCTV wall over `W7`'s console.

## Impact

- `src/render/volumetricFog.ts` (density profile, absorption, fog-only light points), `src/world/level.ts` (fog volume
  and fog light collection), `src/data/types/level.ts` (fog volume fields, the `charred` prop field).
- `src/world/kit/fire.ts` and its test; prop building where the `charred` material swap happens.
- `src/data/episodes/ep02/levels/research_wing/rooms/W1.json` and `W7.json`; `wing_breach.json` (the smoke fade at
  ignition and in the restore); Jay's act restore.
- Tests: `src/world/wingBreach.test.ts`, `src/world/wingJayPass.test.ts`, `src/world/researchWing.test.ts`,
  `src/world/kit/fire.test.ts`, the fog tests.
- Episode 1's `R14e` fire changes look with the new flames (its layout does not change).
- Shares `research-wing` with the in-flight `ep02-keeper-and-track-escape` change, which also describes Jay's burnt
  lobby on load; the two must agree when both are archived.
- Measured against the `render-quality` 30 fps 1% low floor at High while the lobby burns behind glass.
