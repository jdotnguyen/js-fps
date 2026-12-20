# signals-wing Specification

## Purpose

Defines Episode 3’s Signals Exchange. A ringing telephone draws something outside the hull. Its approach echoes through the duct. Okafor then patches the held calls, treats Mina and restores power to the bridge.

## Requirements

### Requirement: The held calls play from the board
The Signals Exchange SHALL hold seven held calls on a patch board in the room. Patching a line SHALL play its call from the
board's speaker while the player can move freely. Lines 01 to 06 SHALL be patchable in any order and 07 only after them.
Patching another line SHALL cut off the call that is playing. The calls SHALL remain held for the Surface Relay.

#### Scenario: Patching two lines quickly
- **WHEN** the player patches line 03 while line 01 is still speaking
- **THEN** line 01 stops, line 03 plays, and both count as patched

#### Scenario: The relay still has seven calls
- **WHEN** the player later opens the Surface Relay's terminal
- **THEN** seven calls are queued there

### Requirement: Every patch channel shows its state
Each line SHALL have its own numbered physical socket, origin and time. An amber ring SHALL identify an available line.
The seated plug and green pilot SHALL distinguish a patched line, including after its call ends.

#### Scenario: A patched line stays connected
- **WHEN** the player patches line 03 before 01 and the recording finishes
- **THEN** 03 retains its plug and green pilot, 01 remains amber and 07 remains unavailable

### Requirement: Okafor does not listen to Medbay's call
Patching line 04 SHALL NOT play the call. Okafor SHALL say that he will not hear it, and the line SHALL count as patched.

#### Scenario: Patching line 04
- **WHEN** the player patches line 04, marked Medbay 09:29
- **THEN** no call is heard, Okafor speaks one short line, and the board shows it patched

### Requirement: The last call leads to a knock

Line 07 SHALL be Mina asking Hale to open the door. At its end or dismissal the recording SHALL give way to a live knock at the waiting room glass beside the board. Access to Mina and the guard’s pistol SHALL become available together.

#### Scenario: After line 07
- **WHEN** line 07 finishes or is cut off at `signals`
- **THEN** Mina raises her hand at the glass beside the seven channels, the knock comes from her position and the adjacent door opens for treatment (browser check against plate 07)

#### Scenario: Leaving the board
- **WHEN** the player turns away during the call
- **THEN** the objective and unlocked access persist without a required gaze or replay

### Requirement: The operator changes only while unseen
A dead operator SHALL sit in the Signals Exchange. As lines are patched they SHALL change in up to four small ways. A change
SHALL happen only when the player has seen the operator since the last one and they are now out of view. The operator SHALL
NOT attack before the breakers.

#### Scenario: Staring at the operator
- **WHEN** the player watches the operator without looking away
- **THEN** they never move

#### Scenario: Looking back
- **WHEN** the player sees the operator, patches lines with them out of view, and looks back
- **THEN** something about them is different, with no sound having marked it

#### Scenario: Never looking
- **WHEN** the player patches every line without once having the operator in view
- **THEN** the operator is still as they were at the start

### Requirement: The friend says to see to her first
The waiting room SHALL hold Mina, wounded by the door Hale closed, and her friend Elias, who has no wound that shows and
says to see to her first. Okafor SHALL only be able to treat Mina.

#### Scenario: Trying to treat Elias
- **WHEN** the player uses Elias before treating Mina
- **THEN** he waves Okafor off towards her, and nothing else changes

### Requirement: Elias turns while Mina is stitched
During the stitching Elias SHALL be heard worsening and then going silent, and never seen. When the picture returns his
chair SHALL be empty and he SHALL be on his feet as an ordinary infected with his own body, at least 3 m from the player.

#### Scenario: The player pauses between stitches
- **WHEN** the player pauses after Elias starts struggling to breathe
- **THEN** his breathing continues at its current stage without advancing the cues or replaying speech
- **AND** the final exhale silences his breathing before his chair creaks

#### Scenario: Mina returns to the chair
- **WHEN** Mina leaves the waiting room glass
- **THEN** she approaches the front of the chair, turns once in the clear and lowers into the seat

