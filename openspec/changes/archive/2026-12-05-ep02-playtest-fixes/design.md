# Design

## Context

Each fix has a cause traced in code during the 2026-12-05 exploration. The facts the decisions rest on:

- **`console`**: `src/world/kit/props.ts:86`. Its housing assembly is tilted `rotation.x = -0.26`. The display faces −Z,
  and the keyboard and user are on −Z, so −0.26 brings the top of the screen toward the user.
  - `power_terminal` (`src/world/kit/transit.ts:1146-1153`) has the same mistake: `-0.22`, display on −Z.
  - `console_bank` (`slice.ts:2789-2810`, +0.2) is correct and is the reference.
- **`chair`**: the backrest is placed by `inFrame(f, 0, 0.82, 0.22, -0.12, 0, 0)` at `props.ts:124` (pushable, merged
  geometry) and `:142` (static and `tipped`).
  - The back is on +Z and the seat's front on −Z, so −0.12 leans the back over the seat.
  - The `pilot_console` chairs (`diveBay.ts:985`) also use −0.12, but their back is on −Z, so they are correct and stay
    as they are.
- **Wall blood**: `bloodDecalProp` (`transit.ts:2205-2258`) stands its planes 0.008–0.021 m off its own origin. Rooms
  place that origin 0.01–0.02 m off the nominal wall face. The wall finishes stand further out:
  - `panelWall` (`detail.ts:106-135`): panels 0.06 m proud.
  - `plainWall` (`detail.ts:90-103`): plates 0.04 m proud.
  - `wallBase` (`detail.ts:51-66`): trim rail 0.06 m, skirting 0.03 m, pilasters 0.16 m.

  The blood is therefore behind the relief. `polygonOffset` (−4/−4) pulls it forward by a depth-buffer amount that is
  large at distance and small up close, so it shows far away and vanishes near.
  - The cases found are `W4.json`'s `w4_north` (66.26) and `w4_south` (73.74).
- **`glass_cracks`** (`slice.ts:995-1017`, material `slice.ts:459-517`) is a single canvas plane with white strokes: no
  normal map, no `polygonOffset`, `DoubleSide`.
  - `W5b.json:24` sizes it 3.9 × 3.4 at y 1.9 and z 54.27. The pane it should cover is 3.9 × 2.25 at y 1.475 and
    z ≈ 53.85 (`glassPartition`, `structure.ts:382-400`).
  - Priya's cracks are the gore system's glass marks (`src/actors/gore.ts:144` `drawCrack`, `:243` `crackNormal`,
    `:672` `crackMaterial`, `:697-754` placement). Each is a 0.7 m mark 0.004 m off the glass with a second copy
    0.012 m behind for depth, `MeshStandardMaterial` with an alpha map, a normal map at scale 1.2 and roughness 0.05.
  - Episode 1 uses `glass_cracks` in `slice01` `R03` (×3) and `R07` (×2), all at the default size.
- **`W12`'s "TRACK MAINTENANCE →"** `transit_sign` (`W12.json:170-185`, y 2.4, height 0.45, standoff ≈ 0.052 m) is
  crossed by `wallBase`'s trim rail at 2.52–2.58 m, which stands 0.06 m proud.
  - `transit_sign` is missing from `WALL_MOUNTED_PROPS` (`kit/types.ts:288`), so the clearance test never sees it.
- **`freight_exit_vestibule.json`**:
  - The sign: line 26, `freight_sign` "PORT TRANSFER / EVACUATION BERTHS →" on the east end wall, whose arrow points at
    the z = 66 wall.
  - The lockers: `locker` ×3 at (74, 65.62).
  - The console: `console` at (74, 62.58). The z = 62 wall tile of cell (19,16) has its pilaster at x ≈ 74.11, which
    runs through it.
- **`W7` power**:
  - The freight set piece's `essentialPower()` (`freightStorage.ts:518-524`) emits `freight:power {on:false}`.
  - `session.ts:1495-1497` then calls `Level.setPower('backup')` on the whole `research_wing` level.
  - `Level.setPower` (`level.ts:2814-2849`) zeroes every non-backup light and turns `off` emergency slots to `steady`.
    So `w7_l_west`/`w7_l_east` are already out and `w7_backup` already red when Josh arrives.
  - Nothing in Episode 2 sets `mains` again.
  - The `power` sequence action (`src/script/actions.ts:919`) sets it and saves it in the `station_power` flag.
