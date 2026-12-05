# Spec Delta

## MODIFIED Requirements

### Requirement: The dock decontamination room cycles
Every time the player steps into the middle of the dock decontamination room having come from the docking bay, the
room SHALL cycle: both its doors SHALL lock (two bolts and a buzz, the light pulsing amber), then its two overhead spray
bars SHALL blast a loud disinfectant mist down over the whole room for about 5 s under violet light, the mist hanging a
few seconds after; then the station PA SHALL announce from the room's own speaker that decontamination is complete, and
only then SHALL the spine door open and the dock door unlock. Neither door SHALL open to the player while it cycles.
Coming in from the spine SHALL NOT cycle it. Hale's walk through it in the arrival cycles it the same way. The first
cycle SHALL also set the objective to the synthesis lab and take a checkpoint; later ones SHALL NOT. From the breach on
(Josh's act after the alarm, and all of Jay's act) the room SHALL NOT cycle at all.

#### Scenario: Walking through decontamination
- **WHEN** Josh walks from the dock into the decontamination room after Hale has left
- **THEN** the doors shut behind and ahead of him, the bars spray him in mist, the PA says "Decontamination complete",
  and the spine door opens after, with the objective "find the synthesis lab" set

#### Scenario: Every time from the dock
- **WHEN** the player walks back out onto the dock and into the decontamination room again
- **THEN** it locks, sprays and announces again before the spine door opens, with no new checkpoint

#### Scenario: From the spine
- **WHEN** the player walks into the decontamination room from the spine
- **THEN** nothing cycles and the dock door opens to them

#### Scenario: Jay walks through from the dock
- **WHEN** Jay walks from the docking bay into the dock decontamination room and on into the spine
- **THEN** no door locks, nothing sprays, no PA plays, and both doors stay open

## ADDED Requirements

### Requirement: Decontamination stands open during the emergency
From the breach on, in Josh's act and in Jay's, both decontamination rooms (`W0` and `W9`) SHALL be plain open
passages. No cycle, spray, bolt or decontamination PA SHALL run in them, and their doors SHALL stand open. The only
exceptions are the doors the story itself shuts: `W0`'s fire door into the burning lobby in Josh's act, and `D_W0_W6`
until the `W7` call has played.

#### Scenario: Josh after the breach
- **WHEN** Josh reaches either decontamination room after the alarm
- **THEN** its doors stand open apart from the sealed lobby door and, before the `W7` call, `D_W0_W6`, and nothing cycles

#### Scenario: Jay's act
- **WHEN** Jay walks through `W0` or `W9` in any direction
- **THEN** every door of the room stands open and nothing cycles

#### Scenario: After a load
- **WHEN** a checkpoint after the breach is loaded and the player walks into either decontamination room
- **THEN** the doors stand open as they did before the load

### Requirement: The Sector Comms Post is lit until the call cuts
When Josh walks into `W7` in his act, its main lights SHALL be on at full, white power, and its red emergency light
SHALL be off, however he got there: through freight storage (whose power-down left the rest of the station on backup)
or by a jump or load. Only the cut-off of Heins's call SHALL drop the main lights out and light the emergency light.
After the cut, the room SHALL stay on emergency backup for the rest of Josh's act and in Jay's.

#### Scenario: Played through from freight
- **WHEN** Josh comes out of freight storage after its power-down and walks into `W7`
- **THEN** the room is lit white with no red light, and at the "and—" of Heins's fourth line it goes dark apart from the
  red emergency light

#### Scenario: Reloading after the call
- **WHEN** `cp_wing_comms` is loaded
- **THEN** `W7` is on its red emergency light with its main lights out

### Requirement: Josh's body rests on the floor
Josh's body in `R16c` SHALL lie in the same slumped corpse pose as Priya's body in Episode 1's medbay: seated on the
floor against the wall, with the head dropped and the arms hanging loose. No part of it SHALL pass through the floor or
the wall.

#### Scenario: Jay fades in on the body
- **WHEN** the view fades in on Josh's body as Jay
- **THEN** he sits slumped against the wall with his arms limp at his sides, his legs resting on the floor and not
  through it

#### Scenario: Walking around the body
- **WHEN** Jay walks around Josh's body and looks at it from the side
- **THEN** no limb is buried in the floor or raised stiffly into the air

### Requirement: Heins greets Jay as he arrives on the platform
When Jay steps onto the `R16a` platform after the switchboard, Heins SHALL appear at the top of the platform's west
steps, turn to face him, and start her first line within about a second of his arrival. She SHALL then run down the
steps to Train Car B at a jog (about 3 m/s), not a walk, and the rest of the reunion SHALL play once she is there.

#### Scenario: Stepping onto the platform
- **WHEN** Jay opens `D_maint_R16a` and walks onto the `R16a` platform
- **THEN** Heins faces him and says "Jay! You made it off the car..." right away, and runs down to the train while
  she speaks or straight after

### Requirement: Wing dressing clears the walls behind it
The research wing's wall dressing SHALL sit clear of the wall it hangs on. The research offices' (`W4`) blood on the
north and south walls SHALL stay visible up close. The South Track Tunnel's (`W12`) "TRACK MAINTENANCE →" sign SHALL
hang clear of the wall's trim rail. The Port Transfer Vestibule's status console SHALL stand clear of the wall pilasters
behind it, with nothing running through its monitor.

#### Scenario: The offices' blood up close
- **WHEN** Jay walks up to the blood on `W4`'s south wall by Hartley's body, or the north wall behind Petrakis's
- **THEN** the blood stays on the wall the whole way and does not vanish into the panels

#### Scenario: The track sign
- **WHEN** Jay looks at the "TRACK MAINTENANCE →" sign in the South Track Tunnel
- **THEN** no bar or rail crosses its face

#### Scenario: The vestibule console
- **WHEN** Josh walks past the console in the Port Transfer Vestibule
- **THEN** no pole or pilaster passes through it
