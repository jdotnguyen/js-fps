# Episode 3 closeout

## Continuous run

On 19 December 2026, headless Chrome ran the full campaign build at 960 × 540, Low, Standard difficulty and subtitles on. The run started at New Game → Surface Relay in an isolated scratch slot. Browser automation used keyboard and mouse input, set the player's look direction and operated the console controls. Native pointer lock was disabled. No jumps, checkpoint reloads, dialogue skips or story state edits were used on this run. Time spent inspecting rooms is included in the 13:49 completion time.

| Route | What happened | Checkpoints observed after control began |
| --- | --- | --- |
| Meridian to Deck 9 | The call and title led to the camera feeds and pressure door. Giles covered the climb. One collapse ended the pursuit. | `cp_stairwell_secured`, `cp_stairwell_top` |
| Conservatory | Equalised the door, followed Giles and listened through the bench scene. The exit objective replaced the escort. | `cp_conservatory_entry`, `cp_skybridge_airlock` |
| Signals | Heard the telephone, patched all seven lines, took the pistol, treated Mina through five stitches and the knot, survived Elias with Giles's help and crossed the blackout. The bridge objective appeared with power restored. | `cp_signals_entry`, `cp_signals_patient`, `cp_signals_friend`, `cp_signals_breakers`, `cp_signals_powered` |
| Skybridge | Reached the lock before the conversation ended. Giles and Mina made the crossing. The lock released after the conversation. | `cp_skybridge_entry`, `cp_relay_door` |
| Surface Relay | Hale asked for help after the strike outside. Mina finished her answer before the flood. The partition held, the interlock released and Signal Lock sent 7/7 packets. The buoy sequence and credit roll played. | `cp_relay_gallery`, `cp_relay_post_flood` |

The first ending completed via recovery. Walking to the camera desk when Mina finished speaking put the player across her route. Repeating from the flooded checkpoint reproduced the stall beside Giles. The 12-second limit correctly prevented a soft lock. Mina now leads the walk as she answers, and the ending still waits for the line, the seated performance and the static. The recovery limit is unchanged.

## Sound and presentation

Reviewed the captured mix at the opening, pursuit, garden, calls, treatment and breach. Elias's offscreen voice intentionally plays independently of Mina during treatment. No timing changes to the Signals scene. The first run exposed unloaded playback requests at menu entry, during covering fire and on the relay terminal. The cold open also let the last spoken subtitle fade over the roar, and a remote door unlock displayed a raw door ID.

## Rebuilt checks

- Started the Meridian call from New Game again. All five distinct subtitle cues appeared, including static and the roar. A frame-by-frame opacity check never saw more than one at a time.
- Climbed from `stairwell_secured`. The captured mix included Giles's covering shot. The unlock toast at garden entry named the Skybridge Airlock.
- Opening and solving the relay console from `relay_post_flood` produced both UI sounds. No unloaded audio warnings recurred in the rebuilt checks. The initial title sound is skipped if its sample is still loading.
- Repeated the original walk from the console to the camera desk at the end of Mina's answer. She sat beside Giles before the last line ended. The line finished at 34.10 seconds, static began at 34.13 and `relay:finished` reported `writing` at 37.13.
- Loading the Conservatory autosave through the pause menu while inside the entry trigger initially restored movement but left the airlock locked. The level still considered the player inside the trigger. Episode 3 checkpoint loads now clear the old occupancy when rearming the triggers ahead.

On the next build I reloaded the entrance autosave from the same spot. One entry fired on the first simulation tick. The follow objective became active, Giles walked toward the bench, and the locked door returned to its closed, usable state. An ordinary script retry still requires an exit and re-entry.

A separate post-flood check looked down at the desk with a debug camera. Before handoff the desk book was hidden and the pencil at rest. Only the carried book was visible during handoff. When Mina sat, only the desk copy remained visible and the pencil advanced along the page. The ending again completed with `writing`.

[Garden entry](checks/garden.jpg) · [Reload](checks/reloaded.jpg) · [Mina's answer](checks/reply.jpg) · [Camera watch](checks/wrote.jpg) · [Notebook](checks/name.jpg) · [Credits](checks/roll.jpg)

## Verification and scope

- Passed 196 focused Episode 3 tests and 46 shared tests, including checkpoint, relay, audio planning, door label and subtitle regressions. TypeScript passed.
- Strict validation passed for the four changes and all three affected main specs. Standard validation passed for all 133 specs. The additional repository-wide strict run rejected warnings in 46 other specs.
- The continuous run used a frozen build. The rebuilt checks repeated affected paths. Concurrent Signals surface work and further changes to Hale's flood animation are separate from this review.
- Debug output included shader compilation warnings and out-of-level references, including Episode 1's `quiet_restore` during the scratch reload. The reload restored the Episode 3 objective and opened the route. The Node suite also logged optional motion pack import warnings. No physical pointer lock, controller, high-quality performance or manual audio balance certification was attempted.
