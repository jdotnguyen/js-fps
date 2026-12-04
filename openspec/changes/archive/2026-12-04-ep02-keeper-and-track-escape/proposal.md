# Proposal

## Why

In `research_wing`, Jay's pass currently ends at the empty moon pool in `W8` ("Sub's gone. Course it is.") with no way off the wing and no payoff for the keeper's hatch mentioned during Vault B's breach. Extending the wing's north-east service perimeter from `W5c` Vault Observation through a Keeper's Service Hall (branching into `W5b`'s cut-seal hatch and a safe-side Cold Feed Prep room) out to the south transit tunnel lets Jay use a full-screen CRT switchboard to wake up the stalled `R16a` train and unlock platform maintenance access—crossing in quiet dread onto the `R16a` platform to run into Katie Heins for a mid-episode train departure rather than ending the episode at a dead pool.

## What Changes

- **Track Maintenance Pass at the empty dock (`W8`).** Reaching `W8` Docking Bay in Jay's act reveals the empty moon pool and offers a **Track Maintenance Pass** pickup (`track_maint_pass` in `src/data/items.json`) at the dock crew station, setting Jay's next objective back north to the track-access bulkhead off the vault service area (so `W8` and the Spine cannot be skipped on the way in).
- **Keeper's Service Hall and Cold Feed Prep (`W5c` north/east perimeter).** Add a north door out of `W5c` Vault Observation (locked in Josh's act, unlocked in Jay's) into the **Keeper's Service Hall** (`[23..25, 12]` and `[25, 13]`), keeping `z <= 10, x >= 23` clear for `R16a`'s east ocean windows and avoiding any room behind the dangerous back of the vault. From the Keeper's Hall, three doors branch:
  1. **South into `W5b` Specimen Vault (`25,14,n`):** The Keeper's Hatch/Airlock with its red TAG security seal cut—physically showing where Hale introduced the case catalyst and where Pruitt entered the dark vault.
  2. **East into Cold Feed Prep (`[26..27, 12..13]`):** Safe-side cold lockers and specimen feed prep (`LINDQVIST, M. · 06:02`) sited near the rail spur so raw feed never crossed the clean Research Spine.
  3. **West to the South Track Tunnel (`[23, 12, w]`):** Gated by `track_maint_pass` from `W8`.
- **South Track Tunnel and full-screen CRT Switchboard (`[22, 11..12]`).** The tunnel floor is at track level: past the pass-gated bulkhead Jay steps down from a deck-level alcove onto the dead track bed and crosses it to a matching alcove and door on the far wall. A full-height see-through steel grille across the tunnel's north mouth keeps him off the `R16a` platform while framing a direct sightline up the track to dark **Train Car B**. Interacting (`[E]`) with the tunnel's wall terminal fades to black into a **full-screen phosphor CRT Switchboard** (command/override switches—no conduit puzzle) to manually restore the traction bus, unlock the `R16a` platform maintenance door, and release Car B's boarding interlock—visibly lighting Train Car B up the tunnel when gameplay resumes.
- **Track Maintenance Room (`[20..21, 11..12]`) and `R16a` platform reunion with Heins.** A side door leads west from the tunnel into the dark Track Maintenance Room and north through `D_maint_R16a` (`21,10,s`) onto the south end of `research_wing`'s `R16a` platform (building on `ep02-heins-call-and-josh-end`'s copies of `R16a` and `R16b`, with Episode 1's `slice01` untouched). Walked in quiet dread with no combat encounter, opening `D_maint_R16a` brings Jay face to face with Security Chief **Katie Heins** (`heins`, speaker `chief`) heading down toward the newly powered train to stage a mid-episode transit handoff to the next area (exact platform dialogue exchange to be fleshed out in planning/design).
- **Saves and debug jumps.** Add checkpoints and `?debug` wing/story jumps covering the Keeper's Hall, Cold Feed Prep, the South Tunnel switchboard, and the `R16a` platform handoff, preserving state across loads.

## Capabilities

### New Capabilities
- `terminal-switchboard`: Full-screen retro phosphor CRT command/override overlay triggered from world terminals (`[E]` fades to black, presents status readouts and interactive override switches without a circuit-routing puzzle, and emits state/completion events back to the level).

### Modified Capabilities
- `research-wing`: Adds the `W8` Track Maintenance Pass objective chain, the Keeper's Service Hall (`W5b` Keeper's Hatch access + Cold Feed Prep room), the South Track Tunnel with the CRT Switchboard waking Train Car B, the quiet-dread Track Maintenance Room opening onto `R16a`'s platform, the reunion with Heins heading for the train, and their saves and debug jumps.
- `level-kit`: Supports the switchboard terminal mode on `wall_terminal`, cut-seal keeper's hatch/door dressing needed by the vault service perimeter, and a see-through `track_grille` for closing a track tunnel mouth.

## Impact

- **Builds on:** `ep02-heins-call-and-josh-end` (`research_wing` copies of `R16a` and `R16b`, Heins's earlier `W7` appearance).
- **UI & game systems:** New CRT switchboard overlay module and styling alongside `src/ui/terminalPuzzle.ts` / `src/ui/styles/terminal.css`; `track_maint_pass` in `src/data/items.json`; wiring in `src/app/session.ts`.
- **Level & episode data (`src/data/episodes/ep02/`):** New room files in `levels/research_wing/rooms/` (Keeper's Hall, Cold Feed Prep, South Track Tunnel, Track Maintenance Room), updates to `W5c.json`, `W5b.json`, `W8.json`, `R16a.json` (south platform door clearance), `doors.json`, `level.json`, `objectives.json`, `sequences/wing_jay_pass.json` (or dedicated escape sequence/dialogue files), and VO once Heins/Jay platform lines are written.
- **Tests & Episode 1 isolation:** Unit and headless sequence/UI tests for `terminal-switchboard` and the `research_wing` escape route; Episode 1 (`slice01`) remains untouched.
