# Spec Delta

## MODIFIED Requirements

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, and once Voss's first call has finished, Neil SHALL
walk over and greet him, walk him to the bio-synthesizer (BS-03), say in two lines what it does and how long he has
been failing to make this batch with it, and go back to his bench. Neil SHALL NOT give a move count or any other number
of tries. Movement SHALL be locked, with the look free, until Neil has gone back. Then the BS-03 SHALL be ready and an
objective SHALL point at it. The meeting SHALL play once.

#### Scenario: Walking into the lab
- **WHEN** Josh walks into the synthesis lab for the first time
- **THEN** the "find the synthesis lab" objective completes, Neil greets him, they walk to the BS-03, Neil explains it
  and goes back to his bench, and the BS-03 shows "Operate the bio-synthesizer"

#### Scenario: During Voss's call
- **WHEN** Josh walks into the lab while Voss is still talking on the radio
- **THEN** Neil looks up but waits for the call to end before greeting him

#### Scenario: Neil's explanation
- **WHEN** Neil explains the BS-03 at the machine
- **THEN** he describes a three-chamber equilibrium that has to match to the line and says he has been at this batch
  for weeks, and no line he says names a number of moves or tries

### Requirement: The guards stop Josh at the vault doors
When Josh walks up to the vault doors carrying Batch 47, Kerrigan SHALL step out and stop him: nobody goes north of the vaults
until the Director signs off. Pruitt SHALL joke ("Director's orders"); Josh SHALL say Voss is waiting; Kerrigan SHALL
tell him to wait and call it in on his radio. Movement SHALL be locked, with the look free, only from the stop until
Kerrigan has told him to wait; Kerrigan's walk back to his post and his radio call SHALL play with control returned.
The stop SHALL play once, and not before Batch 47 is made. The stop SHALL start only while Josh is at the vault doors:
walking past them before Batch 47 and then making it in the lab SHALL NOT start it from the lab.

#### Scenario: Reaching the vaults with Batch 47
- **WHEN** Josh, holding Batch 47, walks up to the vault doors
- **THEN** Kerrigan steps into his path and the guards stop him, control returns when Kerrigan tells him to wait, and
  Kerrigan walks back to his post and calls it in while Josh can move

#### Scenario: Before Batch 47
- **WHEN** Josh walks past the guards before making Batch 47
- **THEN** the guards do not stop him

#### Scenario: Passing the guards on the way to the lab
- **GIVEN** Josh walked past the vault doors before making Batch 47
- **WHEN** he makes Batch 47 in the lab, and Neil and Voss speak
- **THEN** the stop does not start, nothing locks Josh or turns his view, and the stop starts when he next walks up to the
  vault doors

### Requirement: The way north is shut in Josh's act
The spine's door into the security lobby, `D_W1_W2`, SHALL stay locked in Josh's act, so he cannot go north past the
vaults; the breach leaves it standing open, then sealed by the fire. No guard SHALL leave through it. The wing jumps
SHALL still open it.

#### Scenario: Trying the lobby door while waiting
- **WHEN** Josh walks to the spine's north end after the guards stop him
- **THEN** the lobby door stays shut and refuses him

#### Scenario: A guard goes north
- **WHEN** a guard leaves the vault doors during the alarm
- **THEN** he goes east toward the keeper's hatch and the lobby door stays locked

### Requirement: The readings go wrong at the vaults
While Josh waits at the vault doors, the Specimen Vault's telemetry screen SHALL alarm 20 s after the wait began (or 2 s
after a paper is put down, though in Josh's act the papers are locked in the observation room). From the alarm, that
screen in the spine SHALL show a fault: its trace goes flat and its readout turns red with a lost-signal warning. It
SHALL stay that way for the rest of the act. Pruitt SHALL say the Specimen Vault's readings have gone flat, and Kerrigan
SHALL send him round by the keeper's hatch to look. Pruitt SHALL jog east, through the vault observation room and its
door into the Keeper's Service Hall, which SHALL lock again behind him. An invisible wall SHALL stop Josh following a guard
through the keeper door while it stands open. Josh's movement SHALL NOT be locked while Pruitt leaves. Pruitt SHALL be
taken off stage only while Josh cannot see him. From the alarm on, the Specimen Vault SHALL be empty.

