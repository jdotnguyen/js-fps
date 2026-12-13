# Playtest notes

[12 December campaign runs and gallery restore](../2026-12-13-ep03-campaign-release/playtest-notes.md) cover the updated wing, the final intercom reply and the camera desk.

2026-12-10, on a private copy of the build, with a scripted player that walks the nav route and uses each thing as it
comes. It knows where everything is, so it does not judge pacing, fright or whether the next task is clear. Nobody has
listened to the wing, and nobody has played it for the first time.

## The wing

| Run | From | Result |
| --- | --- | --- |
| Standard, the whole wing in one go | `signals` to Hale's door open | Every step and checkpoint once and in order. About 4 min 40 s: the calls 55 s, the waiting room and stitching 70 s, Elias 16 s, the breakers 20 s, the talk at the door 91 s |
| Real keys and mouse | `signals` to Elias's death | Pistol taken, Mina treated, the wound wiped, the stitching skipped by holding Space, Elias shot with five rounds of twelve |
| The stitching by mouse, inside the level | `signals_patient` | Finished in 31 s by a script that knows every mark; all seven cues in order, then Elias on his feet |
| Never takes the pistol | `signals` to the fight | It is in hand when the stitching ends, 12 rounds and none spare (was missing; fixed) |
| Stands still before Elias | `signals_patient` | Giles comes in with the player at 39 health |
| Breakers, never shoots, keeps moving | `signals_breakers`, on Story, Standard and Survival | 100 health at the airlock each time, each breaker held with E for 2 s |
| Breakers, twelve rounds fired, then empty | `signals_breakers` | Nobody killed, 100 health, and the power comes back |
| Breakers, stands still among the risen | `signals_breakers` | Dies in about 10 s; the checkpoint restarts cleanly |

Episode 3 has not been played from its start to the credits (9.1).

Found and fixed while playing:

- The stitching picture never showed in the game, and then covered the subtitles and the skip prompt.
- Elias dropped six rounds, so the pistol had a reserve. An act's own weapons now get no rounds from what dies.
- A player who did not fight back was downed before Giles came in. He now also comes when the player is under 45 health.
- The pistol could not be seen on the dark floor. It has an optional objective, a marker and a glow while it can be taken.
- The lamps in the hall, the Exchange and the front office were too weak on Medium and High; the front office was black.
- Mina slid along in her sitting pose, and Mina and Elias wandered off before they were met.
- The risen followed the player onto the bridge and killed whoever stood listening to the talk. The airlock door now shuts
  behind the three, and the talk waits for the pistol to be put down.
- Dying during the talk opened Hale's door.

For a person to judge:

- Giles on the breakers fires all the time but seldom drops anyone: the game's rule for the squad, so that the player gets
  the kills. A player who keeps moving is never touched, on Survival too. That may be too easy to be frightening.
- By ear: the six calls, every new voice line, Elias behind and to the left, and the dragging passing overhead.

## The dark Exchange (10.5, and 6.3's question)

2026-12-11, `signals_breakers` on a private build, with the same kind of scripted player: it throws the hall breaker, waits
out the flashlight scene and then walks the nav route to the Exchange breaker, the office breaker and back to the airlock,
holding E for 2.5 s at each and looking where it walks (the beam ahead, a little down). It does not mash out of a grab.
`signals:risen` gives each start and its cause. The rule's numbers are in D8.

