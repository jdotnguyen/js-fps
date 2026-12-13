# Spec Delta

## Purpose

Defines Episode 3's Signals wing on Deck 9, off the Skybridge airlock: the held distress calls, the dead operator, Hale's
assistant and her friend, and the breakers that bring back the bridge's power.

## MODIFIED Requirements

### Requirement: The wing stands off the airlock
The wing SHALL hold a hall, the Signals Exchange, Hale's front office and a waiting room on Deck 9, entered from the
airlock. No room built before it SHALL move. Every task in it SHALL be reachable on foot, and the bridge's glass SHALL
still look onto open water.

#### Scenario: Every task can be reached
- **WHEN** the level is built
- **THEN** a 0.4 m wide walker can get from the airlock to the board, the waiting room and all three breakers, and back

#### Scenario: The view from the bridge
- **WHEN** the player looks west from the middle of the bridge
- **THEN** open water is seen beside the bridge (browser check: `?jump=skybridge`)

### Requirement: Room lighting identifies the people and equipment
The Exchange SHALL separate the operator at the warm desk lamp from the cooler switchboard aisle. The waiting room
SHALL frame Mina below the surface holiday prints and Elias against the lit blinds. The desk lights, recorder meters,
inspection monitor, switchboard lamps and light through the blinds SHALL go dark in the hall breaker surge and return
with the wing's power, including on checkpoint restore.

#### Scenario: Looking back at the desk
- **WHEN** the player turns from the patch board toward the Exchange desk
- **THEN** they can see the seated operator across the open aisle

#### Scenario: Finding the patient
- **WHEN** the patient checkpoint loads
- **THEN** the player can approach both seats and reach the sign-in sheet without stepping through the furniture

#### Scenario: The hall breaker trips
- **WHEN** the surge ends and the player returns to the Exchange with the flashlight
- **THEN** the patch leads remain connected and the desk, meter and board lights are out

### Requirement: One task at a time
The wing SHALL run as steps in order: the calls, the knocking, the patient, the stitching, the friend, the breakers, power
restored. Each task SHALL have its own objective and marker. A task the story needs SHALL be a required objective, and only
a task the player may leave undone SHALL be optional. Each objective's words SHALL say what the player does there. Doing
things out of order SHALL NOT skip a step or leave one that cannot be finished.

#### Scenario: Wandering ahead
- **WHEN** the player walks to the waiting room door before the calls are patched
- **THEN** the door is shut, and patching the held calls is still the objective

#### Scenario: The breakers are all required
- **WHEN** the hall breaker has been thrown
- **THEN** the breakers in the Exchange and in Hale's front office are each listed as required objectives with a marker

#### Scenario: Elias on his feet
- **WHEN** the stitching ends and Elias is standing
- **THEN** a required objective names him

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
Line 07 SHALL be Mina asking Hale to open the door. When it ends, knocking SHALL be heard from the waiting room, the next
objective SHALL point there, and the dead guard's pistol SHALL become available.

#### Scenario: After line 07
- **WHEN** line 07 finishes or is cut off
- **THEN** knocking comes from the waiting room and its door can be opened (browser check: `?jump=signals`)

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

#### Scenario: The picture comes back
- **WHEN** the last stitch is tied
- **THEN** Elias's chair is empty, he stands at least 3 m away, and the player can fire (browser check: `?jump=signals_patient`)

### Requirement: The player kills Elias
The player SHALL have the pistol for this fight. If it is empty, the player is badly hurt, or the fight has gone on for
20 s, Giles SHALL come in and finish it. Mina SHALL NOT be a target and SHALL NOT be hurt by the player's shots.

#### Scenario: Out of bullets
- **WHEN** the player misses with the whole magazine
- **THEN** Giles comes in and kills Elias, and the story goes on

#### Scenario: A player who left the pistol
- **WHEN** the player goes to the waiting room without having picked up the pistol
- **THEN** Okafor has it in hand when the stitching ends

