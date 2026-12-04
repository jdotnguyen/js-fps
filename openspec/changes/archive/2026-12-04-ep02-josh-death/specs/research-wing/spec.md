# Spec Delta

## ADDED Requirements

### Requirement: Out of freight into the service corridor
After the lobby fire, when Josh walks out of freight storage into the service corridor, the freight door SHALL lock
behind him, the service corridor and the decontamination room SHALL pulse red with sirens turning, the decontamination
room's door into the lobby SHALL be sealed, and its door into `R16c` SHALL stand forced open wide enough to walk
through. The decontamination room SHALL NOT cycle. Josh SHALL say Batch 47 survived and that he is making for the
trains, the objective SHALL point to `R16c`'s concourse door, and checkpoint `cp_wing_service` SHALL be taken. Freight
jumps, which play freight without the breach, SHALL end at the vestibule as before.

#### Scenario: Out through the grille
- **WHEN** Josh walks from the freight exit vestibule into the service corridor after the fire
- **THEN** the door behind him locks, the corridor is red, the objective reads "Arrival Dispatch: get to the train
  concourse", and a checkpoint is taken

#### Scenario: The lobby door
- **WHEN** Josh tries the decontamination room's door into the lobby
- **THEN** it stays sealed

### Requirement: The trail leads into a dark R16c
The juggernaut's wide drag trail SHALL go on from the lobby through the decontamination room and into `R16c`, ending in
`R16c`'s dark west end. In Josh's act after the fire, `R16c`'s west light SHALL be out and its east light dying.

#### Scenario: Through the forced door
- **WHEN** Josh looks into `R16c` from the decontamination room
- **THEN** the drag trail runs through the forced door into the room and fades into the dark beyond the dying light

### Requirement: The concourse door stays shut to Josh
`D_R16b_R16c` SHALL stay locked in Josh's act. Using it SHALL give the locked door's buzzer and a short, desperate line
from Josh, and SHALL start the end. Walking into `R16c`'s dark west end, or staying in `R16c` about 20 s, SHALL also
start it.

#### Scenario: Trying the door
- **WHEN** Josh uses the concourse door
- **THEN** it buzzes and stays shut, he whispers for it to open, and the light dies

#### Scenario: Waiting
- **WHEN** Josh stands in `R16c` without trying the door
- **THEN** about 20 s later the light dies anyway

### Requirement: The juggernaut kills Josh unseen
The end SHALL be heard and felt, never seen: the last light SHALL go out; heavy steps and a knuckle drag SHALL come
out of the dark; Josh's frightened breathing; Josh SHALL be walked back towards the corner with his view held on the
dark; the light SHALL return as a strobe, blotted out once as something passes it; a roar SHALL come close with the
camera shaking; Josh's cry SHALL be cut off by a hard cut to black and silence. No creature SHALL be drawn. Player
control SHALL be taken for these seconds. The player SHALL take no damage: no death screen, no reload. Flag
`wing_josh_dead` SHALL be set.

#### Scenario: The end
- **WHEN** the end starts
- **THEN** within about ten seconds the screen cuts to black on Josh's cry, with nothing of the creature seen

#### Scenario: Not a game over
- **WHEN** the screen cuts to black
- **THEN** no death screen or reload prompt appears

### Requirement: The cut to Jay
On the black, the level SHALL switch to Jay's act (`act_jay`): Jay's body and pistol. Jay SHALL stand inside `R16c`
facing into it with `D_R16b_R16c` shut behind him. A black card SHALL read "ARRIVAL DISPATCH" with "LATER" beneath,
then the view SHALL fade in on Josh's body slumped against the wall, bloodied, where the cut left him: one anchor for the
cut and the body, in Jay's view from his start and on neither door's threshold. Jay SHALL say one short line, and
checkpoint `cp_wing_jay` SHALL be taken.

#### Scenario: Fading in as Jay
- **WHEN** the card fades
- **THEN** the player is Jay with his pistol, the concourse door behind him, Josh's body slumped against the wall in
  front of him, and Jay says "Ah, hell... Poor bastard."

### Requirement: The death survives a load
Loading the save taken in the service corridor SHALL put the way out back as it was (the freight door locked, the
corridor red, the lobby door sealed, `R16c` dark and its door forced), and walking into `R16c` SHALL play the end again.
Loading a save taken in Jay's act SHALL restore Jay's act with Josh's body where it lay.

#### Scenario: Reloading in the corridor
- **WHEN** `cp_wing_service` is loaded from the title
- **THEN** Josh stands in the red corridor, and walking into `R16c` plays the end again

#### Scenario: Reloading as Jay
- **WHEN** `cp_wing_jay` is loaded from the title
- **THEN** the player is Jay in `R16c` with Josh's body against the wall

### Requirement: A scene can lay down a body
The `spawn` step SHALL accept a pose, and whether the body is dead and bloodied, so a scene can leave a corpse that its
state scene puts back after a load.

#### Scenario: Josh's body after a load
- **WHEN** a save in Jay's act is loaded
- **THEN** Josh's body lies in its slumped pose, bloodied, with no idle motion

### Requirement: Story jumps out of freight
With `?debug`, `research_wing` SHALL offer `josh_service` (the service corridor just out of freight, everything before
it done, Batch 47 and the radio held: the corridor's beat plays as he lands) and `josh_r16c` (just inside `R16c` from
the decontamination room, the objective set: the end plays as in Josh's act). Both SHALL put the wing in the state a
load would.

#### Scenario: Jumping into R16c
- **WHEN** the level is opened with `jump=josh_r16c`
- **THEN** Josh stands inside the forced door facing the dark room, the trail at his feet, and trying the concourse door
  starts the end

## MODIFIED Requirements

### Requirement: Two blood trails in the spine
Once the breach has passed the offices, the spine SHALL show two fresh blood trails, appearing only where Josh is not
looking: Neil's, narrow, from the lab door across the spine through the freight door and the freight entry hall to the
door into freight storage; and a wide drag trail from the Specimen Vault's forced door north to the lobby door, which
SHALL stand open, and on through the lobby, the decontamination room and the forced door into `R16c`, where it ends in
the dark west end. The Stalker Vault's and the Specimen Vault's doors SHALL stand forced partly open. No body SHALL be
shown in Josh's act.

#### Scenario: Out of the offices
- **WHEN** Josh walks out of the offices
- **THEN** he sees Neil's trail leading to the freight door and the wide trail leading north to the open lobby door

### Requirement: Jay's act shows the breach's aftermath
In Jay's act the wing SHALL show the breach's aftermath: the sirens turning, both blood trails, both vault doors forced,
no guards and no Neil, the lobby burnt out (scorched, its fire out, its light failing), `R16c`'s door into the
decontamination room forced, and Josh's body against `R16c`'s wall. The `jay_r16c` jump SHALL land in the same state as
the cut to Jay.

#### Scenario: Jay in the lobby
- **WHEN** Jay's act starts and he walks into the security lobby
- **THEN** its floor is scorched, nothing burns, its light flickers low, and the wide trail leads into the spine

#### Scenario: The jump and the cut agree
- **WHEN** the level is opened with `jump=jay_r16c`
- **THEN** Jay stands where the cut puts him, Josh's body where the cut leaves it, and the same doors open