| Run | Result |
| --- | --- |
| Standard, Medium: stands in the hall door with the beam on the floor for 3 s, then puts it on the nearest | All six stand still and silent through the scene and the 3 s. The one lit shrieks and comes within a quarter of a second, with the one standing right behind it in the beam; the other four stay where they stood until the walk past them starts them |
| Standard, the beam kept on the floor, standing still at the Exchange breaker | The one by the door starts as he passes it (near), then one every 3 s from 5 s after he came in (kept waiting): all six on the move 18 s in. Standing there, he dies about 8 s after the first reaches him; the restart is clean |
| Standard, flashlight off, walking at the one by the door | It starts 2.8 m from him (near), the rest stay |
| Story, Medium, walking, never shooting | Died on the way out after the power came back: walking the route back through the Exchange door into all nine at once, grabbed and held. Before that, 93 health with every breaker thrown |
| Story and Standard, Medium, sprinting between breakers, never shooting | 100 and 90 health at the airlock |
| Survival, Medium, walking, never shooting | 37 health at the airlock |
| Survival, Low, walking, firing at whatever comes within 6 m (nobody killed) | 58 health at the airlock |
| Survival, Low, sprinting, the beam put on one from the hall door first | 100 health at the airlock |
| Standard, High: from the Exchange breaker, the beam on the floor, then on the operator | All stand; raised onto him he is lit standing behind his desk, and is round it and on the player 1.5 s later; one further back in line with him starts too |
| Dying in the dark (Standard) | The restart is lit, the dead lie where they were, "Reset the breaker in the hall" is the one objective and not done, and only the hall breaker is armed (`signals:breakers` open `hall`), with the scene to play again |

6.3's question: a player who keeps moving survives on Story and Standard when he keeps out of the crowd; on foot and walking
straight back into all nine after the power, he can be caught, even on Story. He is no longer untouched as in the first
build: stopping for a breaker near one that has started costs a blow.

For a person to judge:

- The one by the hall door (staff 8) is under 3 m from the doorway, so it always starts as the player comes in, often with
  the one behind it in the beam. That makes the first scare certain; move it if it should be the player's light that finds it.
- The shriek is the shamblers' own voice, sliced short and pitched up, with no new sound. By ear, in the dark.
- Those started come at 2.2 m/s until they land a blow, which makes them chase across rooms. If that is too hard on Story,
  lower `DARK_CHARGE` or give Story its own.
- Seen while marking the objectives: "Stop Elias" marks where he stood up (`signals_elias_up`), not Elias as he moves.

### Fixed: the operator dying as the flashlight scene ends (found in 9.1)

