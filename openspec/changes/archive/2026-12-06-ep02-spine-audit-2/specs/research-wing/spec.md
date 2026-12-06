## MODIFIED Requirements

### Requirement: Industrial research-wing finishes
The wing SHALL use the docking bay's `dock` palette with panelled slate walls, dark steel ceilings and doors, brushed
trim, painted concrete and pools of warm and cool light. The specimen vaults SHALL use the `vault` palette with smooth
slate walls and no grime. The spine SHALL be lit as brightly as the synthesis lab, with a ceiling light for every
two of its cells, every one of its lights warm white, and a hanging lamp in front of each vault door lighting the guard
posted there. Dressing SHALL keep the walking routes between doors clear.

#### Scenario: From the security lobby to freight
- **WHEN** the player visits the security lobby, service corridor or either freight connector under normal lighting
- **THEN** the slate panels, steel trim and painted concrete match the research spine, and the doors and route are clear
- **AND** the security lobby (`W1`) has a security console and waiting bench, and the service corridor (`W6`) has an
  overhead cable tray and wayfinding signs

#### Scenario: Entering the dock
- **WHEN** the player walks from the dock decontamination room into the docking bay
- **THEN** the bay reads as a working dock, with a 4.5 m ceiling, racks, consoles and a gantry spanning the moon pool
- **AND** the ceiling lights and a rack lamp throw shadows of the gantry, the rail and the racks

#### Scenario: Walking from the dock up the spine
- **WHEN** the player walks from the dock decontamination room into the spine
- **THEN** the spine is an industrial corridor like the docking bay, its painted concrete floor and panelled walls lit
  as brightly as the synthesis lab seen through its window, by warm ceiling lights that throw shadows, with no cool or
  blue-white light among them

#### Scenario: The guards under their lamps
- **WHEN** Josh walks up the spine toward the vault doors before the breach
- **THEN** a lamp hangs in front of each vault door and Kerrigan and Pruitt each stand in its warm pool, clearly lit

#### Scenario: Looking into the Specimen Vault
- **WHEN** the player looks through the observation room's glass into the Specimen Vault
- **THEN** the vault beyond is pitch black but for one dim warm lamp hanging over the juggernaut, which sits still and
  is barely made out: the top of its head and its shoulders, the rest of it lost in the dark

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream by a heavy thump from the juggernaut, heard loud over the radio at the
exact moment his voice stops. Kerrigan SHALL shout
for him. No body SHALL be shown in Josh's act.

#### Scenario: On air
- **WHEN** Pruitt has gone east to the keeper's hatch
- **THEN** his voice comes over the radio wherever Josh stands, ends in a scream, a heavy thump cuts the scream off at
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
   screaming at the end, and Petrakis cut off mid-word.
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
  clear in the lab, at the same level wherever Josh stands, with a small shake of the view, and carts in the spine
  SHALL be thrown, tip over and roll.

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
- **THEN** he hears its roar loud and clear, the view shakes a little with it, and he sees carts thrown, tipping and
  rolling in the spine

#### Scenario: Kerrigan is cut off
- **WHEN** Kerrigan's last radio call plays
- **THEN** it breaks off mid-sentence with a roar and static, and he is not heard again

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the lab door unlocks, the objective points north and a checkpoint is taken

