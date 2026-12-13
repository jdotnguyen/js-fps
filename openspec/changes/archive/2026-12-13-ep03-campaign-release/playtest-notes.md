# Surface Relay playthrough · 12 December 2026

Private production copies, scratch profile, 1152 × 648 headless Chromium, High graphics, normal physics. A scripted player used the same movement, look, hold and terminal inputs as the game. The harness disabled native pointer lock, read events and checkpoints for timing, and saved frames. It did not set story flags or teleport the player through the campaign.

## New Game

Surface Relay is listed on a fresh profile. Select a slot and Story. The call and the landing film can finish or be skipped. At the live handoff the player faces into the lobby with the lift objective active. The game saves the inspection at `cp_stairwell_start`. Cycling all 16 gallery images also loaded 16 distinct files, including A Garden in the Deep.

## First pass

The first campaign run completed the desk, simultaneous locks, Deck 4 breach, climb, Flight 8B fall and pressure cycle. The Stalker caught the player at the east crossing. Restart returned to the bench with lights on. Waiting for the crossing to clear and crouching through the dome reached the console, tank and breaker. Both intermediate saves fired. The path to the north door reached the airlock and the held calls.

Patched seven channels with E. The last call ended before the knock, then the door opened. Used the built-in stitching skip after the panel opened. Giles ended the encounter with Elias. The player restored the hall, Exchange and front office breakers, returned to the bridge and waited for the full conversation at Hale's door. The player entered the gallery, watched the booth flood, tuned the two waveforms with the arrow keys and pressed Enter. The terminal reported seven of seven sent. The buoy rose, the ambient roll started, and the menu reported Episode 3 complete on Story with 13:03 on the slot. This included pauses for inspection. It is not a first-time human completion estimate.

## Integrated build

The second run used the new deck lamps, rougher wet paving, dressed Signals rooms, glass tube, exterior pressure stacks, updated gallery and new dialogue. No restart was needed to get past the hunter on this run. The blacked-out approach stayed readable from a crouch. After the room's power failed, the player recovered via the three breakers and reached the bridge. The bridge map was visible at the midpoint.

The final seven packets transmitted. Mina answered Hale over the intercom before the breach. After the buoy launched, Okafor and Giles spoke, then Mina answered Okafor about the notebook and crossed to the camera desk. The slot reported Episode 3 complete on Story at 11:46. Fast-forwarding the credits reached Thanks for Playing. Both full passes used the in-game stitching skip. A separate mouse playthrough of the stitching is recorded in [the wing notes](../2026-12-13-ep03-left-outside/playtest-notes.md).

## Checkpoint and visual checks

- On Low with reduced motion, reduced flashing and physics off, restored `stairwell_top`. The pressure gauges and amber button were readable. Pressing E cycled the seal and the landing led onto the stone path. The canopy, brass lamps, dome ribs and bench remained in view, including the reverse angle toward the airlock. Giles reached the path independently. The release run covered the same route on High with physics on.
- On Low, Standard, `relay_post_flood` put the player on the dry side of the partition, within reach of the tuned-signal controls. The booth was flooded. The launch shaft stayed visible to the left of the waveform monitor. E, arrow keys and Enter sent all seven packets and the slot reported Episode 3 complete.
- The bridge through the glass ribs is the closest match to its gallery painting. The playable garden keeps the darker ocean overhead. The Exchange is wider and darker than the painting so the board is visible from the entrance. Looking at Hale from the doorway leaves more distance to the partition than in the close-up painting.
- Restored `conservatory` on Low facing into the grove. Turning around showed Giles at the open lock. At `conservatory_dark` the objective pointed to the tank with both optional distractions available. The rail lights and tree silhouettes still separated the path from the planting.

## Final camera desk check

A close camera check exposed two failures hidden by the dialogue and completion events. Follow AI took Giles back before his first walking frame, and Mina's feet stopped against the solid chair just outside the normal pose transition distance. The relay now keeps control of Giles, aligns the two chairs with the monitors and allows the final step onto those marked seats. The ending leaves time for the sit animation, with a timeout if an actor is unavailable.

On High at `relay_post_flood`, Giles walked from the console to the left chair. Mina approached the player, received the notebook, then sat to his right. Both actors reached the authored chair coordinates and kept their seated poses through the end event. An inspection camera was used for a close look at this final moment. The original trigger had left a crossing objective visible on a debug restore. Reloading after the fix showed it checked off, then cleared it from the HUD.

## Verification scope

The production build and typecheck passed, as did the 422 focused tests and strict validation of six changes and eight specs. The separate wall clearance run passed the stairwell level, including the camera bank. It still reported two overlapping fittings in U13 of Episode 4. Earlier findings in the research wing cleared on rerun.

This was a scripted playthrough. Novice difficulty, headphone localization and the complete matrix of Story, Standard and Survival checkpoint replays still need separate evaluation.