### Requirement: Three breakers restore the power
The hall breaker SHALL be thrown first; the breakers in the Exchange and Hale's front office SHALL follow in either order.
Throwing all three SHALL restore the power and unlock the bridge. Progress on a breaker SHALL be kept when interrupted.
Finishing SHALL NOT need a kill or a bullet.

#### Scenario: The Exchange breaker first
- **WHEN** the player tries the Exchange breaker before the hall breaker
- **THEN** nothing is thrown, and the hall breaker is still the objective

#### Scenario: No bullets left
- **WHEN** the player reaches this step with an empty pistol and throws the three breakers
- **THEN** the power comes back and the bridge unlocks, whoever is still standing

#### Scenario: Hit while throwing
- **WHEN** the player is hit with a breaker half thrown and comes back to it
- **THEN** it continues from where it was

### Requirement: The first breaker puts the lights out
Throwing the hall breaker SHALL turn off every lamp in the wing until the power is restored, without changing the count of
lights. A scene SHALL then lock the player's controls while the flashlight fails, is struck and shaken, flickers on aimed
at the floor, and comes up along the empty hall after Okafor says "There it is." Control SHALL return with the flashlight
on. Nothing SHALL attack the player during the scene.

#### Scenario: Throwing the hall breaker
- **WHEN** the hall breaker is thrown
- **THEN** the wing goes dark, the flashlight scene plays, and the player is given control in the hall with the light on (browser check: `?jump=signals_breakers`)

#### Scenario: Dying in the dark
- **WHEN** the player dies in the dark Exchange and restarts
- **THEN** the wing is lit, the dead lie where they were, the hall breaker is to throw again, and the scene plays again

### Requirement: The risen move when a light finds them
After the lights go out, the risen standing in the Exchange SHALL stay still until the player's flashlight or Giles's
weapon light falls on them, the player comes within about 3 m, or a few seconds pass after the player enters. Each SHALL
then come at the player with a shriek or a growl. Some of the dead SHALL stay down and rise behind the player at the later
breakers.

#### Scenario: Lighting one
- **WHEN** the player's light falls on one of the standing risen
- **THEN** that one shrieks and comes at the player, and the others in the dark have not moved

#### Scenario: Never lighting them
- **WHEN** the player enters the dark Exchange and keeps the light on the floor
- **THEN** they still come within a few seconds, and the breakers can still be finished

### Requirement: Giles stays with Okafor
During the breakers Giles SHALL go with the player to the hall breaker and stay near him in the dark, with his weapon light
on. Mina SHALL be behind the shut waiting room door and SHALL NOT be a target.

#### Scenario: Throwing the hall breaker
- **WHEN** the player throws the hall breaker
- **THEN** Giles is in the hall beside him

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
no power, before and after the breakers.

#### Scenario: Trying the lift with the power back
- **WHEN** the player uses the lift door after the three breakers
- **THEN** it says it has no power and stays shut

### Requirement: The wing is saved and put back exactly
The wing SHALL save a checkpoint on entry, before the stitching, after it, after Elias's death and when the power returns.
Each, and its debug jump, SHALL put back the lines, the operator, Mina, Elias, the staff, the doors, the breakers and the
pistol's rounds as they were. No checkpoint in the wing or after it SHALL bring the Conservatory's Stalker back.

#### Scenario: Dying to Elias
- **WHEN** the player dies in the fight with Elias and restarts
- **THEN** the stitching is done, Elias is on his feet, and the pistol has the rounds it had

#### Scenario: Dying at the breakers
- **WHEN** the player dies with two breakers thrown
- **THEN** the restart has all three to throw, the staff lying where they were, and Elias dead

#### Scenario: The bridge crossing is finished inside the relay
- **WHEN** the player loads the gallery or post-flood checkpoint
- **THEN** the bridge crossing objective is complete and the restore does not replay the gallery entry trigger
- **AND** the objective remains active when loading outside Hale's door before entering

#### Scenario: The dome stays cleared
- **WHEN** any checkpoint of the wing is loaded
- **THEN** the Conservatory is in its cleared state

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