- **Josh's body**: spawned by `wing_death.json:314` (`wing_jay_state`) with pose `corpseWallLimp`
  (`src/data/poses/corpse.json:891-912`). That pose's thighs sit below 90° (74°/86°) with a deeper pelvis drop
  (−0.86), which drives the shins into the floor. Its upper arms and forearms have positive X, which raises the arms.
  - Priya's pose is the shared `corpseSlumped` (`corpse.json:3-81`).
  - Joint angles are in the shared canonical space and already run on Petrakis, Kerrigan and Ruiz.
- **Decontamination**:
  - `W9` cycles through `wing_arrival.json`. `wing_decon_arm` (on `room:entered W8`, no `unless`) arms it, and
    `wing_dock_decon` (the `wing:dock_decon` trigger, `once:false`) locks, sprays and reopens.
  - Jay enters `W8` in his act, re-arms it, and is cycled.
  - `W0` has no cycle. Its doors are set by `wing_route_state` (Josh after `wing_fire`) and `wing_jay_state`.
- **Heins at `R16a`**: `wing_jay_heins` (`wing_jay_pass.json:581-683`) is `spawn`, then
  `npcMoveTo heins_r16a_train via heins_down speed 1.6 wait:true`, then `npcLookAt player`, then `say
  wing_heins_train_01`.
  - At 1.6 m/s the jog weight is about 0 (`mocap.ts:441`, `smoothstep(1.55, 2.75, speed)`), so she plays her walk clip.

## Goals / Non-Goals

**Goals:**
- Fix each defect at its cause, in the kit where the kit is wrong, so every room using the piece is fixed.
- Add a test wherever the cause is a rule that could be broken again (tilt signs, decal standoff, sign clearance, crack
  bounds, decon in the emergency).

**Non-Goals:**
- Story or pacing changes in the wing (`ep02-wing-pacing`), and freight objectives, sounds and the Stalker
  (`ep02-freight-followups`).
- The R16a ending beat and its cut (`ep02-ending-and-credits`). This change only moves Heins's greeting and run, ahead
  of it.
- Re-authoring Episode 1's data. Episode 1 picks up the kit fixes and nothing else.

## Decisions

### D1. Flip the tilt signs in the kit, and pin them with a geometry test

- Change `console` to `+0.26`, `power_terminal` to `+0.22`, and the chair backrest to `+0.12` (both builds).
- A kit test builds each prop and checks the sign from the geometry, not from the constant:
  - **`console` and `power_terminal`:** the top edge of the screen sits further from the user side (more +Z in local
    space) than its bottom edge.
  - **`chair`:** the top of the backrest sits further from the seat centre than its base.
- Alternative: rotate the props in the room data. Rejected: the error is in the piece, and Episode 1 has the same
  mistake in eight rooms.

### D2. Wall decals measure their standoff from the wall's relief

The kit knows each wall finish's relief: the panel depth, the plate depth, the trim and skirting bands and the pilaster
positions. A wall `blood_decal` (and any wall-mounted decal) asks the wall it is placed against how far the relief
stands out over the decal's footprint, and puts its planes 0.004 m in front of that. A decal over a pilaster either
steps forward over it or is trimmed at it. [Proposed]: trimmed, since a decal floating 0.16 m off a flat panel next to a
pilaster reads as a sticker.

- `polygonOffset` stays as a tie-breaker only.
- The `W4` placements need no hand-tuning once the kit does this. The test places blood on `wall_panel` and `wall_plain`
  tiles and checks every stamp plane is in front of the frontmost relief under it.
- `docs/surface-dressing-standard.md` line 53 is rewritten to "Decals sit ≥ 0.004 m proud of the frontmost relief of
  the surface (panels, plates, trim), not the backing plane".
- Alternative: move each decal out by hand. Rejected: the same trap is waiting on every panelled wall in both episodes.

### D3. `glass_cracks` is rebuilt from the gore system's crack marks

- `gore.ts`'s crack canvas, normal map and material builder are moved into a small shared module (for example
  `src/render/glassCrack.ts`) that both `gore.ts` and the kit import.
- `glass_cracks` then lays 3–6 [Proposed] impact marks, seeded by `seed`. Each is 0.5–0.9 m across with a random roll,
  and the depth copy sits 0.012 m behind it, as in gore.