#### Scenario: The picture comes back
- **WHEN** the last stitch is tied
- **THEN** Elias's chair is empty, he stands at least 3 m away, Mina cries a warning and the player can fire (browser check: `?jump=signals_patient`)

### Requirement: The player kills Elias
The player SHALL have the pistol for this fight. If it is empty, the player is badly hurt, or the fight has gone on for
20 s, Giles SHALL come in and finish it. Mina SHALL NOT be a target and SHALL NOT be hurt by the player's shots.

#### Scenario: Out of bullets
- **WHEN** the player misses with the whole magazine
- **THEN** Giles comes in and kills Elias, and the story goes on

#### Scenario: A player who left the pistol
- **WHEN** the player goes to the waiting room without having picked up the pistol
- **THEN** Okafor has it in hand when the stitching ends

### Requirement: The risen move when a light finds them
After the lights go out, the risen standing in the Exchange SHALL stay still until the player's flashlight or Giles's
weapon light falls on them, the player comes within about 3 m, or a few seconds pass after the player enters. Each SHALL
then come at the player with a shriek or a growl. Some of the dead SHALL stay down and rise behind the player during the crossing.

#### Scenario: Lighting one
- **WHEN** the player's light falls on one of the standing risen in `signals_breakers` (browser check)
- **THEN** that one shrieks and comes at the player, and the others in the dark have not moved

#### Scenario: Never lighting them
- **WHEN** the player crosses the dark Exchange with the light on the floor in `signals_breakers` (browser check)
- **THEN** they still come within a few seconds, and the exit remains reachable

### Requirement: Giles stays with Okafor
During the transfer Giles SHALL go with the player to the waiting room exit and stay near him in the dark, with his weapon light
on. Mina SHALL be behind the shut waiting room door and SHALL NOT be a target.

#### Scenario: Throwing the hall breaker
- **WHEN** the player engages the transfer in `signals_breakers` (browser check)
- **THEN** Giles is beside him

#### Scenario: Staff at Mina's door
- **WHEN** one of the risen reaches the waiting room door
- **THEN** it does not attack the door or Mina

### Requirement: Okafor puts the pistol down
When the power is back Okafor SHALL be unarmed again for the rest of the episode, whatever is left in the pistol.

#### Scenario: Rounds to spare
- **WHEN** the power comes back with five rounds left
- **THEN** he puts the pistol down, and the weapon and its ammunition are gone from the HUD

### Requirement: Hale's lift is seen and not explained
Hale's front office SHALL hold the shut door of a private lift marked for one person. Using it SHALL only say that it has
no power, before and after the transfer.

#### Scenario: Trying the lift with the power back
- **WHEN** the player uses the lift door after the crossing in `signals_breakers` (browser check)
- **THEN** it says it has no power and stays shut

### Requirement: The wing is saved and put back exactly
The wing SHALL save a checkpoint on entry, before the stitching, after it, after Elias's death and when the power returns.
Each, and its debug jump, SHALL put back the lines, the operator, Mina, Elias, the staff, the doors, the transfer and the
pistol's rounds as they were. No checkpoint in the wing or after it SHALL bring the stairwell pursuer back or replay the phone.

#### Scenario: Dying to Elias
- **WHEN** the player dies in the fight with Elias and restarts
- **THEN** the stitching is done, Elias is on his feet, and the pistol has the rounds it had

#### Scenario: Dying at the breakers
- **WHEN** the player dies after the outage before the office exit
- **THEN** the restart has the transfer still to engage, the staff lying where they were, and Elias dead

#### Scenario: The bridge crossing is finished inside the relay
- **WHEN** the player loads the gallery or post-flood checkpoint
- **THEN** the bridge crossing objective is complete and the restore does not replay the gallery entry trigger
- **AND** the objective remains active when loading outside Hale's door before entering

#### Scenario: The dome stays cleared
- **WHEN** any checkpoint of the wing is loaded
- **THEN** the Conservatory is lit and safe with both men already through the north exit

### Requirement: The dome's rock shelf stays below the wing
The rock shelf round the Conservatory dome and its boulders SHALL stay below the floor of every room in the level, the wing's
included.