#### Scenario: Waiting without reading
- **WHEN** Josh waits at the vault doors
- **THEN** about 20 s after the guards fall quiet the telemetry screen beeps and its trace goes flat and red, Pruitt
  reads it out, and Kerrigan sends him east to the keeper's hatch

#### Scenario: Following Pruitt
- **WHEN** Josh walks after Pruitt toward the observation room's door
- **THEN** he can move freely, even into the observation room, but cannot pass through the keeper door after Pruitt,
  which shuts and locks behind him

#### Scenario: Pruitt never vanishes in view
- **WHEN** Josh watches Pruitt leave from anywhere in the spine
- **THEN** Pruitt is visible until a door or wall hides him, and is never removed while on screen

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream with the juggernaut's roar. Kerrigan SHALL shout
for him. No body SHALL be shown in Josh's act.

#### Scenario: On air
- **WHEN** Pruitt has gone east to the keeper's hatch
- **THEN** his voice comes over the radio wherever Josh stands, ends in a scream cut off by a roar, and Kerrigan shouts
  his name

### Requirement: Josh hides in the synthesis lab
At the alarm Neil SHALL leave the synthesis lab unseen, and the analysts' talk can no longer start. Kerrigan SHALL order
Josh back to the synthesis lab and jog east after Pruitt the same way Pruitt went. He SHALL be taken off stage only
once Josh cannot see him. Josh's movement SHALL be locked only from Pruitt's scream until Kerrigan has given the order.
The objective SHALL point to the lab and a checkpoint SHALL be taken. Josh SHALL walk there under his own control. When
he enters the lab its door SHALL lock behind him, the offices' door SHALL lock too, and while he stays there he SHALL
hear, and not see:

1. The Stalker Vault's door forced and a snarl outside the lab door.
2. Something crawling through the duct over the lab and into the offices next door.
3. Petrakis whispering that something is in the vent, then the vent bursting, the office torn apart with both analysts
   screaming, and Petrakis cut off mid-word.
4. The thing going back up the duct.
5. Neil on the radio saying something caught him in the corridor and took his leg, Josh answering from the lab, and
   Neil saying he is going to hide in freight storage.
6. Kerrigan on the radio saying Pruitt is gone, telling him to keep quiet, and being cut off mid-line.
7. The Specimen Vault's door forced, the juggernaut's roar, and something dragged north up the spine and out through
   the lobby door, where the security desk is smashed with an electrical crack.

The spine's lights SHALL fail to a flicker meanwhile. Then, after a quiet spell, the lab door SHALL unlock, the objective
SHALL point north along the blood, and a checkpoint SHALL be taken. Both vaults SHALL be empty from then on, and Neil
gone from the lab.

#### Scenario: Into the lab
- **WHEN** Josh walks into the synthesis lab after Kerrigan has gone
- **THEN** the door locks behind him, Neil is not there, and the sounds of the breach and the radio calls play in order

#### Scenario: Kerrigan is cut off
- **WHEN** Kerrigan's last radio call plays
- **THEN** it breaks off mid-sentence with a roar and static, and he is not heard again

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the lab door unlocks, the objective points north and a checkpoint is taken

### Requirement: The lobby fire behind the fire door
The lobby door SHALL be a fire door: a bulkhead with a wire-glass window. The fire SHALL be the juggernaut's doing: the
security desk it smashed on its way through SHALL be where the fire starts. Josh's movement and view SHALL NOT be locked
or turned at any point of the fire. While the trails are down, the objective SHALL tell Josh to get out north through
the lobby. When he walks north along the wide trail toward the open fire door, the fire SHALL flare up at the desk in
front of him, and the door SHALL drop shut and seal while he is still short of it. The fire SHALL then spread over the
lobby's furniture (the waiting area's sofa, bench and bin, and the desk), never on bare floor. Smoke SHALL fill the
lobby from the ceiling down over about twenty seconds after the fire starts, until the lobby above head height is lost
in dark smoke lit orange and flickering from the fires below. The fire SHALL be seen through the window and through the
service corridor's glass partition: flames low down, smoke and a flickering orange light, with a muffled roar of fire.
The PA SHALL report the fire and the sealed fire doors in TAG's passive voice, Josh SHALL say freight is the way, the
objective SHALL switch to freight, and the flag `wing_fire` SHALL be set.