- The marks sit within the pane rectangle, which defaults to the glass partition's pane (3.9 × 2.25, centre y 1.475).
  Each mark is clipped to that rectangle in its UVs, so a mark near the edge is cut at the mullion and never spills onto
  the frame.
- The piece stays hidden until `glass:set cracked`, as today.
- `W5b`'s entry is re-placed on the pane plane (z ≈ 53.84, on the observation side) with the default size. Its
  oversized `height`/`y` are removed.
- Episode 1's `R03`/`R07` placements use the defaults and pick up the new look with no data change.
- Alternative: keep the canvas plane and only fix `W5b`'s size. Rejected: the user named the look itself as the
  problem.

### D4. `transit_sign` joins the clearance test; W12's sign moves down

- `transit_sign` is added to `WALL_MOUNTED_PROPS`, so the existing clearance test checks it against the trim rail and
  pilasters.
- W12's sign drops from y 2.4 to 2.15, keeping its whole face below 2.52 m. The test fails before the move and passes
  after.
- Other levels' `transit_sign`s that the test then flags are fixed in this change. Episode 1 is in scope here, since
  the rule is the kit's.

### D5. The vestibule: remove the sign, line the south wall, move the console

- The `freight_sign` entry is removed.
- `locker` rows run along z ≈ 65.62 from about x 70.6 to the east end wall at 78. They keep clear of the end wall's
  pilasters, of the `floor_wear` decal and of the line from the grille to `D_W6_freight`.
- The `console` moves to x ≈ 72.9, clear of the pilaster at 74.11 and of the `D_W6_freight` opening (x 70–74). It must
  not stand in the door swing; if it can't fit, it moves to the east end wall.
- The level tests' prop-overlap check should cover this. If it does not consider pilasters for floor props, a check is
  added that a floor prop's footprint does not intersect a wall tile's pilaster keepout.

### D6. `W7` goes to mains on arrival, back to backup at the cut

- In Josh's act, `wing_service` (or the `W7` scene's first step) sets `{ "do": "power", "state": "mains" }`.
- The cut steps in `wing_comms_call` (`drop`) add `{ "do": "power", "state": "backup" }` before the existing light
  steps.
- `wing_route_state` and `wing_jay_state` already apply the post-cut lighting and also set `backup`.
- The power flag is saved, so a load at `cp_wing_service` restores mains and one at `cp_wing_comms` restores backup.
- [Proposed] Restoring mains for the service corridor and `W7` only, not the whole station, would need per-room power.
  Rejected for now: once Josh is out of freight, the only rooms he can reach on mains are the corridor, `W7` and `W0`,
  and freight itself is behind a locked door. `W0` and the corridor pulse `alarm` red from their own light states, which
  `setPower` keeps.
