# Spec Delta

## ADDED Requirements

### Requirement: Occupied research frontage
The synthesis lab SHALL extend along two consecutive glazed bays of the arrival approach. Each pane SHALL remain a sealed physical barrier with sight through to a furnished room. The spine SHALL be a single 4 m column with lateral connections to freight and the lobby. The opposed vaults SHALL leave a reachable guard post on each side. Workstations SHALL face their seated users and perimeter benches SHALL meet their walls.

#### Scenario: Approaching the lab from decontamination
- **WHEN** Josh enters the spine looking towards the guards
- **THEN** both panes on his right look into one continuous laboratory, with the door beyond them, and he can walk past the windows to the office and the vaults

### Requirement: Episode art in the campaign
The playable episode SHALL use the rebuilt berth, decontamination, research workplaces, containment, freight, service, rail and arrival interiors with their distinct industrial forms and lighting. The occupied dock SHALL show the ivory PS-3 in its gantry. The opening and Security Room scenes SHALL use their corresponding sets.

#### Scenario: Playing the production episode
- **WHEN** the player selects Research Wing on New Game and completes both acts
- **THEN** the rebuilt environments are present through the train and Security Room, the title records completion and the route requires no developer relocation

### Requirement: Structural failure and continuity
The radio death SHALL cause a local slam, rumble and ceiling fall. The office attack SHALL include the stalker's shriek. The breach SHALL leave persistent damage instead of throwing carts. The three-worker door SHALL start its music when opened. The station and Car B SHALL share a visual identity across the first two episodes. The ending office SHALL use the overhauled security and transit designs of the first three episodes.

#### Scenario: Josh opens the concourse
- **WHEN** the Dispatch door opens
- **THEN** Josh can see a lit hall with casualties beyond the threshold and Jay later sees continuous wall finishes behind Josh

#### Scenario: Returning to the vaults
- **WHEN** a post-breach checkpoint loads
- **THEN** structural damage is visible without replaying the impact and the passage remains traversable

## MODIFIED Requirements

### Requirement: Wing rooms and their order
The wing SHALL have, in order from `R16c` southward: a decontamination room off `R16c`, a security lobby off it, a spine
hall 4 m wide and 36 m long running south with short westward connections at the lobby and freight, a vault observation room off the spine's north-east corner
opposite the lobby door, two specimen vaults facing each other across the spine near its north end, offices and a
synthesis lab off the spine's east side, the freight entry hall off its west side, and at its south end a second
decontamination room and, through it, the docking bay.

#### Scenario: Walking the spine from the lobby
- **WHEN** the player walks the spine from the lobby to the dock
- **THEN** they pass the observation room's door, the two vaults, then the offices and the freight entry hall, then the
  synthesis lab, and pass through the dock decontamination room into the docking bay

#### Scenario: Room sizes
- **WHEN** the wing's rooms are measured
- **THEN** each has the size the design's grid gives it, to the cell

### Requirement: The vault guard post
The spine SHALL have no guard desk. Two vault guards in Jay's body model SHALL stand guard, each with his back to the
clear wall beside his vault's door, facing into the spine: Dale Kerrigan, the senior officer, at the Specimen Vault's door, and
Theo Pruitt at the Stalker Vault's. Their subtitles SHALL name them "Kerrigan" and "Pruitt". While a guard stands at
his door, [E] on him ("Talk") SHALL have him look at Josh and turn him away in one of two voiced lines, alternating each
time; never once the breach has begun, and not while he is walking.

#### Scenario: Walking up the spine
- **WHEN** Josh walks north up the spine toward the vaults
- **THEN** he sees Kerrigan standing beside the Specimen Vault's door on the east side and Pruitt beside the
  Stalker Vault's on the west, and the spine clear between them

#### Scenario: Talking to a guard
- **WHEN** Josh presses [E] on Kerrigan twice
- **THEN** Kerrigan looks at him and says one turn-away line, then the other

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream by a heavy thump from the juggernaut at the exact moment his voice stops. Josh is not on
that channel: Pruitt's lines SHALL come out of the radio on Kerrigan's chest, with a growl and the thump through it. The
growl and the thump SHALL also sound from the Specimen Vault, and the thump SHALL shake the view of a Josh near it.
Fragments SHALL fall from the overhead services around the vault and Kerrigan SHALL speak with his arms free of the folded stance.
Over the handheld, voice, growl and thump SHALL be clearly a radio and quiet beside Kerrigan's own voice. Kerrigan SHALL shout
for him. No body SHALL be shown in Josh's act.

#### Scenario: On air
- **WHEN** Pruitt has gone east to the keeper's hatch
- **THEN** his voice comes from Kerrigan's radio, fading with Josh's distance from Kerrigan, ends in a scream, a heavy thump cuts the scream off at
  the moment the voice stops, and Kerrigan shouts his name

### Requirement: Josh hides in the synthesis lab
At the alarm Neil SHALL leave the synthesis lab unseen, and the analysts' talk can no longer start. Kerrigan SHALL order
Josh back to the synthesis lab and jog east after Pruitt the same way Pruitt went. He SHALL be taken off stage only
once Josh cannot see him. Josh's movement SHALL NOT be locked at any point of the alarm; the keeper door's wall keeps
him from following the guards.
The objective SHALL point to the lab and a checkpoint SHALL be taken. Josh SHALL walk there under his own control. When
he enters the lab its door SHALL lock behind him, the offices' door SHALL lock too, and neither SHALL offer the player
any way to unlock it until the scene unlocks the lab. While he stays there he SHALL hear:

1. The Stalker Vault's door forced and a snarl outside the lab door.
2. Something crawling through the duct over the lab and into the offices next door.
3. Petrakis whispering that something is in the vent, then the vent bursting, the office torn apart, both analysts
   screaming at the end, Petrakis cut off mid-word and the Episode 03 stalker shriek heard through the wall.
4. The thing going back up the duct.
5. Neil on the radio saying something caught him in the corridor and took his leg, Josh answering from the lab in his
   own clear voice (he is the player, so only Neil is heard through the radio), and
   Neil saying he is going to hide in freight storage.
6. Kerrigan on the radio saying Pruitt is gone, telling him to keep quiet, and being cut off mid-line.
7. The Specimen Vault's door forced, the juggernaut's roar, and something dragged north up the spine and out through
   the lobby door, where the security desk is smashed with an electrical crack.

Through the lab's glass door he SHALL also see and hear the breach without ever seeing a creature's body or shadow:

- Before the duct, the lab's glass door SHALL rattle in its frame and a low snuffle SHALL be heard through it.
- While the juggernaut goes north, its roar (the louder second roar of Episode 1's ending) SHALL be heard loud and
  clear in the lab, at the same level wherever Josh stands, with a small shake of the view. A heavy collapse SHALL travel up the passage with falling fragments,
  sparks and torn overhead services.

The spine's lights SHALL fail to a flicker meanwhile. Then, after a quiet spell, the lab door SHALL unlock, the objective
SHALL point north along the blood, and a checkpoint SHALL be taken. Both vaults SHALL be empty from then on, and Neil
gone from the lab.

#### Scenario: Into the lab
- **WHEN** Josh walks into the synthesis lab after Kerrigan has gone
- **THEN** the door locks behind him, Neil is not there, and the sounds of the breach and the radio calls play in order

#### Scenario: Trying the door
- **WHEN** Josh looks at the lab door or the offices' door and presses the interact key while the breach plays
- **THEN** neither offers to unlock, neither opens, and he stays in the lab

#### Scenario: Something at the door
- **WHEN** Josh watches the lab's glass door from inside as the Stalker goes by
- **THEN** the glass rattles and he hears it snuffle at the door, and neither its body nor its shadow is seen

#### Scenario: Josh is never held still at the alarm
- **WHEN** Pruitt screams on his radio and Kerrigan orders Josh to the lab
- **THEN** Josh can move the whole time, and if he follows Kerrigan he is stopped at the keeper door

#### Scenario: Josh answers Neil in his own voice
- **WHEN** Josh answers Neil's radio call from the lab
- **THEN** Neil's lines sound through a radio and Josh's line is heard clearly, unfiltered

#### Scenario: Carts in the spine
- **WHEN** the juggernaut goes north up the spine while Josh watches through the lab door
- **THEN** he hears its roar loud and clear, the view shakes a little with it, and he sees debris fall outside the lab
- **AND** the walking lane stays free of carts through the breach and on reload

#### Scenario: Kerrigan is cut off
- **WHEN** Kerrigan's last radio call plays
- **THEN** it breaks off mid-sentence with a roar and static, and he is not heard again

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the lab door unlocks, the objective points north and a checkpoint is taken

### Requirement: The Track Maintenance workers are revealed with a hit and give chase
The first time `D_tunnel_maint` starts opening on the active workers, the `labB` score SHALL play its ambush cue with a stab stinger and the workers SHALL turn on Jay at once. While they are active, `D_keeper_tunnel` SHALL be held open so they can follow Jay through `W12` into the Keeper's Service Hall (`W10`).

#### Scenario: The door opens on them
- **WHEN** `D_tunnel_maint` opens for the first time with the workers active, whether Jay or a worker opens it
- **THEN** a stinger hits as the door opens, the ambush cue rises, and the workers turn and come for Jay
- **AND** restoring an active fight after the reveal resumes the ambush cue without the stinger

#### Scenario: Loading at the switchboard
- **WHEN** Jay restores a checkpoint before the workers are revealed
- **THEN** the music waits for the first opening movement and the stinger plays once

#### Scenario: Backing off into the hall
- **WHEN** Jay retreats from `W13` through `W12` into `W10` with workers still active
- **THEN** the workers follow him down and up the tunnel stairs and through the held-open `D_keeper_tunnel`, and none is removed as unreachable

## REMOVED Requirements

### Requirement: Hallway equipment is overturned during the breach
**Reason**: The revised corridor must stay clear for both playable routes.
**Migration**: Use the ceiling collapse and persistent torn services described in the lab sequence.

### Requirement: The juggernaut roars over the cart throw
**Reason**: The roar now accompanies a structural collapse.
**Migration**: Retain the ending roar from Episode 01 and move the travelling impacts overhead.

### Requirement: Carts parked in the spine
**Reason**: The approved scale and occupied frontage require one grid column.
**Migration**: Replace cart states with damaged services and keep earlier checkpoints readable.
