# Spec Delta

## MODIFIED Requirements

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
- While the juggernaut goes north, its roar SHALL come from up the spine, and carts in the spine SHALL be thrown, tip
  over and roll.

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
- **THEN** he hears its roar up the spine and sees carts thrown, tipping and rolling in the spine

#### Scenario: Kerrigan is cut off
- **WHEN** Kerrigan's last radio call plays
- **THEN** it breaks off mid-sentence with a roar and static, and he is not heard again

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the lab door unlocks, the objective points north and a checkpoint is taken

### Requirement: Hallway equipment is overturned during the breach
The Research Spine SHALL have a PPE stand opposite the offices, a steel transfer cart beside Freight and commercial carts along its walls. While Josh is locked in Synthesis, he SHALL hear the stand topple, and see and hear carts thrown, tipped and rolled in the spine. Afterward the stand and the thrown carts SHALL lie where they came to rest, tipped, with a localized spill. The aftermath SHALL leave the doors, main aisle and blood trails clear and persist into Jay's act and across loads.

#### Scenario: Walking the spine before the alarm
- **WHEN** Josh passes the offices and the Freight door before the breach
- **THEN** the PPE stand and the carts are upright against the walls.

#### Scenario: Hiding in Synthesis
- **WHEN** the breach plays with Josh inside the locked lab
- **THEN** the impacts sound from different locations at different moments before the lab unlocks, and the thrown carts
  can be seen moving through the lab's glass door

#### Scenario: Physics off
- **WHEN** the breach plays with every physics feature switched off
- **THEN** the carts still tip and roll in a scripted tumble and come to rest at the same places

#### Scenario: Returning to the spine
- **WHEN** Josh leaves the lab after the breach, Jay later traverses the spine, or an aftermath save is loaded
- **THEN** the tipped stand, carts and spilled gear are in place with clear routes, and loading the aftermath makes no crash replay.

### Requirement: The analysts' deaths are heard clearly through the wall
While Josh hides in the synthesis lab, the analysts' last lines, their screams and the kill's sounds SHALL be heard as
one scene through the wall: muffled alike, loud enough that every line and the destruction are clearly heard, and no
kill sound unmuffled. After the vent bursts and the creature roars, the office SHALL be torn apart for 6–8 s, louder as
it goes: several overlapping destruction sounds from different places in the offices (furniture smashed and flipped,
monitors bursting, metal racks and shelves falling, glass breaking). Both analysts' screams SHALL come at the end of it,
followed by the kill and then silence.

#### Scenario: Hiding in the lab
- **WHEN** the stalker drops into the offices while Josh is in the lab
- **THEN** Petrakis's "Get back!", the room being torn apart from several places at once, both analysts' screams at the
  end and Petrakis's last words are all clearly heard, all of them muffled as if through the wall

#### Scenario: The order of the kill
- **WHEN** the office kill plays
- **THEN** the destruction starts before either scream and grows louder, and the screams are the last voices heard
  before the silence

## ADDED Requirements

### Requirement: The keeper door is blocked to Josh while it stands open
In Josh's act, whenever `D_W5c_keeper` stands open, including while a guard jogs through it, an invisible wall that
stops only the player SHALL stand across the doorway on the observation room's side, so the guards pass and Josh cannot.

#### Scenario: Following a guard
- **WHEN** Josh runs after Pruitt or Kerrigan into the observation room while the keeper door is open
- **THEN** he is stopped at the doorway, and the guard runs through it unhindered