- If the alarm lights do turn out to depend on backup, the fallback is per-light `"power": 1` on `w7_l_west`/`w7_l_east`
  (`setLight` with power restores a light's own colour on backup, `level.ts:2789`).

### D7. Josh's body uses `corpseSlumped`; `corpseWallLimp` is deleted

- `wing_death.json:314` (and any other `josh_body` spawn) uses `corpseSlumped`.
- `josh_death` (68.6, 0, 49.35, yaw 0) moves toward the wall until his back meets it. [Proposed] Start from Priya's wall
  gap: about 0.3 m from anchor to wall face, so z ≈ 49.68. Then tune in the browser.
- The blood pool and wall spray decals follow the anchor.
- `corpseWallLimp` is removed from `corpse.json`, since nothing else uses it, and any test naming it is updated.
- A test asserts that, posed on Josh's body, no foot or shin bone ends below the floor.

### D8. Decontamination is off from the breach on

- `wing_decon_arm` and `wing_dock_decon` gain `"unless": "wing_breach"`.
- `wing_jay_state` already sets the `W9` doors open. It and `wing_route_state` (Josh) set `D_W2_W9` and `D_W9_W8` to
  `open`.
- `W0`'s doors:
  - **Josh** (`wing_route_state`): `D_W0_W1` stays `sealed` (the fire), `D_R16c_W0` stays forced, and `D_W0_W6` stays
    `locked` until `wing_comms_done`, then `open` (today `closed`).
  - **Jay** (`wing_jay_state`): all three open, as today.
- A sequence test emits `wing:dock_decon` with `wing_breach` set and asserts no door locks, no spray and no PA.

### D9. Heins turns and speaks before she runs

`wing_jay_heins` becomes:
1. `spawn` at `heins_r16a_top`.
2. `npcLookAt player turn:true`.
3. A `parallel` that runs `say wing_heins_train_01` alongside `npcMoveTo heins_r16a_train via heins_down speed 3.0
   accel 6`.
4. The remaining lines, as before.

At 3.0 m/s her jog clip plays fully. The move is ≈ 4.7 m, about 1.8 s with acceleration, so she is at the train before
her 4.2 s line ends.

- [Proposed] If her look at the player while running reads oddly, the look is released for the run and taken again at
  the train.
- `ep02-ending-and-credits` adds steps after `wing_heins_train_03` in the same sequence. This change touches only the
  steps before `wing_heins_train_02`.

## Risks / Trade-offs

- [Episode 1 looks change (monitors, chairs, cracks)] → Intended. Check the `R03`, `R07`, `R04` and `R08` jumps in the
  browser once.
- [Moving the crack code out of `gore.ts` could change Priya's marks] → The module move keeps the functions
  byte-identical. A gore test or a visual check of the `medbay` kill confirms it.
- [Decal standoff per wall needs the wall's relief at a point] → The kit already places pilaster keepouts and trim
  bands per tile. Expose them as a lookup rather than re-deriving them, so the two cannot drift.
- [Restoring mains in `W7` re-lights other rooms on the station] → See D6. A browser check from freight into
  `W6`/`W7`/`W0` confirms the alarm red still holds.
- [Merge with `ep02-ending-and-credits`] → Different steps of `wing_jay_heins`. Whichever lands second re-applies its
  steps.

## Implementation notes

Decisions taken while implementing, where the build differs from the text above.

- **D2:** a wall decal slides sideways off a pilaster instead of being trimmed at it, and stands over the pilaster only
  when no clear gap fits. The kit asks `wallDecalLookup` (`detail.ts`), which the level builds from the room's wall tiles and
  hands to `blood_decal` through `withWallDecalLookup` (`transit.ts`) around the call, because piece params hold only
  strings, numbers and booleans. A wall decal with no tile under it keeps its old 8 mm standoff. The constants the walls
  are drawn with are now `WALL_RELIEF` in `detail.ts`, which the lookup reads. The same lookup lifts `R16c`'s wall spray,
  which sat 0.235 m inside the wall, onto the wall face.
- **D3:** the marks are kept whole inside the pane by construction (each is kept a corner radius from the pane's edge)
  rather than clipped in its UVs. `shattered` glass gets 8-12 larger marks. The new module is `src/render/glassCrack.ts`
  and the layout is `src/world/kit/glassCracks.ts`.
- **D5:** the south wall has a rib at x 76 and pilasters at x 74 and 78, so the lockers are three runs (5 at x 72.1, 3 at
  x 74.95, 2 at x 77.08) and not one. The console is on the east end wall (x 77.4, z 64, rot 90), since the north wall's
  door opening takes the whole cell. `freightVestibule.test.ts` checks no locker or console stands in a pilaster.
- **D6:** `wing_route_state` and `wing_jay_state` did not set backup before, so they now do (route state only once
  `wing_comms_done`), to keep jumps and loads on the post-cut look. The service corridor scene sets `mains` right after
  its route state, so `cp_wing_service` saves `mains` and `cp_wing_comms` saves `backup`.
- **D7:** `josh_death` moved to z 49.52 (back 0.05 m from the wall face at 49.75). His blood pool, spatter, drops, badge
  and vial moved 0.17 m with it, and the two wall decals went from z 49.985 (inside the wall) to 49.77.
- **D8:** `wing_route_state` opens `D_W2_W9` and `D_W9_W8`; `D_W0_W6` goes to `open` once the call has played.
- **Not mine, found on the way:** `wallClearance.test.ts` fails on `research_wing` for five notice boards, gauges and posters
  on mid-bay ribs (`W3`, `W4`, `W10`, `W11`) and `wingBreach.test.ts` fails on "door D_W2_W3 locked before sfx
  propMetal". Both fail on a clean checkout of the commit before this change. `ep02-wing-pacing` already lists the
  clearance test.