#### Scenario: Following the wide trail
- **WHEN** Josh walks north up the spine past the vault doors after the breach
- **THEN** flames burst up at the lobby's desk ahead of him, the fire door drops and seals before he reaches it, and
  through its glass the lobby burns, while he keeps full control of movement and view

#### Scenario: Told where to go
- **WHEN** the lab door unlocks after the breach
- **THEN** the objective says to get out north through the lobby, and once the door has sealed and the PA has spoken it
  says to go to freight storage

#### Scenario: The smoke builds
- **WHEN** Josh keeps watching through the fire door's window after it seals
- **THEN** the lobby is clear at first but for the flames, and over about twenty seconds dark smoke banks down from the
  ceiling until the far wall is lost above head height

#### Scenario: From the service corridor during Heins's call
- **WHEN** Josh looks from `W7` or the service corridor through the glass partition into the lobby
- **THEN** the lobby is packed with dark smoke, the waiting area's furniture burns low down through a haze, and the
  smoke flickers orange over the fires

### Requirement: The guards' fates
In Jay's act Kerrigan's body SHALL lie inside the Specimen Vault, against its wall beside the forced door, in a corpse
pose with blood. Pruitt's body SHALL NOT be found: at the keeper's hatch in the Keeper's Service Hall there SHALL be a
pool and spatter of his blood with a drag smear through the hatch into the vault, and his drag trail ends in `R16c`'s
dark west end. Neither body nor the hall's blood SHALL be shown in Josh's act.

#### Scenario: Into the vault
- **WHEN** Jay walks in through the Specimen Vault's forced door with his flashlight on
- **THEN** a guard in Jay's own uniform lies dead against the wall beside the door

#### Scenario: At the keeper's hatch
- **WHEN** Jay walks into the Keeper's Service Hall
- **THEN** blood pools by the forced keeper's hatch and a smear leads through it into the vault

## ADDED Requirements

### Requirement: Josh's story scenes never talk over each other
Episode 2's scenes that lock the player's movement or speak story lines SHALL never run at the same time. A scene that
would start while another of them is running SHALL wait and start when that one ends, if its flags still allow it.

#### Scenario: Batch 47 while a call is playing
- **WHEN** a story scene is running and another story scene's trigger arrives
- **THEN** the second scene starts only after the first has ended, and no two scenes' lines are heard together

### Requirement: The analysts take cover at the alarm
When the PA reports the containment breach, Hartley and Petrakis SHALL get up from their chairs in a panic and take cover
crouched behind their desks, heads down, and stay there until the breach reaches them. Seen through the offices' glass
from the spine, they SHALL read as hiding, not seated at work. Loading a save taken after the alarm and before their
deaths SHALL put them back in cover.

#### Scenario: At the PA
- **WHEN** the breach PA plays while Josh is in the spine
- **THEN** through the glass he sees both analysts leave their seats and crouch behind the desks

#### Scenario: Loading during the breach
- **WHEN** the save taken at the alarm (`cp_wing_breach`) is loaded from the title
- **THEN** the analysts are crouched behind their desks, not sitting

### Requirement: The analysts' deaths are heard clearly through the wall
While Josh hides in the synthesis lab, the analysts' last lines, their screams and the kill's sounds SHALL be heard as
one scene through the wall: muffled alike, loud enough that every line is clearly heard, and no kill sound unmuffled.
Under both analysts screaming SHALL play a sustained, violent sound of the office torn apart: furniture smashed, metal
and glass breaking, the creature roaring.

#### Scenario: Hiding in the lab
- **WHEN** the stalker drops into the offices while Josh is in the lab
- **THEN** Petrakis's "Get back!", both analysts' screams, the room being torn apart and Petrakis's last words are all
  clearly heard, all of them muffled as if through the wall

### Requirement: The juggernaut wrecks the security desk
When the juggernaut forces the lobby door during the breach, the sounds from the lobby SHALL include the security desk
being smashed with a crackle of shorting electrics, before its roar. From then until the fire, the lobby's light SHALL
flicker as if its wiring were shorting.

#### Scenario: From the lab
- **WHEN** the juggernaut goes through the lobby door while Josh hides
- **THEN** he hears a heavy smash and an electrical crackle from the lobby, then the roar
