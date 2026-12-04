# Design

## Context

See [proposal.md](./proposal.md) for motivation and `specs/` for behavioral requirements. Key technical constraints:

- **Builds on `ep02-heins-call-and-josh-end`:** `research_wing` already holds its own copies of `R16b` (`15..19, 7..11`) and `R16a` (`20..22, 8..10`, `floorY: -0.6`), with Episode 1's `slice01` untouched.
- **Ocean windows & `W5c` furniture:** `R16a`'s east wall (`22,8..10,e`) has `wall_window` glazing facing the abyss, so cells `x >= 23, z <= 10` MUST stay empty. In `W5c` (`23..24, 13`), two `office_desk`s and `console_bank` line the south glass (`z = 54`), and a `wall_clock` hangs on the north wall in cell `24,13` (`x = 95.4`); cell `23,13`'s north wall (`x = 90..94, z = 50`) is completely clear.
- **Sunken-floor door height (`level-kit`):** Doors always build at deck level (`y = 0`), even when a room sets `floorY: -0.6`. Joining a `y = 0` room to `R16a` (`floorY: -0.6`) requires stairs inside `R16a` up to a `y = 0` threshold landing rather than sinking the door itself.
- **Pickup gating:** Key pickups and gated props in `research_wing` must not be collectable in Josh's act (`shownWhen: "act_jay"` / `act_jay` check).

## Goals / Non-Goals

**Goals:**
- Seamless service loop from `W5c` through `W10` (Keeper's Hall + `W5b` hatch + `W11` Cold Feed Prep), `W12` (South Track Tunnel at track level, door alcoves + CRT Switchboard), and `W13` (Track Maintenance) onto `R16a`'s `-0.6 m` platform with zero z-fighting or threshold gaps: every door stands at deck level (`y = 0`), with steps wherever the floor beyond it sits at `-0.6 m`.
- Clean separation between `TerminalSwitchboard` (command/override switches) and `TerminalPuzzle` (circuit-routing minigame) while sharing the phosphor CRT visual and audio language.
- Quiet atmospheric dread from `W12` through `W13` to the `R16a` Heins reunion, keeping `episode.json` at `comingSoon`.

**Non-Goals:**
- Combat encounters in Cold Feed Prep or Track Maintenance (kept pure dread per exploration decision).
- Boarding ride out of `R16a` into Episode 2's second level (left for the next level's change once authored).
- Modifying any Episode 1 (`slice01`) file.

## Decisions

### D1. Room grid, sightlines, and `-0.6 m` threshold stairs

```text
       x=16..19            x=20..21          x=22 (TRACK)       x=23..25          x=26..27
  +--------------------+-----------------+------------------+-----------------+---------------+
  |   R16b CONCOURSE   |  R16a PLATFORM  |  [Train Car B]   |   (Open ocean outside R16a's    | z=8..10
  |      (y = 0)       |   (y = -0.6)    |   [door <]       |         east windows)           |
  |  Heins walks --->  |  stairs -> *    |        |         |                                 |
  +----[D_R16b_R16c]---+--[D_maint_R16a]-+===track grille===+-----------------+---------------+
                       | (-0.6m 3-steps  |                  |                                 | z=11
                       |  inside R16a)   |   W12 SOUTH      |                                 |
                       |   W13 TRACK     |<-[D_tunnel_maint]|                                 |
                       |   MAINTENANCE   |   TRACK TUNNEL   |<-[D_keeper_tun]-+  W10 KEEPER   | z=12
                       | (20..21,11..12) |   (22, 11..12)   | (pass-locked)   |  SERVICE HALL |
                       |    (y = 0)      | * [Switchboard]  +-------^---------+  (23..25,12 & |
                       +-----------------+------------------+ [D_W5c_keeper]  |    25,13)     | z=13
                       |              W2 SPINE              |  W5c VAULT OBS  |   |  +-[Door]-+-> W11 COLD
                       |                                    |===glass wall====|   v  |        |   FEED PREP
                       |                                    |   W5b SPECIMEN  |[D_W5b_keeper] |  (26..27,
                       |                                    |    VAULT (8m)   | (cut seal)    |   12..13)
```

