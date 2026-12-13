# Episode 02 breach playtest

The approved artwork appears in Episode 02 as **Holding His Breath**. Its PNG matches the approved source byte for byte. The in-game composition moves with Josh's eyes. The cabinet is solid, the fronds and bubbles move in the water, and refracted light reaches the casework and floor.

## Campaign checks

Playtest used a private Episode 02 campaign build, a scratch save and headless Chromium. The route uses keyboard input with debug aim and native pointer lock disabled. The four jumps exercise different parts of the same sequence.

| Jump | What to check |
| --- | --- |
| `josh_lab` | Approach BS-03 via the north aisle. Solve Batch 47 and continue to the vault, lab, Security and Freight. |
| `josh_vaults` | Watch Theo leave, then turn toward the office glass on the way back. Imogen tries the door and Owen checks the readings. Checkpoint restart during the hide should return Josh to the spine with free control. |
| `josh_breach` | Try the radio first. The tank marker stays active. At cover, the roughly 27-second scene follows the landing, investigation, hand at the cabinet and exit. Movement and look return before the office warning. |
| `josh_trails` | Follow the trail north and operate the release beside the Security door. The lobby seals. Return to Freight and check for `cp_freight_entry`. |

On the vault run the first entry triggered the hide immediately, while Kerrigan was still running. The run paused and resumed, then restarted during the directed sequence at `cp_wing_breach`. Josh returned with free control. On the replay the cover event fired at 130.4 seconds of game time and the clear event at 154.4. The office warnings finished before the screams. No dropped speech was logged through the trails checkpoint. The cover timing above predates the slower crouch and longer breath hold. The run then reached `cp_wing_fire` and `cp_freight_entry`. Freight's own encounter remains separate.

## Vent entrance

Watch from Josh's side of the tank. The grate swings away before the first claw catches. The Stalker eases its head and shoulders out and hangs for a second with both feet still in the duct. The short arm releases first. The long claw strikes the floor just ahead of the feet, and the body settles low on all fours before rising toward the radio. Josh crouches from his current position and looks up gradually. He lets the Stalker drop into the bottom of his view before looking down.

## BS-03

Both feet should stay flat and apart while the Stalker reaches for the radio. At the cabinet the right foot should settle before the claw reaches around the north edge. These stops use explicit foot placements so the walking gait cannot aim a step past a pause into the next turn.

Josh stays at the west corner and watches BS-03 down the north aisle. He ducks back a step as the Stalker lets go of the radio. Check that the solid base breaks their sightline before the Stalker finishes turning. Josh stays down through the approach and the scrape, then looks out toward the vent once the Stalker turns away. The player should still have to discover how it hunts in Freight.

Josh's steps and the crouched camera share the same timing. Listen for two quick breaths during the retreat, a quieter breath as he settles, then a short intake. His breathing stops through the scrape, sniff and climb. Listen for the full shaky sigh just after the last foot clears the hatch. These are excerpts of Josh's existing run, steady and relief takes on the voice bus. Reduced Motion keeps the route and sound but removes the extra head movement.

## Vent exit

The Stalker uses its existing `haul` sequence with contact targets on the hatch. Watch for a planted crouch, a short spring, a metal impact as the claw catches, a small dip under its weight and a quick pull with the trailing foot last through the opening. The hatch hinges away from Josh. Check the silhouette against the duct and pipes from the crouched camera. Josh keeps looking at the empty vent as he catches his breath. He stands slowly and the player chooses where to turn next.

## Repeat the checks

Run `npm run playtest:serve -- ep02`, then `node scripts/playtest-ep02.mjs <port> breach` with Playwright Core available. The other routes are `lab`, `vault` and `trails`. Stop the private build with `npm run playtest:serve -- stop <port>`. The pause and restart check is an additional step described in `docs/PLAYTEST.md`.

The 16 new recordings passed the local transcription check and were listened to in dialogue order. Regression coverage includes the camera and actor lifecycle, swept player and NPC clearance, the office trigger, audio completion, the story gates and checkpoint states.
