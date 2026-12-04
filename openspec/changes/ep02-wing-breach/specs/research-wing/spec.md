# Spec Delta

## ADDED Requirements

### Requirement: The readings go wrong at the vault desk
While Josh waits at the vault desk, the desk monitor SHALL alarm 2 s after he puts down a paper from the desk, or 20 s
after the wait began, whichever comes first. Pruitt SHALL say the Specimen Vault's readings have gone flat, Kerrigan
SHALL send him round by the keeper's hatch to look, and Pruitt SHALL leave north through the lobby door, which SHALL
lock again behind him. From the alarm on, the Specimen Vault SHALL be empty.

#### Scenario: Waiting without reading
- **WHEN** Josh waits at the desk and reads nothing
- **THEN** about 20 s after the guards fall quiet the monitor beeps, Pruitt reads it out, and Kerrigan sends him north

#### Scenario: Reading a paper
- **WHEN** Josh reads the sign-in sheet while waiting
- **THEN** the monitor beeps about 2 s after he puts it down

#### Scenario: Following Pruitt
- **WHEN** Josh walks after Pruitt as he goes through the lobby door
- **THEN** Josh cannot move until the door has shut and locked behind Pruitt

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream with the juggernaut's roar. Kerrigan SHALL shout
for him. No body SHALL be shown.

#### Scenario: On air
- **WHEN** Pruitt has gone north
- **THEN** his voice comes over the radio wherever Josh stands, ends in a scream cut off by a roar, and Kerrigan shouts
  his name

### Requirement: The station alarm
When Pruitt is cut off, the spine's twelve red sirens SHALL start turning, the spine's, the lab's and the offices'
lights SHALL pulse red, an alarm SHALL sound, the PA SHALL report a containment breach in TAG's passive voice, and the
flag `wing_breach` SHALL be set.

#### Scenario: The alarm starts
- **WHEN** Kerrigan has shouted for Pruitt
- **THEN** the sirens turn, the lights pulse red and the PA says a containment breach has been reported

### Requirement: Josh hides in the offices
After the alarm Kerrigan SHALL order Josh into the research offices and run north through the lobby door, which SHALL
lock behind him; the objective SHALL point to the offices and a checkpoint SHALL be taken. Josh SHALL walk there under
his own control. When he enters the offices their door SHALL lock behind him, and while he stays there he SHALL hear,
and not see: the Stalker Vault's door forced; Neil on the radio saying something got into the lab and took his leg,
Josh answering, and Neil saying he is going to hide in freight storage; Kerrigan on the radio saying Pruitt is gone and
telling him to keep quiet; the Specimen Vault's door forced, the juggernaut's roar and something dragged north up the
spine and out through the lobby door. The spine's lights SHALL fail to a flicker meanwhile. Then, after a quiet spell,
the office door SHALL unlock, the objective SHALL point north along the blood, and a checkpoint SHALL be taken. Both
vaults SHALL be empty from then on, and Neil gone from the lab.

#### Scenario: Into the offices
- **WHEN** Josh walks into the offices after Kerrigan has gone
- **THEN** the door locks behind him and the radio calls and sounds of the breach play in order

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the office door unlocks, the objective points north and a checkpoint is taken

### Requirement: Two blood trails in the spine
Once the breach has passed the offices, the spine SHALL show two fresh blood trails, appearing only where Josh is not
looking: Neil's, narrow, from the lab door across the spine through the freight door and the freight entry hall to the
door into freight storage; and a wide drag trail from the Specimen Vault's forced door north to the lobby door, which
SHALL stand open, and on into the lobby. The Stalker Vault's and the Specimen Vault's doors SHALL stand forced partly
open. No body SHALL be shown.

#### Scenario: Out of the offices
- **WHEN** Josh walks out of the offices
- **THEN** he sees Neil's trail leading to the freight door and the wide trail leading north to the open lobby door

### Requirement: The lobby fire behind the fire door
The lobby door SHALL be a fire door: a bulkhead with a wire-glass window. When Josh walks north along the wide trail
toward it, a fire SHALL break out in the lobby, his movement locked and his view turned to the door, and the door SHALL
drop shut and seal. The fire SHALL be seen through the window: flames, smoke and a flickering orange light, with a
muffled roar of fire. The PA SHALL report the fire and the sealed fire doors in TAG's passive voice, Josh SHALL say
freight is the way, and the flag `wing_fire` SHALL be set.

#### Scenario: Following the wide trail
- **WHEN** Josh walks north up the spine past the vault doors after the breach
- **THEN** flames burst up in the lobby, the fire door drops and seals, and through its glass the lobby burns

### Requirement: The way into freight opens after the fire
The spine's door into the freight entry hall SHALL be locked in Josh's act until the fire. After the fire it SHALL
unlock, the objective SHALL point to it, and a checkpoint SHALL be taken. Entering the freight entry hall SHALL complete
the objective and start freight storage's own scenes, unchanged.

#### Scenario: Before the fire
- **WHEN** Josh tries the freight door before the lobby fire
- **THEN** it stays shut

#### Scenario: Into freight
- **WHEN** Josh walks through the freight door after the fire
- **THEN** the objective completes and freight storage begins as it always has

### Requirement: The breach survives a load
Loading a save taken during or after the breach SHALL put the wing back as it was then: the sirens turning and red
lights; the guards gone; once Josh has hidden, Neil gone and the Stalker Vault's door forced; once the trails are there,
the Specimen Vault's door forced and, before the fire, the lobby door open; after the fire, the fire door sealed with
the lobby burning behind it and the freight door unlocked.

#### Scenario: Loading at the trails
- **WHEN** the save taken when the office door unlocked is loaded from the title
- **THEN** the sirens turn, both trails are there, the lobby door stands open, and walking north starts the fire

#### Scenario: Loading after the fire
- **WHEN** the save taken after the fire is loaded from the title
- **THEN** the fire door is sealed with the fire behind its glass and the freight door opens

### Requirement: Jay's act shows the breach's aftermath
In Jay's act the wing SHALL show the breach's aftermath: the sirens turning, both blood trails, both vault doors forced,
no guards and no Neil, and the lobby burnt out: scorched, its fire out, its light failing.

#### Scenario: Jay in the lobby
- **WHEN** Jay's act starts and he walks into the security lobby
- **THEN** its floor is scorched, nothing burns, its light flickers low, and the wide trail leads into the spine

### Requirement: Story jumps into the breach
The debug jump `josh_breach` SHALL land Josh just inside the offices with everything up to the alarm done (Batch 47 and
the radio held), so the hiding plays as he lands; `josh_trails` SHALL land him in the spine outside the office door
after the hiding, the trails there and the lobby door open, so walking north starts the fire. Both SHALL put the wing in
the state a load would.

#### Scenario: Jumping to the trails
- **WHEN** the level is opened with `jump=josh_trails`
- **THEN** Josh stands outside the office door with both trails in front of him, the sirens turning, and the objective
  pointing north

## MODIFIED Requirements

### Requirement: The way north is shut in Josh's act
The spine's door into the security lobby, `D_W1_W2`, SHALL stay locked in Josh's act, so he cannot go north past the
vaults; scenes MAY open it for others and lock it again, and the breach leaves it standing open, then sealed by the
fire. The wing jumps SHALL still open it.

#### Scenario: Trying the lobby door while waiting
- **WHEN** Josh walks to the spine's north end after the guards stop him
- **THEN** the lobby door stays shut and refuses him

#### Scenario: A guard goes north
- **WHEN** a guard leaves north during the breach
- **THEN** the door opens for him and locks again behind him
