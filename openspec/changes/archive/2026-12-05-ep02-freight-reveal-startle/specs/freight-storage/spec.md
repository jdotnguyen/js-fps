# Spec Delta

## MODIFIED Requirements

### Requirement: Mezzanine power restore brings back essential power only and opens Lane 3 via the hoist

The Mezzanine Control Cabin SHALL carry no interior room light fixture, relying on its glowing control consoles, and its west catwalk SHALL be unrailed. Operating `01 RESTORE POWER / PARK HOIST` SHALL restore only essential power, with no Station PA announcement: three spotlights along the outer edge of the catwalk angled diagonally down into the hall flicker on and steady while the overhead fan, fan light and the rest of the hall's mains lights stay off, and the hoist lifts the Lane 3 container clear of the center aisle. The noise SHALL draw a roar from the dark. Operating `02 RELEASE GRILLE` afterwards SHALL open the exit, turn its lamp green, wake the live Stalker and save checkpoint `cp_freight_open`.

#### Scenario: Restore power and release the grille from the mezzanine
- **WHEN** Josh uses Restore Power / Park Hoist on the Mezzanine
- **THEN** no Station PA announcement plays
- **AND** the three catwalk-edge spotlights flicker on and steady facing diagonally down into the hall, while the overhead fan, fan light and every other mains light stay off
- **AND** two uplights on the catwalk deck outside the window, facing the ceiling and tilted slightly toward the glass, light the Stalker from below without lighting the cabin, and Josh's flashlight goes out when the reveal begins and stays unusable until it ends
- **AND** a creature's roar answers the breaker noise from somewhere in the dark
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** trying Release Grille before restoring/parking stays locked with interlock feedback
- **AND** activating Release Grille opens the exit, turns its lamp green, wakes the live Stalker, and saves the checkpoint

#### Scenario: The hall stays dark for the hunt
- **WHEN** the grille is open and the live Stalker hunts
- **THEN** the hall is lit only by the diagonal catwalk-edge spotlights, the backup lights and Josh's flashlight

### Requirement: Cutscene 2 shows the blind Stalker at the cabin glass

After `01 RESTORE POWER / PARK HOIST`, the cabin's window shutters SHALL roll up on the Stalker standing on the unrailed catwalk outside the glass, about a metre from Josh, looking straight at him without seeing him, its head never passing through the shutters or the glass. Josh SHALL startle when the shutters are fully up. It SHALL leave for the sound of the hoist, jumping cleanly off the open catwalk edge without rail clipping. Nobody dies in this scene, and Josh can look round but not move for about six seconds.

#### Scenario: The shutters roll up on it
- **WHEN** Josh operates Restore Power / Park Hoist in the cabin
- **THEN** a breaker clunk is followed by a distant roar, then the catwalk-edge spotlights flicker on
- **AND** the shutters roll up from the bottom, showing its claws, then its chest, then its face, and a single hit plays as the face clears
- **AND** it stands on the catwalk at the glass for about three seconds, still, breathing, head tilting and sniffing, facing Josh, without touching the glass, with only its breath and purr to be heard

#### Scenario: Josh jumps when the shutters are up
- **WHEN** the shutters finish rolling up on the Stalker
- **THEN** Josh's view jolts back as he jumps, and his aim is where it was once the jolt settles
- **AND** he says a short, stifled startled line in his own voice, under his breath, finished before the hoist motor starts
- **AND** the Stalker does not react to it
- **AND** with reduced motion on, the jolt is smaller and the line plays the same

#### Scenario: It goes for the hoist
- **WHEN** the stare ends
- **THEN** the hoist interlock clears and the hoist motor starts across the hall, its head snaps toward the sound, and it jumps cleanly off the unrailed catwalk edge onto the hall floor out of sight
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** Josh can move again, and within about half a second he whispers "...It didn't see me.", then, straight after it, tells himself the next step is the second console to release the grille
- **AND** no Station PA line plays between his freedom and those lines

#### Scenario: Restored after the reveal
- **WHEN** a checkpoint from after Cutscene 2 is restored
- **THEN** the scene does not replay, the shutters are up, and neither the startle nor his lines play again