#### Scenario: Hale's front office
- **WHEN** the level is built
- **THEN** no point of the shelf or a boulder is above the floor of any room cell, the front office's north wall included

### Requirement: The dead have bled
The wing's floors and walls SHALL carry blood round the bodies, with drag trails between them, at no more than about 25
stamps per cell on average. With reduced gore on, none of it SHALL be drawn.

#### Scenario: Reduced gore on
- **WHEN** `signals` is loaded with reduced gore on
- **THEN** no blood decal is drawn in the wing

#### Scenario: The frame time holds
- **WHEN** `signals` and `signals_breakers` are measured with `?memprobe` on High
- **THEN** the median frame time is within 1 ms of the numbers in `playtest-notes.md`

### Requirement: Signals lies on the way to the bridge

The north airlock SHALL open into a compact Signals Exchange. The waiting room SHALL face the board across an interior window. The front office SHALL lead onward to the bridge. No required step SHALL send the player back to the north airlock.

#### Scenario: Entering the Exchange
- **WHEN** the player enters with Giles from `skybridge_airlock`
- **THEN** the switchboard, waiting room and direction to the bridge are legible together, with a glimpse of the relay across open water (browser check against plate 07)

#### Scenario: Crossing the wing
- **WHEN** the intended doors are open
- **THEN** a walker of radius 0.4 m can reach the board, both patients, transfer, office and bridge in sequence
- **AND** neither entering the airlock nor patching alone unlocks the bridge

### Requirement: One local transfer restores the bridge

After Elias, Okafor SHALL engage one transfer at the waiting room exit. It SHALL cut the lights and arm the bridge feed. Reaching the front office exit during the outage SHALL complete the transfer and unlock the bridge without a second switch, ammunition, kills or return trip. Progress on the control SHALL survive interruption within the attempt.

#### Scenario: Early or repeated use
- **WHEN** the player tries the transfer before the aftermath or repeats it after engagement
- **THEN** no extra outage, attack or checkpoint occurs and the current task remains intact

#### Scenario: Interrupted transfer
- **WHEN** the player releases the control part way through and resumes
- **THEN** the same attempt continues from the retained progress

#### Scenario: Crossing empty
- **WHEN** the player reaches the office exit during the outage with no ammunition and staff still standing
- **THEN** power returns once, the bridge opens and the route is safe for Mina to rejoin

### Requirement: The transfer blacks out the crossing

Engagement SHALL extinguish the wing lights without increasing the light count. During the protected flashlight failure and recovery Okafor SHALL be safe. Control SHALL return with the beam on and a readable route across the dark Exchange.

#### Scenario: Taking the first step
- **WHEN** the player engages the transfer in `signals_breakers`
- **THEN** the handle pulls down, the room goes dark and Okafor tries the switch audibly while looking slightly down
- **AND** his light flickers back onto the nearest unobstructed standing infected with a sting before control returns and Giles calls out the route to the skybridge door

#### Scenario: Dying in the dark
- **WHEN** the player dies before crossing
- **THEN** restart restores the lit pre-transfer state and fallen staff, ready to repeat the outage once

### Requirement: The switchboard and waiting room share a sightline
The Exchange SHALL separate the operator at the warm desk lamp from the cooler switchboard aisle. From the board the player SHALL see Mina behind glass beneath the holiday prints and Elias against the blinds. The desk lights, recorder meters,
inspection monitor, switchboard lamps and light through the blinds SHALL go dark in the transfer outage and return
with the wing's power, including on checkpoint restore.

#### Scenario: Looking back at the desk
- **WHEN** the player turns from the patch board toward the Exchange desk in the `signals` browser check
- **THEN** they can see the seated operator across the open aisle

#### Scenario: Finding the patient
- **WHEN** the `signals_patient` browser check starts
- **THEN** the player can approach both seats and reach the sign-in sheet without stepping through the furniture

#### Scenario: The transfer trips
- **WHEN** the surge ends and the player crosses the Exchange with the flashlight in `signals_breakers` (browser check)
- **THEN** the patch leads remain connected and the desk, meter and board lights are out