The level attached its set pieces before it read its anchors, so in the game the wing never had the operator's seat or
the waiting-room door. The operator never turned (no `signals:operator` in any 9.1 run), no knock came, and at the hall
breaker he stood up from the chair still facing his desk, 0.7 m into it, where no nav node is within 1 m. The director
counted him unreachable, and with the player out of sight of him for 10 s (the scene is about 9.5 s) culled him:
`enemy:culled`, then `enemy:died` with no killer. 10.5's runs came from `jump=signals_breakers`, whose restore sends the
operator's last change itself, so he stood up facing the board, on the floor. `src/world/level.ts` now reads walks and
anchors before attaching set pieces; `signalsWingLevel.test.ts` checks the wing in the built level (knocks at the door,
the operator facing the board, his stand point on the floor) and fails without the fix. Rerun on Standard, `jump=signals`
through the board, Mina and Elias, and `signals_breakers`: he turns 1 to 4 during the calls, the knocks come, and he
stands at (-8, -76.06) still and unseen for 14 s after the scene, then is round his desk and on the player 1.5 s after the
beam finds him. (`C:\Users\justi\AppData\Local\Temp\claude\s\052374084514\scratchpad\operator-death\`, runs
`fixed_signals\` and `fixed_breakers\`; the bug reproduced first in `repro1\`.)

## The operator (4.3)

2026-12-12, `jump=signals` on a private build, first time through. Lines 01, 03, 05 and 07 were patched while looking at
him (from the hall door, from the board turned round, and from the hall door again), and 02, 04 and 06 at the board with
him behind. After each in-view patch he stayed as he was for 5 s of staring; each change came only once the view was
turned away (1.2 s), and was there on looking back. All four changes were made with him off screen, none in view, and
none for 02, 04 or 06. Line 07 then brought the knocking. Lines 01, 03, 05 and 07 were patched by sending the board's use
event, since the board cannot be used while facing him.

The fourth change is now "head lifted, his open eyes on the room" (D4: the scan has no eyelids). The first `sig_op_4`
only raised the head, which could hardly be told from the third at the size he is from the hall door. He now also sits
back in the chair, chin a little up: from the door his outline changes from hunched to upright, and from the board his
face shows where the top of his head was.

Shots in order: `C:\Users\justi\AppData\Local\Temp\claude\s\052374084514\scratchpad\t4.3\run2\` (each in-view shot, then
the shot after looking away, with a crop of him beside each); the pose before and after the change, from the door, the
board and close: `pose_before2\` and `pose_after\` there.

For a person to judge: whether the changes are noticed by a player who is not looking for them, and the fourth by
someone who never goes near the desk.

## Memory and frame rate

`?memprobe`, High, 1280x720, 12 s after each jump, with the frame rate capped at 60 and other work on the PC.

| Jump | JS heap | Textures | Buffers | Audio | Frame, median / 99% |
| --- | --- | --- | --- | --- | --- |
| `stairwell_top` | 300 MB | 3030 MB | 53 MB | 750 MB | 16.6 / 20.7 ms |
| `conservatory` | 380 MB | 3044 MB | 53 MB | 750 MB | 16.6 / 19.9 ms |
| `signals` | 289 MB | 3040 MB | 53 MB | 778 MB | 16.7 / 18.9 ms |
| `signals_breakers` | 302 MB | 3044 MB | 53 MB | 783 MB | 16.7 / 20.7 ms |
| `skybridge` | 315 MB | 3040 MB | 53 MB | 756 MB | 16.6 / 20.5 ms |
| `relay_climax` | 303 MB | 3040 MB | 52 MB | 758 MB | 16.7 / 20.1 ms |

- Against `ep03-conservatory-blackout` (3095 MB of textures, 708 MB of audio): textures have not grown, and audio is up
  6-11%, from the new lines and sounds. Both are inside the 15% of `runtime-memory`.
- Vertex buffers were 32 MB when `ep03-conservatory-overhaul` measured them. Later changes to the dome are in the 53 MB
  too, so the wing's share is not known. The heap was read without forcing a collection, so it moves by tens of MB.

### Blood stamps (task 10.7)

About 490 `blood_decal` stamps were added in the four rooms (hall 54, Exchange 214, front office 162, waiting room 60; the
nine marks from before stay). Measured on the playtest build, headless Chromium (`--use-angle=d3d11`), `?memprobe`, High
(set in localStorage), 1280x720, frame rate capped at 60, 35 s after the jump so the level had finished loading, then
10 s of frames. The PC was busy with other agents' work, so only the median is steady. `?gore=reduced` builds no decals
and is the "before" half of each pair.

| Jump | Gore | Geometries | Textures | Frame, median / 90% / 99% |
| --- | --- | --- | --- | --- |
| `signals` | full (stamps) | 1470 | 3241 MB | 16.7 / 16.7 / 16.8 ms |
| `signals` | reduced (none) | 1397 | 3213 MB | 16.7 / 16.7 / 16.8 ms |
| `signals_breakers` | full (stamps) | 1446 | 3245 MB | 16.7 / 16.8 / 33.4 ms |

- The stamps cost nothing in the median and the 90th percentile (the display's 60 Hz cap), and 73 geometries and 28 MB
  of textures with the shared decal materials. No stamps were cut. The one 99% of 33.4 ms in `signals_breakers` is a
  single frame in 549 on the busy PC; a run of `signals` the same way gave 16.8 ms.
- The 3 GB of textures is higher than the table above (3040 MB) because the table was taken on other work, not because
  of the decals (reduced gore, no decals, reads 3213 MB).

## Full play (task 9.1)

2026-12-11, on a private build of the working tree, headless Chromium at 1280x720 on Medium, with a scripted player. This
play is from before tasks 1.4, 4.3 and group 8 and the change `ep03-relay-finale-polish`, which still change the episode;
9.1 stays open. Screenshots are under `C:\Users\justi\AppData\Local\Temp\claude\s\052374084514\scratchpad\t9.1\` (below,
`t9.1\`), with each run's `log.txt`, `events.json` and `summary.json`.

How it was played:

- Episode 3 is Coming soon, so New Game cannot start it. In the test browser only, the served manifest was changed to make
  it playable, starting in `stairwell`, with a made-up card and a pistol with no rounds (a playable manifest must have
  both). Then: New Game, Episode 3, an empty slot, Standard, the cold open and the opening cinematic watched through, and
  the level from the Deck 1 hold to the credits, with no jump (run `t9.1\full2\`).
- The player walks the navmesh, looks at each thing and uses it with E when the game shows the prompt. It knows where
  everything is, so it is faster than a person and cannot judge fright or pacing by ear. In the dome it walks crouched and
  stands still while the Stalker is within 7 m (it reads the Stalker's position). It aims at Elias by his position.
- Not done the way a person would do them: the stitching was skipped by holding Space, and the Signal Lock's two sliders
  were set by the script. The skip was the script's fault, not the game's: it read an element 10.8 removed
  (`.stitch-prompt`) and pressed at the wrong breath. Played by mouse in the overnight check below, the stitching
  finished in 35 s with every press on its mark.
- The full run's script stopped watching too early at the credits. The ending and credits were watched again from
  `relay_post_flood` with the session's episode set to `ep03` (run `t9.1\ending2\`).
- The wing again on Story and on Survival: `jump=signals` to the Relay gallery (runs `t9.1\wing_story\`,
  `t9.1\wing_survival\`). The player runs between the breakers and never shoots there.

### Play time

Standard, New Game to the title screen, no deaths:

| Part | Time |
| --- | --- |
| Cold open | 34 s |
| Opening cinematic | 58 s |
| Main Stairwell: the hold, the climb (sprinting), the collapse, to the dome door | 59 s |
| Conservatory: the walk to the bench and the talk | 78 s |
| Conservatory: the lift climb and the walk-past | 68 s |
| Conservatory: lights, tank, valve, breaker | 44 s |
| The dome to the wing's hall, through the airlock | 26 s |
| Signals wing: the seven calls | 62 s |
| Signals wing: the knocking, the pistol, the waiting room | 20 s |
| Signals wing: the stitching (skipped) and Elias | 10 s |
| Signals wing: after Elias, the three breakers, back to the airlock | 46 s |
| The bridge and the talk at Hale's door | 104 s |
| Hale, the flood, the Signal Lock, until the credits begin | 47 s |
| Credits, to the title | about 80 s |
| **Total** | **about 12 min 20 s** (about 9 min 20 s without the cold open, the cinematic and the credits) |

The wing (`signals` to the gallery) took 242 s on Story, 242 s on Standard (the same stretch of the full run) and 243 s
on Survival. On all three the player reached the airlock at 100 health; Elias took four to seven rounds. A person will
be slower everywhere the script knows the answer: finding the board and the breakers, the stitching (31 s for a script
that knows every mark, earlier), and the stealth. This play cannot say whether the episode reaches the 18-23 minutes the
proposal estimates; it is well short of that at a scripted pace.

### Where the next task was unclear

- **The Skybridge airlock, after the dome.** No objective from the dome's breaker until the player stands in the wing's
  hall. Giles says "let's get onto the Skybridge", the airlock's bridge door is locked ("Check locked door"), and the open
  door to the hall, lit green on the left, is the only way. A person has to work out that the way to the bridge goes
  through the side door. (`t9.1\full2\20_cleared_no_objective.png`, `t9.1\full2\21_airlock.png`)
- **The Relay console after the flood.** "Cross to the Surface Relay" is done on entering the gallery, and nothing follows
  it: the console is open only by the toast "Flood interlock tripped / Surface Relay Console unlocked", while Hale is
  still talking. (`t9.1\full2\39_console_ready.png`)
- After Deck 9 and through the dome's first minutes there is no objective either, but Giles leads and there is one way,
  so that read as clear.
- "Stop Elias" still marks where he stood up, not Elias (as noted under 10.5).

### Dead stretches

- **Waiting for Giles at the bench.** A player who walks straight to the bench gets there about 50 s before Giles, the
  last 33 s with no line and nothing to do (from "That green tank, on the west side?" to his "We kept it quiet").
- **Hale's door.** 95 s standing on the bridge while Giles works the lock and the three talk. It is filled with the talk,
  but the player has nothing to do; no skip prompt was on screen 6 s in (`t9.1\full2\36_hale_door.png`). This is the
  longest stretch without a task in the episode.
- The bridge walk to the door: 19 s between Giles's first line and his line at the lock. Short.
- The lift climb (68 s) and the opening cinematic (58 s) are fully filled.

### How the ending plays now

The gallery door opens 96 s after the talk starts and Hale's scene runs on its own clock, not the lines'. The events
outrun the voices: the breach starts while Okafor's first answer is still playing, the window floods 5 s later, and the
console unlocks 4 s after that, while Hale's second line ("Everything I authorized followed direct corporate protocol") is
still playing. The script used the console at once; the buoy went up before Okafor's "Read your own relay audit" was
heard, and Hale's "wait, what is that in the vent?! Open the bulkhead!" played 26 s after the flood and 2 s after
`relay:finished`. The last three lines (Giles on the flooded booth, Okafor on the buoy, Giles on being stuck up here) play
over the buoy scene as the credits begin. Mina is not in the scene. The credits (the buoy rising, the headline, the roll
for Episode 3, "Thanks for playing") take about 80 s and end on the title with "Episode 3 complete". This is the part
group 8 and `ep03-relay-finale-polish` are to change. (`t9.1\full2\39_console_ready.png`,
`t9.1\full2\42_credits.png`, `t9.1\ending2\05_credits_4.png`, `t9.1\ending2\08_after_credits.png`)

### Bugs seen

- **The stitching panel is cut off at 1280x720.** The black bar at the bottom of the scene covers the panel's second
  line, so the instruction cannot be read in full ("Move the mouse to the circle, then hold Click and wipe the ...").
  (`t9.1\full2\27_stitch_screen.png`, `t9.1\d_wing\06_stitch_mid.png`)
- **The operator dies as the flashlight scene ends.** On all three difficulties, `enemy:died` for `signals_operator`, by
  nobody, about 0.4 s after `signals:dark_ready`, at his chair, just as Giles's light comes on; he never stands in the dark
  or comes at the player. Only the five staff are left to start. The 10.5 runs had him standing until lit. Cause not
  found. (`events.json` of `t9.1\full2\`, `t9.1\wing_story\`, `t9.1\wing_survival\`)
- **Hale's scene: the lines fall behind the events**, as above.
- The breakers did not threaten the scripted player: with the risen started by walking near (two), by waiting (one) and by
  the power (two), it reached the airlock at 100 health on Story, Standard and Survival without firing.
- No page errors in any run.

## Overnight check (2026-12-12)

A private build of the working tree, headless Chromium at 1280x720, Medium, with the 9.1 scripted player (tutorial
prompts off, pointer lock faked). Runs and screenshots are under
`C:\Users\justi\AppData\Local\Temp\claude\s\052374084514\scratchpad\overnight\` (below, `overnight\`). Each run has a
`log.txt`; the wing run also has `events.json` and `summary.json`.

- `overnight\wing_standard\`: Standard, `jump=signals` to the Relay gallery, with no deaths, in 5 min 33 s. The script
  played the board, the knocking, Mina's stitching (with the mouse), Elias, the hall breaker and its scene, the dark
  Exchange and the other two breakers, then the talk at Hale's door.
- `overnight\dark_story\`: Story, `jump=signals_breakers` to the airlock.
- `overnight\objective3\` to `objective5\`: the new objective from `jump=conservatory_clear`. `objective\` and
  `objective2\` are from a broken script (it aimed the view at NaN), so ignore them.
- `overnight\look\`: the hall's door sign, and the Exchange from the hall door and from its middle, on High.

### The fixed items

1. **The operator: fixed.** His four changes came during the calls, each at the patch of 01, 03, 05 and 07 while the
   player faced the board (`signals:operator` 1 to 4). The knocks came twice, 10 s and 16.5 s after 07. After the hall
   breaker he stood at (-8, -76.06) for 14 s while the beam stayed in the hall. Lit from the Exchange door, he started
   (`signals:risen` operator, `lit`) and had moved 2.2 m within 1.8 s. He was never culled (no `enemy:culled` in either
   run). He died only to the player's shots, and on Story the run went the same way. Shots: `wing_standard\02_` to
   `09_operator_*.png`, then `23_dark_ready.png`, `24_op_dark_before_lit.png`, `25_op_lit.png` and `26_op_coming.png`.
2. **The fourth change (`sig_op_4`) shows.** Compare `wing_standard\07_operator_after_call_6.png` (third change: turned
   to the player, head down) with `09_operator_after_knocking.png` (sitting up, head raised). Seen from the board it is
   clear. Whether a player who isn't looking for it notices is for a person to judge.
3. **New objective `obj_sig_wing`:**
   - It appears at the cleared dome and the HUD reads "Find another way onto the Skybridge". It stays through the
     airlock (`cp_skybridge_airlock`), a death there and a load of the airlock autosave. It ends on entering the hall,
     and "Patch through the held calls" follows (`objective3\`).
   - Its marker is on `D_B01E_E01` (`objective3\02_c_airlock_side_door.png`). Facing the locked bridge door, the edge
     arrow points left to it (`03_d_airlock_bridge_door.png`).
   - **New, wrong:** a death in the dome, or a load of the autosave taken at `cp_conservatory_clear`, brings the player
     back with no objective at all (`objective4\log.txt`, `objective5\01_c_after_death_dome.png`). The likely cause:
     `Game` (`src/game/game.ts`) listens to `checkpoint:reached` before the objective tracker does, so it writes the
     autosave before `obj:obj_sig_wing` is set. A restore does not send `checkpoint:reached` again. It is the only
     objective in the game that starts on `checkpoint:reached`. In a real play the dome's checkpoint is taken through
     the same event, so this should happen there too; this check only came from the jump. The objective's own tests
     send the event to the tracker alone, so they miss it.
   - **That one is fixed** (cause confirmed in the code). The objective now starts on a new `signals:way` event
     (`{ shown }`), not on `checkpoint:reached`. The Signals wing sends it with `shown: true` when `cp_conservatory_clear`
     is reached and on every restore, with `shown` true only from that checkpoint to the hall
     (`signalsRestoreForCheckpoint` gives the restore a `way` flag). A restore therefore puts the objective back whatever the
     save held, and drops it again on a restore at or after the hall, so it is never beside "Patch through the held calls".
     A debug jump to a later wing checkpoint sends `way` false and does not start it. `Game` and the shared save order
     are untouched. Regression test: `src/app/signalsWayObjective.test.ts` (the real `Game`, saves, wiring, wing and
     tracker; it fails on the old `startOn`). Browser, `jump=conservatory_clear`: after a death in the dome and after two
     loads of its autosave the HUD shows the objective with its marker (`objfix\death\01_c_after_death_dome.png`,
     `objfix\load\02_b_after_load_2.png`, same scratchpad).
   - **New, minor:** from the dome door, the marker on the side door sits in front of the locked bridge door at the end
     of the airlock, so from there it seems to mark the locked door (`objective5\00_a_marker_from_dome.png`). Inside the
     airlock it reads correctly. Left as it is: the script aims the view at the marker, which puts it dead centre on the
     far door; the side door is in the west wall, and any point inside the airlock by it projects almost the same.
4. **The stitching: fixed.** It was played with the mouse and finished in 35 s. Every press landed on its mark, and the
   panel's title advanced on each one (`wing_standard\stitch_panels.json`, shots `11_` to `19_`).
   - The wording is about the mouse: "Move the mouse to the circle, then hold the mouse button and wipe the blood
     away.", "Wait for her breath out, then hold the mouse button." and "Move the mouse to the circle and hold the
     mouse button to tie the knot."
   - The panel stays 92 px tall, from y 536 to 628. That is above the bottom black bar (from y 641), with no empty strip
     on the steps without the breath bar (`18_stitch_tie.png`).
   - Subtitles sit at the top (y 92) while the panel is up (`16_stitch_wait.png`).
5. **Dressing and credits:**
   - The Exchange has no floating fish or paper in any shot (`look\01_` to `08_`).
   - The operator is credited as Eric's model in Episode 3's `credits.json`: "Eric Rigged 001 ... Signals Operator and
     Staff". The `CREDITS.md` row for Eric said only "Crew body"; it now says "Crew body, and the Signals Operator and Staff of Episode 3".
   - **The hall's door sign may still be wrong:** "SIGNALS" reads, but under it there is only a row of short bars, like
     the tops of a cut-off second line ("EXCHANGE"). The sign is `door_sign` for `D_E01_E02`, at `y` 2.8 and
     `height` 0.52 (`look\00_sign_close.png`, `wing_standard\00_hall.png`). It needs a look by eye.
   - **That one is fixed.** The sign was drawn whole; the door's header covered it. The header stands 2.40 m to 2.76 m
     and 0.30 m out from the wall's centre, and the sign, lowered under the hall's 3.2 m ceiling, hung 0.28 m out, so the
     header hid "EXCHANGE" all but its top 5 mm. The sign now hangs in front of the header (`pos` x -1.72 to -1.64, as the
     research wing's W6 and W7 signs at `y` 2.78 do). A new test in `src/world/signLettering.test.ts` fails on any door
     sign that comes down past its door's header top while behind it (`DOOR_HEADER` in `src/world/kit/structure.ts`,
     which builds the header); only this sign failed. Before: `signfix\00_before_high_close.png`,
     `01_before_high_far.png`; after, High and Low: `signfix\after_high\` and `signfix\after_low\` (same scratchpad).

### Tests and build

- `npm run typecheck`: passes.
- `npm test`: 3496 tests, 11 fail.
  - Known, not this change: `src/ai/spawner.test.ts` (priyaArm), `voCatalog.test.ts`, `stalker.test.ts` and
    `freightStorage.test.ts` ("a swing throws what it meets").
  - Not this change either: six cinematic tests fail with `ReferenceError: document is not defined`, from
    `clueSpans` in `src/ui/hud/subtitles.ts:32`, which the committed `examine-objects` change (b873bb5) added. They are
    `mainStairwell.test.ts` ("MainStairwell prepares, plays to completion ..."), two in `subDescent.test.ts` ("the
    whole scene: one set drawn whole ..." and "skipping mid-scene frees everything at once") and three in
    `topsideCall.test.ts` ("aborting mid-scene ...", "the whole scene: card, cuts ..." and "the tablet plays the feed
    ...").
  - Also failing: `src/world/wallClearance.test.ts` "stairwell: wall-mounted props stay clear of wall structure":
    `H01_relay_gallery: cctv_wall:relay_cctv@-1.78,32,-104 overlaps wall_plain@0,8,-26`. `H01_relay_gallery.json` is
    staged by another agent's work on the relay gallery, not this change's rooms.
- `npm run build`: passes. It warns that `session` is 1536 kB, over its 1500 kB budget (`startup-bundle` spec).
- No page errors in the wing runs.

## For the user to test

Open each on your own copy of the game: `?level=stairwell&debug&slot=scratch&jump=...`

- [ ] Listen to the board's calls, with headphones: `jump=signals`
- [ ] Elias behind and to the left during the stitching, eyes shut, headphones: `jump=signals_patient`
- [ ] The stitching's look and feel, for approval (task 1.4): `jump=signals_patient`
- [ ] The flashlight scene's sounds and Okafor's "There it is.", and Giles's two rewritten lines (`sig_giles_breakers`,
      `sig_giles_b1`): `jump=signals_breakers`
- [ ] The shriek of the dead in the dark, and whether the dark Exchange frightens: `jump=signals_breakers`
- [ ] Whether the operator's four changes are noticed by someone not looking for them: `jump=signals`
- [ ] The drag overhead at Hale's door, with headphones: `jump=skybridge`
- [x] The objective after the dome survives death and reload. See the `objfix` runs above.
- [ ] How dark the Exchange reads on High before the breakers: `jump=signals`
- [ ] The hall's door sign over the Exchange door: `jump=signals`
- [ ] Dead stretches: the waiting at Hale's door (95 s), `jump=skybridge`, and at the dome bench (50 s),
      `jump=conservatory`
