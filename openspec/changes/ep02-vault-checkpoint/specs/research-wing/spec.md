# Spec Delta

## ADDED Requirements

### Requirement: The vault guard post
The spine SHALL have a white guard desk beside the vault doors, on the east side just south of the Specimen Vault's
door, leaving the tunnel walkable past it: the desk with a monitor, two chairs, a mug, the sign-in clipboard and a
spread of papers. Two vault guards in Jay's body model SHALL be at it: Dale Kerrigan, the senior officer, standing at
the desk, and Theo Pruitt seated behind it. Their subtitles SHALL name them "Kerrigan" and "Pruitt".

#### Scenario: Walking up the spine
- **WHEN** Josh walks north up the spine toward the vaults
- **THEN** he sees the desk against the east wall with Kerrigan standing at it and Pruitt in a chair behind it, and can
  walk past it on the west side

### Requirement: The guards stop Josh at the vault desk
When Josh walks up to the desk carrying Batch 47, Kerrigan SHALL step out and stop him: nobody goes north of the vaults
until the Director signs off. Pruitt SHALL joke ("Director's orders"); Josh SHALL say Voss is waiting; Kerrigan SHALL
tell him to wait and call it in on his radio. Movement SHALL be locked, with the look free, until Kerrigan has called
it in. The stop SHALL play once, and not before Batch 47 is made.

#### Scenario: Reaching the desk with Batch 47
- **WHEN** Josh, holding Batch 47, walks up to the vault desk
- **THEN** Kerrigan steps into his path and the guards stop him, Kerrigan calls it in, and control returns

#### Scenario: Before Batch 47
- **WHEN** Josh walks past the desk before making Batch 47
- **THEN** the guards do not stop him

### Requirement: Waiting at the vault desk
Once Kerrigan has called it in, the to-Lab-B objective SHALL complete, an objective to wait at the desk SHALL be set,
the flag `wing_vaults_stopped` SHALL be set and a checkpoint taken. Pruitt SHALL grumble that the Director came down
with a case and sent them out of the observation room, and Kerrigan SHALL cut him short. When the conversation ends the
event `wing:vaults_waiting` SHALL be emitted, and loading a save taken after the stop SHALL emit it again once play
starts.

#### Scenario: After the call
- **WHEN** Kerrigan has called it in
- **THEN** the objective says to wait at the desk, a checkpoint is taken, and after Pruitt's grumble the event
  `wing:vaults_waiting` fires

#### Scenario: Loading at the desk
- **WHEN** a save taken at `cp_wing_vaults` is loaded from the title
- **THEN** Josh is at the desk with the guards, the lobby door is locked, and `wing:vaults_waiting` fires once play
  starts

### Requirement: The way north is shut in Josh's act
The spine's door into the security lobby, `D_W1_W2`, SHALL stay locked in Josh's act, so he cannot go north past the
vaults; the wing jumps SHALL still open it.

#### Scenario: Trying the lobby door while waiting
- **WHEN** Josh walks to the spine's north end after the guards stop him
- **THEN** the lobby door stays shut and refuses him

### Requirement: The papers on the vault desk
The vault desk SHALL hold two readable documents: the guard post's sign-in sheet, which lists the guards' shift with
their initials and "HALE, D. · DIRECTOR'S INSPECTION · VAULTS A/B" that morning with no time out; and the Vault B
specimen record, which names the creature as *Hadalophagus* sp. nov. "B-47" and gives containment notes in TAG's
passive voice, with nothing about what the creature is or where it came from.

#### Scenario: Reading the desk
- **WHEN** Josh reads the clipboard and the papers on the vault desk
- **THEN** the sign-in sheet shows Hale's inspection of both vaults that morning, and the specimen record names
  *Hadalophagus* sp. nov. "B-47"

### Requirement: Dim vaults with their creatures pacing
Both vaults SHALL be lit dimly. The juggernaut SHALL pace the Specimen Vault and the stalker the Stalker Vault as
scenery creatures, each only just seen as a moving shape through its observation glass. The juggernaut SHALL roar now
and then, muffled and deep, while Josh is near the vaults, never over dialogue.

#### Scenario: At the glass
- **WHEN** Josh looks through either vault's glass from the spine
- **THEN** the vault is dim, and a large shape walks slowly back and forth inside it

### Requirement: Story jump to the vault desk
With `?debug`, `research_wing` SHALL offer `josh_vaults`: Josh in the spine a few metres south of the vault desk, facing
north, with everything up to Batch 47 done, Batch 47 and the radio held and the objective north set. Walking up to the
desk SHALL start the stop.

#### Scenario: Jumping to the vaults
- **WHEN** the game opens with `jump=josh_vaults`
- **THEN** Josh stands in the spine facing the desk, holding Batch 47, and walking north to it starts the guards' stop
