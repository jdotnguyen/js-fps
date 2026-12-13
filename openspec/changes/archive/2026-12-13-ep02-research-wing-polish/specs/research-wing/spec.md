# Spec Delta

## ADDED Requirements

### Requirement: Research Wing survey art
A wide, framed trench survey illustration SHALL occupy the west wall opposite the offices on the vault approach. The coral study SHALL appear in at most one location on this level.

#### Scenario: Following the spine
- **WHEN** Josh walks from `josh_spine` to the guard posts
- **THEN** he sees distinct marine studies and a level panorama of a sub descending by thermal vents, clear of fixtures and the walking route

### Requirement: Synthesis work and exit clearance
Neil's north desk SHALL sit against the wall at approximately the depth of the neighbouring writing surface. The exit sign SHALL clear the ceiling pipes and cable tray.

#### Scenario: Returning from the synthesizer
- **WHEN** Josh walks back from the BS-03 at `josh_lab`
- **THEN** Neil returns to his work position, the aisle is clear and both lines of the sign remain visible from the approach and below

## MODIFIED Requirements

### Requirement: The analysts ask Josh to leave
Before the breach Josh SHALL be able to overhear Petrakis and Hartley near their sealed office window. They SHALL address him only after physical entry. Their subtitled exchange SHALL continue across entry without repetition. They SHALL have no wordless crowd chatter. On exit the current line may finish, further talk SHALL end and the door SHALL lock once shut, even after a short visit. Once shut, the door SHALL stay locked until the breach. No new conversation SHALL start after the request to leave or the breach.

#### Scenario: At the glass
- **WHEN** Josh approaches the window from `josh_spine` and stays outside
- **THEN** the analysts talk to each other, muffled through the glass, about double shifts, the broken coffee machine, the Director's case and the vault readings until Hartley shuts the subject down
- **AND** nobody addresses Josh, he says nothing and the visit and lock remain available

#### Scenario: Crossing the doorway
- **WHEN** Josh physically enters from `josh_spine` before the alarm, including when his view crossed the doorway first
- **THEN** any remaining analyst dialogue plays once, Hartley notices him, Josh introduces himself, Petrakis welcomes him and Hartley asks him to leave the restricted office
- **AND** she reminds him once if he stays

#### Scenario: Asked out
- **WHEN** Josh walks into the offices, listens, and walks out after Hartley asks him to leave
- **THEN** the door locks behind him with a clunk and stays locked

#### Scenario: Walking out mid-talk
- **WHEN** Josh walks into the offices and walks out while Petrakis and Hartley are still talking
- **THEN** their talk stops after the line being said, and the door locks with a clunk once it has shut behind him

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, the objective SHALL move on to the BS-03 at once and
the BS-03 SHALL be ready. Once Voss's first call has finished, Neil SHALL walk over and greet him, walk to the
bio-synthesizer (BS-03), discuss what it does and how long he has been struggling with the batch,
and go back to his bench. Neil SHALL NOT give a move count or any other number of tries. Josh SHALL never be locked,
walked or turned by the meeting: he can move and use the BS-03 while Neil talks. The meeting SHALL play once.

#### Scenario: Walking into the lab
- **WHEN** Josh walks into the synthesis lab for the first time
- **THEN** the "find the synthesis lab" objective completes, the objective points at the BS-03, which shows "Operate the
  bio-synthesizer", and Neil greets him, walks to the BS-03, explains it and goes back to his bench

#### Scenario: During Voss's call
- **WHEN** Josh walks into the lab while Voss is still talking on the radio
- **THEN** Neil looks up but waits for the call to end before greeting him

#### Scenario: Neil's explanation
- **WHEN** Neil explains the BS-03 at the machine in `josh_lab`
- **THEN** he describes a three-chamber equilibrium that has to match to the line and the exchange establishes that he has been at this batch
  for six weeks, and no line he says names a number of moves or tries

#### Scenario: Josh is free during the meeting
- **WHEN** Neil greets and explains while Josh walks about the lab or operates the BS-03
- **THEN** Josh's movement and view are never locked or turned, and Neil's lines play on

### Requirement: Josh makes Batch 47
When Josh solves the BS-03 in the synthesis lab, he SHALL receive Batch 47 (`batch47`), flag `wing_batch47_done` SHALL
be set and a checkpoint (`cp_wing_batch47`) taken. Neil SHALL react, Josh SHALL tell Voss on the radio, and Voss SHALL
answer on the radio that he should bring it straight up to Lab B and that the train is north. An objective SHALL then
point north up the spine to the stretch between the vault doors.

#### Scenario: Solving the synthesizer
- **WHEN** the batch equalizes and the synthesis finishes at `josh_lab`
- **THEN** Batch 47 is among Josh's items, Neil jokes about the six weeks, and Josh reports the result to Voss
- **AND** Voss opens directly with “Good work, Josh” in her usual composed radio voice, gives directions to Lab B and hears Josh sign off before the objective points north up the spine

#### Scenario: Reloading after Batch 47
- **WHEN** the player reloads `cp_wing_batch47`
- **THEN** Josh still has Batch 47, the BS-03 shows its finished batch with no prompt, and the objective points north