### Requirement: One objective leads through Signals
The wing SHALL present one required objective and marker at a time through the calls, knock, patient, stitching, friend, local transfer, dark crossing and restored power. Each objective SHALL identify the next action. Optional tasks SHALL never block progress. Out-of-order use SHALL neither skip a step nor make one impossible to finish.

#### Scenario: Wandering ahead
- **WHEN** the player walks to the waiting room door before the calls are patched
- **THEN** the door is shut, and patching the held calls is still the objective

#### Scenario: Only the transfer and crossing remain
- **WHEN** the transfer has engaged
- **THEN** only the crossing to the office exit remains required, without old breaker markers

#### Scenario: Elias on his feet
- **WHEN** the stitching ends and Elias is standing
- **THEN** a required objective names him

### Requirement: A ringing telephone draws something overhead

An orange service telephone at the entrance to Signals SHALL draw an unseen threat outside the hull. Its approach SHALL sound like scraping through the duct above the telephone. The approach SHALL be legible before the impact. The scare SHALL occur once on the way into Signals with free movement and view. It SHALL require no interaction, pose no danger and leave all seven board calls intact.

#### Scenario: Walking in with August
- **WHEN** Tomas approaches the Signals doorway from `skybridge_airlock` (browser check)
- **THEN** the phone is in view and rings first, August stops clear of the path, tension music rises and a heavy scrape travels toward the phone before the ceiling buckles above it
- **AND** the receiver drops, the ring cuts out, quiet returns and August follows again without a creature reveal

#### Scenario: Muted approach
- **WHEN** the player repeats `skybridge_airlock` with muted audio, captions and reduced effects (browser check)
- **THEN** the handset, indicator, August's gaze, travelling dust and bending panel communicate the same order without strobing or camera motion

#### Scenario: Passing quickly
- **WHEN** the player sprints through, doubles back or approaches the board before the cue ends
- **THEN** the encounter fires at most once, the board is immediately usable and the scare yields to playback without patching, skipping or masking a call

#### Scenario: The warning
- **WHEN** the player hears Hydroponics at the board from `signals` (browser check)
- **THEN** the caller's warning that it hears the phone remains audible and captioned

#### Scenario: Interrupting the ring
- **WHEN** the game pauses, reloads or disposes the scene during the approach
- **THEN** pause freezes progress and scene teardown cancels pending sound, movement and impact
- **AND** the airlock checkpoint arms one approach while Signals entry and later saves restore a damaged, silent phone without replay

### Requirement: Fallen staff fit the rooms
Fallen staff SHALL rest on the floor with distinct silhouettes clear of walls, furniture, door travel and one another. Pools SHALL meet the injuries or bodies they belong to. Every staff member who can rise SHALL have a matching appearance and a walkable start.

#### Scenario: First inspection
- **WHEN** the player follows the phone from `skybridge_airlock` and inspects the board aisle and office from `signals` in the browser
- **THEN** the hands, heads and boots read clearly from both directions and the guard, pistol, operator and glass remain easy to distinguish

#### Scenario: Retrying the transfer
- **WHEN** the player returns to the lit wing at `signals_breakers`
- **THEN** staff return to their original resting places with the same models and poses, ready to rise once

### Requirement: The office crossing waits for clearance
During the dark crossing, office staff SHALL only begin rising outside the view and at least three metres from the player, after control returns. The player SHALL be able to reach power without waiting for any rise.

#### Scenario: Entering while watching
- **WHEN** the player enters with everyone visible or too close
- **THEN** nobody in the office rises until eligible, even if the player backs through the doorway again
- **AND** each eligible person rises at most once per attempt

#### Scenario: Running straight through
- **WHEN** the player reaches the exit with staff still down
- **THEN** power returns once and cancels any pending rises, including on a later visit

### Requirement: One patch owns the response
The next accepted patch SHALL interrupt the previous response including Okafor's reply to 04. A cancelled response SHALL never advance the next recording or a restored session.

#### Scenario: Patching rapidly
- **WHEN** 04 is immediately followed by another available line
- **THEN** the response and caption for 04 stop, both patches count and the new recording plays alone

#### Scenario: Leaving during the last recording
- **WHEN** playback is abandoned on restore or disposal
- **THEN** no continuation or live knock leaks into the new session