- **`W10`, `W11` and `W13` use `floorY = 0`; `W12` uses `floorY = -0.6` (track level, like `R16a`):**
  - `W10` ("Keeper's Service Hall", `23..25,12` and `25,13`, `height: 3.6`, `area: "research"`, `palette: "dock"`): `D_W5c_keeper` (`pressure_slide`, `23,13,n`, `locked` by script in Josh's act, `closed`/unlocked in Jay's), `D_W5b_keeper` (`bulkhead`, `25,14,n`, locked in Josh's act, `jammed` pried `0.78` in Jay's act with `tamper_seal` `{ seal: "cut" }` on its frame), `D_keeper_prep` (`pressure_slide`, `25,12,e` into `W11`), and `D_keeper_tunnel` (`pressure_slide`, `23,12,w`, `requires: "track_maint_pass"`).
  - `W11` ("Cold Feed Prep", `26..27,12..13`, `height: 3.6`, `area: "research"`, `palette: "dock"`): `freezer_ultra`, stainless `lab_bench`, `storage_shelf`, `notice_board` (`VAULT FEED SCHEDULE · 06:00 / 18:00 · M. LINDQVIST`), cold mist/hum.
  - `W12` ("South Track Tunnel", `22,11..12`, `floorY: -0.6`, `height: 5.0`, `area: "transit"`, `palette: "transit"`): no catwalk and no railing; the whole floor is the dead track bed, and Jay crosses the rails diagonally between two door alcoves. A `track_bed` (`width: 2.2`, rails unchanged at `x = 87.28 / 88.72`) runs from `z = 42` south into a shallow `transit_dark_bore` recess at the south end (`22,12,s` left open): the cell beyond, `22,13`, is `W2`'s, so the bore is `0.2 m` deep with its wall plane at `z = 49.8` and its black plane in front of `W2`'s north wall, and a bore shallower than `0.4 m` builds one solid black plane instead of the fading stack. Each door sits in a shallow alcove at deck level with a 3-step `stairs` piece (`rise: 0.6, run: 0.9, steps: 3`) down to the track bed: `D_keeper_tunnel` on the east wall (`x = 90, z = 46..50`, steps `x = 89.1..90`) and `D_tunnel_maint` on the west wall (`x = 86, z = 42..46`, steps `x = 86..86.9`); both clear the nearest rail by about `0.38 m`. A `track_grille` spans the north mouth (`22,10,s`, `z = 42`, full height) so Jay cannot walk up the track onto the `R16a` platform. The `wall_terminal` (`switchboardId: "r16_track_override"`) hangs on the east wall at track level (`x = 90, z ≈ 44.5`) just north of the `W10` alcove, facing west, so turning from it looks straight up the tunnel at Train Car B (`z = 35`). `W12` and `R16a` list each other in `visibleFrom`.
  - **`R16a` (`research_wing`'s copy):** end its `track_bed` at `z = 42` (`W12` carries its own), remove its `transit_dark_bore` (was `z = 42..48`) and the `ceiling` extraPieces over cells `22,11` and `22,12` (now `W12`'s), and keep `22,10,s` open behind the grille.
  - `W13` ("Track Maintenance", `20..21,11` and `21,12`—plus `20,12` stays `W1`! Verify exact cells: `W1` owns `19..20, 12..13`, so `W13` is `20..21, 11` and `21, 12`, 3 cells, zero overlap with `W1`!), `height: 3.6`, `area: "transit"`, `palette: "transit"`: switchgear/breaker props, dim failing light, `D_tunnel_maint` (`22,11,w`, unlocked from `W12`) and `D_maint_R16a` (`21,10,s`, script-locked until the switchboard completes).
  - **Threshold into `R16a` (`21,10,s`):** Inside `research_wing`'s `R16a.json`, shift `electrical_box_02` (`x = 83.1`) and `crate_stack` (`x = 84.4`) clear of `x = 82.8..85.2` and place a 3-step `stairs` piece (`rise: 0.6, run: 1.4, steps: 3, width: 2.2`) descending north from the `y = 0` `D_maint_R16a` threshold onto the `-0.6 m` `R16a` platform.

### D2. `TerminalSwitchboard` overlay and `wall_terminal` integration

- Add `src/game/switchboard.ts` (definitions + pure state model) and `src/ui/terminalSwitchboard.ts` (DOM overlay sharing `.term-*` CRT classes in `src/ui/styles/terminal.css` and `DEFAULT_TERMINAL_TIMINGS` fade-in/out).
- **Events:** `'switchboard:open': { id: string; switchboardId: string }`, `'switchboard:toggle': { id: string; switchboardId: string; switchId: string }`, and `'switchboard:completed': { id: string; switchboardId: string }`.
- **`r16_track_override` definition:**
  - Header: `THALASSA TRANSIT // SUB-STATION R16-S`
  - Readouts: `TRACTION BUS: CUT (ADMIN OVERRIDE)` · `CAR B (R16A): DARK / SEALED` · `MAINT ACCESS R16A-S: LOCKED`
  - Required switches:
    1. `[1] RESTORE SECTOR B TRACTION BUS` → `ONLINE`
    2. `[2] UNLOCK PLATFORM MAINT DOOR (R16A-S)` → `UNLOCKED`
    3. `[3] RELEASE CAR B BOARDING INTERLOCK` → `OPEN`
