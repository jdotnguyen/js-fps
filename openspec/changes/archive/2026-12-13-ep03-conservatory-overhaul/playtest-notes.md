# Playtest notes (task 8.1, with 8.2 and 8.3 results)

Played 2026-12-06 on `foundation` at a923841 plus the working tree, in a private `npm run playtest:serve` production
build (port 4180), headless Chromium on the D3D11 GPU, 1280x720, `?level=stairwell&debug&slot=scratch&nosplash`.
Quality was set through the saved settings (`js-fps:settings:v1`, `quality: 'high' | 'low'`), tutorial cards off, the
unlocked-pointer hint (`#prompt`) hidden. Every game event was logged by wrapping `__scene.events.emit`.

Evidence lives in the session scratch folder, `C:\Users\justi\AppData\Local\Temp\claude\s\717610239180\scratchpad\conservatory-after\`
(called `scratch\` below):

- `scratch\playthrough\{high,low}\`: screenshots (`b<beat>_*.png`, `j_<jump>.png`), event logs (`log_*.json`, with
  every event, footstep surfaces, camera and Stalker/Giles samples) and per-run notes (`notes_*.json`).
- `scratch\playthrough\run.mjs`, `lib.mjs`: the scripted runs (re-runnable).
- `scratch\shots\`, `scratch\compare\`: the 8.3 after-shots and side-by-side comparisons.

## How the player was driven

- **Beat 1 (climb):** real input. W and Shift were held, and the bot only set the yaw toward the stair waypoints
  (`stairwellTowerWaypoints()` from Deck 4 to the Deck 9 landing). It stopped steering while the collapse lock held the
  view. No teleports were needed.
- **Beats 2-3:** real input (held W, yaw steering) from the landing through `D_S02_C01`. The doors opened on approach.
- **Beat 4:** a scripted nav walk (`Player.walkTo`) from the entry to `cons_bench_player`.
- **Beats 5-6:** the player sat still at the bench, facing the lift lobby, and watched.
- **Beat 7, death:** real input (Shift and W held, yaw steered at the Stalker).
- **Beat 7, completion:** run from `?jump=conservatory_stealth` because a death sends the run back to the level start
  (bug 1). The player was **teleported** to the console front and the manifold front, faced the hotspot, and pressed
  real `E`.
- **Beats 8-9:** a scripted nav walk to `cons_exit`, then real input through `D_C01_B01` into `B01_entry`.
- **Jumps:** spot checks on `stairwell_top`, `conservatory`, `conservatory_lift`, `conservatory_clear` and `skybridge`.

Audio cannot be heard headless. Sounds and lines are judged by their events (`*:sound`, `speech:started`) and by
the VO files being requested.

## Depends on the other session's uncommitted work

`ep03-stairwell-overhaul` had uncommitted edits in `src/world/stairwellTower.ts`, `src/world/kit/stairwell.ts`,
`stairwellTower.test.ts` and `S01.json` when this build was made. These observations depend on them:

- Beat 1, the Flight 8B geometry and its fall.
- The Deck 9 shots (`01_deck9_landing`, `02_deck9_lift`).
- `LIFT 01`'s rear doors (this change's own uncommitted code, also in `stairwellTower.ts`), seen in beats 5-6.
- The `creditsUsage` failure (the `power_box` prop in `S01.json`).

The two VO files `cons_giles_airlock_01.mp3` and `cons_okafor_lift_01.mp3` were untracked when the build was made and
are included in it.

## Per beat

| Beat | High | Low | Driven by |
| --- | --- | --- | --- |
| 1 Collapse | PASS (notes) | PARTIAL | real input |
| 2 Threshold | PASS (notes) | PASS (notes) | real input |
| 3 Reveal | FAIL (brightness target) | FAIL, just under target | real input |
| 4 Sanctuary | PARTIAL | PARTIAL | nav walk |
| 5 Climb | PASS (indicator not legible) | PASS (same) | still at bench |
| 6 Walk-past | FAIL | FAIL | still at bench |
| 7 Stealth (incl. death + restore) | FAIL (restore) / PASS (mist, hearing, Giles) | FAIL (restore, Low mist) | real input + teleports |
| 8 Blast | PASS | PASS | teleport + real E |
| 9 Airlock | PASS (known dark north end) | PASS (same) | nav walk + real input |

### 1. Last Flight (collapse)

**High: PASS, with notes.**
- **What happened.** The collapse fired on reaching the Deck 9 landing with the Stalker on the flight below (t 29.1;
  `stairwell:collapse_8b`, `deck9_reached` and the `collapsed` state in the same frame). The view was locked and
  turned onto the flight: yaw 178.9, pitch -59.3, at `{4.8, 30.8, -1.6}`. It was released after 1.48 s. `stairwell:ring`
  fired at +0.58 s and Giles's `chase_giles_03` at +2.58 s.
- **Frames.** The span shears with sparks and the Stalker falls from y 27.5 to 0 in about 1.9 s.
- **Notes.**
  - The Stalker's body barely reads against the dark shaft. The player's own coat and arm fill the lower third at
    -59° pitch.
  - After release, the view stays pitched down where the framing left it.
- **Evidence:** `high\b1_framed_00..06.png`, `high\b1_collapse_*.png`, `high\notes_collapse.json`, `high\log_climb.json`.

**Low: PARTIAL.**
- **Same.** The timing and framing match (yaw -178.8, pitch -59.4).
- **Problem.** The flight itself cannot be seen: the frame is black apart from sparks, which render as large square
  sprites.
- **Evidence:** `low\b1_framed_*.png`, `low\notes_climb.json`.

**On both tiers:**
- Giles is left about 4 decks behind (y 16.5, Deck 4) when a sprinting player reaches Deck 9, below the collapsed flight.
  He turns up in the dome later.
- The reduced-flashing check (6.1) was not run.

### 2. Threshold (vestibule)

**High and Low: PASS, with notes.**
- **What happened.** `D_S01_S02` and `D_S02_C01` open on approach. The vestibule shows the warm bar under the door and
  the condensation (High mean luminance 56, Low 59).
- **Not judged.** The warm-air hiss is an authored `ambient_loop` (`conservatoryWarmAirHiss`); it cannot be heard
  headless.
- **Art notes.**
  - The warm bar reads as a hot bloom blob on the floor.
  - The condensation reads as large floating white discs over the door.
- **Evidence:** `{high,low}\b2_vestibule_door.png`.

### 3. Reveal

**High: FAIL on the brightness target.**
- **Metrics.** Mean luminance 54-56 (target 90 or more; baseline 71), near-black 14%. This confirms the known issue.
- **The look.** The dense banyan canopy, the stone path, the lit rail and the sun disc all read.
- **Evidence:** `high\b3_reveal.png`, `high\b3_reveal_up.png`, `scratch\compare\cmp_05_dome_entry_reveal.png`.

**Low: FAIL by a little.**
- **Metrics.** Mean luminance 44-48 (target 50 or more; baseline 8), near-black 23-25%.
- **The look.** A big improvement over the black baseline.
- **Evidence:** `low\b3_reveal.png`, `scratch\compare\cmp_17_dome_entry_reveal_low.png`.

On both tiers, `T_cons_entry` starts 1.2 m inside the door (z < -11.2). A player who stops in the doorway to take in
the view gets no welcome line until they step further in.

### 4. Sanctuary

**High and Low: PARTIAL.**
- **Music and lines.** The calm music starts at the entry. `cons_giles_01` plays with its chain, then
  `cons_giles_walk_02` and `cons_okafor_bench_01`, and `lift_climb` starts 15.5 s after the clearing.
- **Giles does not lead (known).** He follows the player, then waits about 3 m from the bench. The bench talk is
  timed.
- **A second Okafor.** An NPC Okafor in a lab coat follows the player into the dome. It is the squad's `medic`
  mate, spawned even though the player is Okafor (bug 3). It is seen beside Giles in
  `high\b4_bench_view_lobby.png` and `high\b5_deck_9.png`, and logged as `okafor@-2.5,32.3,-20.5` in
  `low\notes_climb.json`.

### 5. The Climb

**High and Low: PASS, but the indicator is not legible.**
- **Decks.** Decks 1-9 come at t +2.0 … +44.2 s, with gaps of 8, 7.5, 7.5, 7.25, 5, 3.5, 2.2 and 1.2 s
  (non-increasing). Each deck has a bang or cable sound (20 `conservatory:sound` events).
- **Lines.** The hails `cons_giles_hail_01` and `_02` fall between decks 3 and 5. Then come `cons_okafor_lift_01` and
  "That's not a lift car" (`cons_giles_lift_01`).
- **Doors.** The doors open 1.6 s after Deck 9.
- **Fail.** From the bench, the deck panel above the lobby arch is a small lit rectangle about 22 m away behind
  trunks. Individual lamps cannot be read (1280x720).
- **Evidence:** `{high,low}\b5_deck_{1,3,5,7,9}.png`, `b5_doors_true.png`.

### 6. Walk-past

**High and Low: FAIL** (bug 2).
- **Timeline.** The cutscene runs: letterbox on, player control locked, `start`, `pause`, `lure`, `gone`, `done`,
  then `stealth` about 6.7 s after `start`.
- **Distance.** The Stalker stops and pauses at `lift_lobby_exit` (-4, 32, -12.4), about 22-23 m from Okafor and
  Giles at the bench. It never comes near them.
- **Camera.** It frames the lift doors and then Giles. The Stalker is mostly hidden behind trunks at that range.
- **No walk.** In two of three runs (the second High run and the Low run), `gone` fired 0.02-0.03 s after `lure`.
  The Stalker does not walk past at all, and `stealth` begins with it still in the lobby. In the first High run (an
  earlier build, before the VO files) it moved about 4.6 m east.
- **Static.** `conservatory:walkpast_static` and `radio_heard` fire. In the first run the lure point logged was
  (3.4, 32, -16.6), not Giles's position at the bench (about 1.3, 32, -32.4).
- **Evidence:** `{high,low}\b6_walkpast_00..04.png`; `walkpastCam` in `{high,low}\log_climb.json` (camera yaw/pitch,
  Stalker, Giles and NPC positions every 0.25 s).
- **After the hand-off:** control returns, and the player moved 0.4 m.

### 7. Stealth, death and restore

**Giles shadowing: PASS on full runs, weaker after a jump.**
- **In the band (8-14 m from the Stalker).** 76-80% of samples while the Stalker moved (High 45/58, Low 44/55),
  sampled over 30 s with the player still at the bench. The range was 9.5-17.5 m.
- **After `conservatory_stealth`.** Only 47-48% (28/58). He crouches and whispers.
- **Not caught.** He was never alerted on or caught.
- **Known figure.** The reported ~41% is refuted for full runs but close for jump landings.

**Death: PASS.**
- **High.** The Stalker caught the player at t 164.5, and the "SIGNAL LOST" overlay showed.
- **Low.** Caught at t 164.7.
- **Evidence:** `{high,low}\b7_death_overlay.png`.

**Restore: FAIL** (bug 1).
- **What happened.** "Restart from Checkpoint" fired `game:restarted {checkpoint: null}` and
  `conservatory:restore {state: 'breather'}`. The player landed at the level start, `cp_stairwell_start`
  (-0.85, 0, -0.45), at the bottom of the stairwell.
- **Same with the jump.** It happens after `conservatory_stealth` too.
- **Evidence:** `{high,low}\b7_after_restore.png`, `high\notes_finish_death.json`.

**Mist, pressurize and sound: PASS on High; FAIL for sight on Low.**
- **Console.** `E` at the console ran the mist (15 s, from 4.2 to 19.3 s).
- **Pressurize.** `E` during the mist pressurized at +9.8 s with no alert or catch, and the purge interlock unlocked.
- **Fog density.** `FogExp2` ramps to 0.23 in 1.8 s and 0.29 in 3 s, holds at 0.30, and is back to 0.007 about 5 s
  after the mist ends. Both tiers match.
- **High.** A true whiteout: edge density 0.064, mean luminance 148.
- **Low.** Trees about 10 m away and the canopy stay visible (edge density 0.238). The view is not blinded to 3-4 m
  (bug 4).
- **Evidence:** `{high,low}\b7_mist_whiteout.png`, `b7_mist_cleared.png`, `fogRows` in `log_finish.json`.

**Footsteps by surface.** The surfaces logged were soil, grate, metal and concrete (`steps` in the logs). The soil
step sounds cannot be judged headless.

**Whisper timing.** The "Mist's dying" whisper was emitted at 16.2 s but queued behind `cons_giles_03` and spoke at
21.7 s, 2.4 s after the mist had cleared (bug 10).

### 8. Blast

**High and Low: PASS.**
- **Events.** `E` at the manifold leads to `tank_blast`, `cons_okafor_02`, the purge sound and a Stalker roar, then
  the explosion 2.2 s later. After it come `fire:ignite cons_tank_fire`, `door:unlock D_C01_B01`,
  `cons_giles_04`, the "Conservatory cleared" toast, and the Stalker hidden.
- **Own sounds.** These play: `conservatoryValveHiss`, `conservatoryBulkheadPressurize`, `conservatoryO2Purge` and
  `conservatoryTankExplosion`.
- **Borrowed sound.** `archPass` still plays on the mist start.
- **Caveat.** `checkpoint:reached cp_conservatory_clear` is emitted but not saved (bug 1).
- **Evidence:** `{high,low}\b8_blast_*.png`. The fire is hidden behind trunks from where the player stood.

### 9. Airlock

**High and Low: PASS** (known pre-existing issue).
- **What happened.** `D_C01_B01` opened on approach, and `conservatory:airlock_entered` started
  `skybridge_airlock_doubt`. Giles said `cons_giles_airlock_01` ("Did we kill it?…"), and its VO file was loaded.
- **Checkpoint.** `game.checkpoint` became `cp_skybridge_airlock`: a room-entry checkpoint, which does save.
- **Look.** The airlock reads cold blue against the warm dome.
- **Known, pre-existing.** The north end is a dark wall, not the skybridge tube.
- **Evidence:** `{high,low}\b9_airlock_north.png`, `b9_airlock_back.png`, `b9_exit_door.png`.

### Jumps

| Jump | Lands | Giles | Notes |
| --- | --- | --- | --- |
| `stairwell_top` | (4, 32, -4.5), S01 | **Deck 4** (y 17.5) | Not moved (known) |
| `conservatory` | (4, 32, -12.2) | beside the player | Breather, fire out |
| `conservatory_lift` | bench (1.06, 30.8, -35.1) | beside the player | Climb starts |
| `conservatory_stealth` | bench | about 4 m away | Stalker visible in the west forest |
| `conservatory_clear` | (4, 32, -67.5) | beside the player | Cleared, door open |
| `skybridge` | (4, 32, -75.2) | beside the player | - |

- **Stray sounds.** Every conservatory and skybridge jump plays `stalkerHandSlamMetal` and `floodDoorSlam` at the
  stairwell foot (-5.85, 1.4, -1.6) at t 2.55 (known; confirmed).
- **Giles.** "Jumps don't move Giles" holds only for `stairwell_top`.
- **Evidence:** `{high,low}\j_*.png`, `notes_jumps.json`, `notes_finish_jumps.json`.

### Known issues: confirmed or refuted

| Known issue | Verdict |
| --- | --- |
| Reveal mean luminance 56 High / 46 Low | **Confirmed:** 54-56 / 44-48 |
| Giles in band ~41% while moving | **Refuted for full runs** (78-80%); 47-48% after a jump |
| Two lines without audio | **Refuted in this build:** both mp3s now exist (untracked) and were loaded |
| Giles doesn't walk to the bench | **Confirmed** |
| Jumps don't move Giles | **Confirmed only for `stairwell_top`**; the conservatory jumps place him by the player |
| Stray `stalkerHandSlamMetal` | **Confirmed**, plus `floodDoorSlam`, on every conservatory and skybridge jump |
| Dark lift lobby in the walk-past | **Confirmed:** the lobby reads dark at 22 m. The bigger problem is the distance (bug 2) |
| Airlock north end is a dark wall | **Confirmed** (pre-existing) |

## Bugs found (priority order)

1. **No scripted checkpoint is ever saved; a death restarts the level.**
   - **Cause.** Nothing listens to `checkpoint:reached`; only `Game.reachCheckpoint` saves, from sequences and room
     entry.
   - **Effect.** These never set `game.checkpoint`: `cp_stairwell_climb` (session `onMidClimbSkip`),
     `cp_conservatory_clear` (the encounter) and `cp_skybridge_entry` / `cp_relay_*` (relay). `cp_stairwell_top` and
     `cp_conservatory_entry` are not emitted at all. A stealth death restores `breather` but places Okafor at the
     bottom of the stairwell.
   - **Repro.** Use `?jump=conservatory_clear` and run `__scene.events.emit('checkpoint:reached', {id:
     'cp_conservatory_clear'})`: `__scene.game.checkpoint` stays `null`. Or die in stealth and press Restart.
   - **Evidence:** `notes_finish_jumps.json` (`game.checkpoint probe`), `b7_after_restore.png`. Probably
     pre-existing plumbing, but it breaks this change's "one death and its restore" and the restore scenarios.
2. **The walk-past happens 22 m away and the Stalker does not walk past.**
   - **What happens.** The route (`lift_lobby_doors` through `lift_lobby_ramp_foot`) ends far from the bench where
     the breather and `conservatory_lift` put Okafor and Giles. It pauses at `lift_lobby_exit`. After the lure it
     usually goes straight to `gone` (0.02 s), so `stealth` starts with the Stalker in the lobby.
   - **Repro.** `?jump=conservatory_lift`, then wait about 47 s.
   - **Evidence:** `b6_walkpast_*.png`, `walkpastCam`.
3. **A second Okafor in Episode 3.**
   - **What happens.** `Squad` always builds the `medic` mate (`OKAFOR`), so an NPC Okafor follows the player
     Okafor from the stairwell into the dome. He stands in the bench, climb, walk-past and mist shots.
   - **Repro.** Any ep03 stairwell run; `__scene.npcs().actors` lists `okafor`/`medic`.
   - **Evidence:** `high\b5_deck_9.png`, `low\b7_mist_whiteout.png`. Likely pre-existing since Episode 3 made Okafor
     playable.
4. **The Low mist does not blind.** Fog density reaches 0.30 as on High, but objects about 10 m away stay readable
   on Low (edge density 0.238 against 0.064 on High).
   - **Repro.** `?jump=conservatory_stealth` on Low, then E at the console.
   - **Evidence:** `low\b7_mist_whiteout.png`.
5. **The dome is darker than the brief, and darker than the baseline under the canopy.**
   - **Reveal.** 56 High (target 90) and 46 Low (target 50).
   - **Under the canopy.** Bench view 27 against 59, bench 35 against 59, tank 34 against 48, overview 43 against 63.
   - **Glass.** Contrast 35 against a target of 90. The beams and plankton read; the fish don't read as fish at
     this pose.
   - **Evidence:** `scratch\compare\`.
6. **The lift indicator cannot be read from the bench** (22 m, behind trunks). See `b4_bench_view_lobby.png` and
   `b5_deck_*.png`.
7. **The Low collapse is unreadable.**
   - **What happens.** The flight is black. The sparks are big square sprites, and the Stalker can't be seen.
   - **Evidence:** `low\b1_framed_*.png`.
8. **Giles lags 4 decks behind a sprinting player during the chase.** He is below Flight 8B when it falls, and
   `stairwell_top` leaves him on Deck 4.
9. **Stray stairwell sounds on conservatory and skybridge jumps:** `stalkerHandSlamMetal` and `floodDoorSlam` at
   t 2.55.
10. **Stale whisper.** "Mist's dying" waits behind a story line and plays after the mist is gone. The `hint` priority
    lines should drop when out of date.
11. **Borrowed sound.** `archPass` still plays on the mist start (task 6.5 says to replace borrowed cues).
12. **Art notes.**
    - The vestibule's warm glow is a floor bloom blob, and its condensation reads as large white discs.
    - The welcome trigger starts 1.2 m inside the door.

## 8.2 Tests

- `npm run typecheck`: **pass**.
- The touched test files: **247/248 pass.** These are the 30 colocated tests of every file changed in 1aeb230 to
  a923841, plus `stairwellTower.test.ts`. The one failure, `creditsUsage` ("ep03: loads Power Box 01 but its roll
  does not credit it", `S01.json`), comes from the other session's uncommitted `ep03-stairwell-overhaul` work.
- `npm test` (full, default concurrency): **3043/3049 pass; 4 failing tests and 2 failing roll-up suites**
  (`voCatalog`, "failing tests"). None comes from this change:
  - `src/dialogue/debug/voCatalog.test.ts`: "unexpected unassigned VO files: wing_josh_split" (Episode 2, known,
    pre-existing).
  - `src/data/creditsUsage.test.ts`: `power_box` in `S01.json` (the other session's uncommitted work).
  - `src/ui/menus/episodeScreens.dom.test.ts:169`, "Credits on the title…" (expects a `Back` entry).
    **Pre-existing:** it also fails in a clean worktree at 7125cd6, before this change.
  - `src/world/setpieces/freight/freightStorage.test.ts:966`, "with physical interaction the Stalker shoves the
    spilled cargo…" ("a swing throws what it meets"). It fails alone too. **Pre-existing:** it also fails at 7125cd6.
  - Logs: `scratch\tests-touched.log`, `scratch\tests-full.log`.

## 8.3 After-shots

Taken at the 1.1 poses with `capture.mjs --remap` (High and Low, 1600x900). There are these differences from the
baseline:

- **Re-authored poses.** `07`, `08`, `09` and `18` use their `newHint` poses. `09` uses `at [31, 34.9, -40]`, on the
  walkway, because the hint `[28, …]` lies at radius 24, off the ring.
- **Deck 9.** `01` and `02` were retaken from `stairwell_top`.
- **Extra frames.** `05b`, `06b` and `17b` add the hint looks.
- **Files.** The shots are in `scratch\shots\`, the side-by-sides in `scratch\compare\cmp_*.png`, and the table in
  `scratch\compare\metrics-table.md`.
