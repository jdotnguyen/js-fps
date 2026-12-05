# Proposal

## Why

The 2026-12-05 playtest of Episode 2 found ten defects in the research wing that each have a known, local cause. Props are
built with the wrong tilt sign, decals sit behind wall relief, a crack overlay is the wrong size, the freight power-down
leaves `W7` already dark, a corpse pose drives Josh's legs into the floor, and the dock decontamination room keeps
cycling during the emergency. None of these needs a story decision. They are kept together so that the pacing work
(`ep02-wing-pacing`) and the freight work (`ep02-freight-followups`) stay out of the same files.

## What Changes

- **Monitors tilt back.** The `console` prop's monitor (and Episode 1's `power_terminal` screen) tilt their top away
  from the user. Today it tilts toward the user. Every room using either prop changes, Episode 1's included.
- **Office chairs recline.** The `chair` backrest leans back, away from the seat, on both the controllable and the
  static build. This includes tipped chairs.
- **Wall decals sit in front of the wall's relief.** Blood (and any decal stamped on a wall) clears the panels, plates,
  trim and skirting of the wall it is on, so it never vanishes as the player walks up to it. The W4 office blood on the
  north wall behind Petrakis and on the south wall by Hartley is the case found. The dressing standard's "≥ 0.004 m
  proud" rule is restated to measure from the front of the wall's relief.
- **Cracked glass looks like Priya's.** `glass_cracks` is rebuilt to use the same cracked-glass look as Priya's death in
  Episode 1's medbay: impact cracks with depth and a glassy normal, scattered inside the pane. It never extends past the
  pane's frame into the wall, sill or header, and it sits on the pane. The Specimen Vault's (`W5b`) crack overlay is
  re-placed on the observation room's pane.
- **Signs clear wall trim.** `transit_sign` joins the wall-mounted props the clearance test checks. W12's "TRACK
  MAINTENANCE →" sign is lowered below the trim rail.
- **The Port Transfer Vestibule is fixed.** Its "PORT TRANSFER / EVACUATION BERTHS →" sign, whose arrow points at a wall,
  is removed. Lockers line the right-hand (south, z = 66) wall to its east end. The status console moves off the wall
  pilaster that runs through it.
- **`W7` is lit until the call cuts.** Arriving in the Sector Comms Post after freight, its main lights are on mains.
  They drop out, leaving the red emergency light, at the moment Heins's call cuts off, as the spec already says.
- **Josh's body lies like Priya's.** Josh's body in `R16c` uses Priya's slumped corpse pose (`corpseSlumped`), resting
  on the floor against the wall with arms hanging. The authored `corpseWallLimp` pose, whose thighs drive the legs into
  the floor, is removed.
- **Decontamination stands open in the emergency.** From the breach on, in Josh's act and in Jay's, neither
  decontamination room cycles, sprays or locks. Their doors stand open, except the two the story seals: the fire door
  into the burning lobby, and `D_W0_W6` until the `W7` call has played.
- **Heins greets Jay at once on the R16a platform.** As Jay steps onto the platform she turns to him and says her first
  line straight away. She runs down the steps to the train at a jog, about 3 m/s, not a 1.6 m/s walk.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `level-kit`: wall-mounted props, signs and wall decals clear the wall's relief. Monitors and chair backs tilt back.
  Cracked glass stays on its pane and uses the medbay crack look.
- `research-wing`: decontamination stands open from the breach on. `W7` is lit until the call cuts. Josh's body rests on
  the floor. Heins greets Jay on arrival and runs to the train. Office blood and the track sign clear the walls.
- `freight-storage`: the Port Transfer Vestibule loses its sign and gains lockers along its south wall.

## Impact

- **Kit code:** `src/world/kit/props.ts` (console tilt, chair backrest), `src/world/kit/transit.ts` (`power_terminal`
  tilt, `bloodDecalProp` standoff), `src/world/kit/slice.ts` (`glass_cracks`), `src/actors/gore.ts` (the crack
  materials, shared by both), `src/world/kit/types.ts` (`WALL_MOUNTED_PROPS`), and the wall-clearance test.
- **Level data (`research_wing`):** `rooms/W4.json` and `W5b.json`, `W12.json`, `freight_exit_vestibule.json`.
  Sequences `wing_death.json` (the `W7` power state and Josh's body pose) and `wing_arrival.json` (the dock decon
  re-arm). `wing_breach.json`/`wing_death.json` route states (decon doors). `wing_jay_pass.json` (`wing_jay_heins`).
- **Poses:** `src/data/poses/corpse.json` (`corpseWallLimp` removed).
- **Docs:** `docs/surface-dressing-standard.md` (decal standoff rule).
- **Episode 1:** every `console` and `power_terminal`, and `glass_cracks` in `slice01` `R03`, change look. No Episode 1
  data changes.
- **Overlap:** the open change `ep02-ending-and-credits` also edits `wing_jay_pass.json` (`wing_jay_heins`) and
  `R16a.json`. Whichever lands second merges with the other.