- **`track_grille` (`src/world/kit/transit.ts`):** a full-height security grille for a track tunnel mouth: vertical steel bars on a top and bottom frame with gaps to see through, params `width` (default `4`) and `height` (default `5`), one collider over its whole span, no prompt. Its back sits on the cell edge like a wall piece.
- **`wall_terminal` (`src/world/kit/transitPuzzles.ts`):** When `params.switchboardId` is non-empty, display `[E] OVERRIDE` in `ready` state, emit `switchboard:open` on `[E]`, and listen to `switchboard:state` / `switchboard:completed` (and `level:reset`) to mirror `offline | ready | solved` visuals.

### D3. `track_maint_pass` pickup and Jay's escape sequence chain

- **`track_maint_pass`:** Added to `src/data/items.json` (`{ "name": "Track Maintenance Pass", "kind": "card" }`). Placed in `W8.json` on the dock crew console (`shownWhen: "act_jay"` / pickup gated to `act_jay`).
- **Objective & state progression:**
  1. `wing_jay_dock` (`room:entered` `W8`): plays `wing_jay_sub`, completes `obj_wing_jay_dock`, sets `obj_wing_jay_pass` ("Docking Bay: check the dock console for transit access", unless `held:track_maint_pass`), saves `cp_wing_jay_dock`.
  2. Taking `track_maint_pass` (`pickup:taken` / `item:given`): completes `obj_wing_jay_pass`, plays a short dry Jay line noting the north track access off Vault Observation, sets `obj_wing_jay_tunnel` (`target: "door:D_keeper_tunnel"`).
  3. Unlocking `D_keeper_tunnel` and entering `W12`: completes `obj_wing_jay_tunnel`, sets `obj_wing_jay_switch` pointing at the `W12` `wall_terminal` (which starts `ready` in Jay's act).
  4. `switchboard:completed` (`r16_track_override`): sets `wing_jay_switched`, turns on `R16a`'s train auxiliary/cabin lights and dim platform standby light, emits `transit:train_door` (`{ carId: "r16a_train", open: true }`), unlocks `D_maint_R16a` (`closed` + `doorUnlocked` SFX), completes `obj_wing_jay_switch`, sets `obj_wing_jay_train` (`target: "door:D_maint_R16a"`), and saves `cp_wing_jay_switch`.
  5. Opening `D_maint_R16a` / entering `R16a` (`wing_jay_heins`): spawns `heins` on `R16a`'s west stairs coming down from `R16b` with weapon/light up, plays their brief convergence exchange as both head for Train Car B, sets `wing_jay_heins`, completes `obj_wing_jay_train`, and saves `cp_wing_jay_train` (no `endEpisode`).

## Risks / Trade-offs

- **[`W13` cell adjacency with `W1`]** → `W1` occupies `19..20, 12..13`, so cell `20,12` belongs to `W1`. `W13` MUST use only `20,11`, `21,11`, and `21,12` (an L-shaped 3-cell maintenance room), verified by `researchWing.test.ts`'s `no cell belongs to two rooms` check.
- **[`R16a` culled from `W12` if `visibleFrom` omitted]** → Add mutual `visibleFrom` between `W12` and `R16a` so Train Car B renders through the open `22,10,s` portal while Jay stands at the `W12` terminal and sees its lights turn on after the switchboard fades out.
- **[Jay walking up the track into `R16a`]** → `W12` and `R16a` share a floor level through the open `22,10,s` seam, so a solid `track_grille` closes it; `researchWing.test.ts` checks the grille's collider spans the seam, so `W13` and `D_maint_R16a` stay the only way onto the platform.
- **[Josh reaching `W10` via `W5c`]** → Because `D_W2_W5c` is unlocked in Josh's act, `D_W5c_keeper` and `D_W5b_keeper` are authored `locked` (`unlockBy: "script"`) and unlocked only by `wing_jay_pass_state` in Jay's act.

## Open Questions

- Exact lines between Jay and Heins when they meet on the `R16a` platform (e.g., Heins asking whether Burrill in Dispatch made it, and Jay telling her about Hale's orders before boarding): keep to 2–4 placeholder-ready lines in this change and refine when scripting Episode 2's next area.
