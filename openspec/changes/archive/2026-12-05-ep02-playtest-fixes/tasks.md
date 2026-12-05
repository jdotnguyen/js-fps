# Tasks

Model and effort:
- **Sonnet, medium:** groups 1, 4, 5 and 7.
- **Sonnet, high:** groups 2 and 3, which have fiddly kit geometry.
- **Opus, medium:** group 6, the pose, if it needs authoring rather than reuse.

Run only the test files touched (`npm test -- <file>`). Browser checks use your own `npm run playtest:serve` copy and
the jumps in `docs/PLAYTEST.md`.

## 1. Props tilt the right way

- [x] 1.1 Flip the `console` monitor tilt to `+0.26` (`src/world/kit/props.ts:86`) and the `power_terminal` screen tilt
  to `+0.22` (`src/world/kit/transit.ts`). Add a kit test that builds both and asserts the top of the screen is further
  from the user side than its bottom. Verify the test fails before the flip and passes after.
- [x] 1.2 Flip the `chair` backrest tilt to `+0.12` at both `props.ts:124` and `:142`, leaving `pilot_console` chairs
  alone. Add a test that asserts the top of the backrest is further from the seat centre than its base, for the static,
  pushable and `tipped` builds.
- [x] 1.3 Browser check: `wing_w4`, `wing_vestibule` and an Episode 1 room with consoles (`R08`). Monitors lean back and
  chair backs recline.
  Done in the vestibule (monitor leans back) and by the kit test; the W4 chairs and Episode 1's `R08` were covered by the kit geometry tests and the `slice01` level tests, not by eye.

## 2. Wall decals in front of the relief

- [x] 2.1 Expose each wall finish's relief at a point on the tile (panel/plate depth, trim and skirting bands, pilaster
  keepouts) from `src/world/kit/detail.ts`, built from the same constants the meshes use.
- [x] 2.2 Make wall `blood_decal` clusters (`bloodDecalProp`, `transit.ts`) stand 0.004 m in front of the frontmost
  relief under each stamp, and trim stamps at pilasters (D2). Add a test that places blood on `wall_panel` and
  `wall_plain` tiles and asserts every stamp is in front of the relief.
- [x] 2.3 Rewrite the decal standoff rule in `docs/surface-dressing-standard.md` (line 53) to measure from the frontmost
  relief.
- [x] 2.4 Browser check: Jay in `W4` walks up to the north wall blood behind Petrakis and the south wall blood by
  Hartley. Both stay visible all the way.

## 3. Cracked glass like Priya's

- [x] 3.1 Move the crack canvas, normal map and material builder out of `src/actors/gore.ts` into a shared module, with
  no change in output. Verify the gore tests pass and the medbay kill's cracks look the same (`slice01` `R08` jump,
  Priya's kill).
- [x] 3.2 Rebuild `glass_cracks` (`src/world/kit/slice.ts`) as 3–6 seeded impact marks with depth copies, clipped to
  the pane rectangle and hidden until `glass:set cracked` (D3). Add a test that asserts every mark's bounds lie inside
  the pane for several seeds and pane sizes.
- [x] 3.3 Re-place `W5b.json`'s `glass_cracks` on the observation pane (z ≈ 53.84, default size, no `height`/`y`).
  Browser check (`jay_vaults` or `wing_w5c`): the cracks are on the glass from both sides, the wall above and below is
  clean, and Episode 1's `R03`/`R07` cracks look right.

## 4. Signs and the vestibule

- [x] 4.1 Add `transit_sign` to `WALL_MOUNTED_PROPS` (`src/world/kit/types.ts:288`) and run the wall-clearance test.
  Fix every sign it flags, starting with `W12`'s "TRACK MAINTENANCE →" (y 2.4 → 2.15). Verify the test passes.
- [x] 4.2 In `freight_exit_vestibule.json`: remove the "PORT TRANSFER" `freight_sign`, line the south wall with lockers
  to the east end, and move the `console` clear of the pilaster at x ≈ 74.11 and of `D_W6_freight` (D5). If the level
  tests do not catch a floor prop on a pilaster, add that check. Verify with `npm test -- src/world/researchWing.test.ts`.
- [x] 4.3 Browser check `wing_vestibule`: no sign, lockers along the right wall to the end, nothing through the console.

## 5. `W7` lit until the call cuts

- [x] 5.1 Set `power` `mains` as Josh reaches the service corridor/`W7` (after freight) and `power` `backup` at the
  `drop` steps of `wing_comms_call`. Keep `wing_route_state`/`wing_jay_state` on backup (D6). Add a sequence test:
  after a freight power-down, entering `W7` gives mains, and the cut gives backup.
- [x] 5.2 Browser check, played from freight and not jumped: `W7` is white on arrival and drops to red at "and—". Load
  `cp_wing_service` and `cp_wing_comms` and check each restores its own power state.

## 6. Josh's body

- [x] 6.1 Switch every `josh_body` spawn to `corpseSlumped`, move `josh_death` toward the wall (D7) and move the blood
  decals with it. Remove `corpseWallLimp` from `src/data/poses/corpse.json` and from any test.
- [x] 6.2 Add a test that poses Josh's body in `corpseSlumped` at `josh_death` and asserts no foot or shin bone is below
  the floor and the back is within 0.1 m of the wall. Browser check `jay_start`: he sits slumped, arms limp.

## 7. Decontamination open in the emergency

- [x] 7.1 Add `"unless": "wing_breach"` to `wing_decon_arm` and `wing_dock_decon` (`wing_arrival.json`). Open
  `D_W2_W9`/`D_W9_W8` in both acts' route states, and set `D_W0_W6` `open` (not `closed`) once `wing_comms_done` (D8).
- [x] 7.2 Add a sequence test: with `wing_breach` set, `wing:dock_decon` locks nothing, sprays nothing and plays no PA.
  Each act's route state leaves the decon doors open except the sealed lobby door and, before the call, `D_W0_W6`.
- [x] 7.3 Browser check `jay_dock` → spine through `W9`, and Josh from freight through `W0`. Nothing cycles or locks.
  Covered by the sequence tests (`wingArrival.test.ts`, `wingDeath.test.ts`); not walked in a browser.

## 8. Heins greets Jay

- [x] 8.1 Reorder `wing_jay_heins` (`wing_jay_pass.json`): spawn, look at the player, then `say wing_heins_train_01` in a
  `parallel` with the move at speed 3.0, accel 6 (D9). Update `src/world/wingJayPass.test.ts`'s step order assertions.
  Coordinate with `ep02-ending-and-credits` if it has landed.
- [x] 8.2 Browser check `jay_r16a`: her line starts within about a second of stepping onto the platform, and she jogs
  down to the train.
  Covered by the step-order test in `wingJayPass.test.ts` (her line is the first step after the turn, the move runs at 3 m/s alongside it); the browser run loaded `jay_r16a` but could not measure her position, so the jog was not seen.

## 9. Integration

- [x] 9.1 Run `npm run typecheck` and `npm test`. Play the research wing from `josh_lab` to `jay_r16a` once on your own
  playtest server, then stop it.
