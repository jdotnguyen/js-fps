# Spec Delta

## MODIFIED Requirements

### Requirement: Debug jumps into the wing
With `?debug`, the `research_wing` level SHALL offer a jump into each part of the wing: the dock, the synthesis lab, the
offices, the vaults, the lobby, both decontamination rooms, the service corridor and `R16c`. A wing jump SHALL land inside its room facing into it,
SHALL open every wing door so the whole wing can be walked from it, and SHALL count the arrival and the lab meeting as
played, so no part of them replays, Hale is not on the dock, Neil is at his bench and the bio-synthesizer is ready.
Wing and freight jumps SHALL play in Josh's act.

#### Scenario: Jumping to the dock
- **WHEN** the game opens with `?debug&level=research_wing&jump=wing_dock`
- **THEN** the player stands in the docking bay facing the pool, as Josh, with no Hale and no arrival scene, and can
  walk the spine to the lobby and into `R16c`

#### Scenario: Jumping to the lab
- **WHEN** the game opens with `jump=wing_lab`
- **THEN** the player stands in the synthesis lab, Neil works at his bench with no greeting, and the bio-synthesizer
  shows its prompt

#### Scenario: Freight jumps still work
- **WHEN** the game opens with a freight jump such as `jump=freight_booth`
- **THEN** the player lands at the freight booth in its new place, with the encounter's state set as that jump sets it,
  as Josh with no gun

## ADDED Requirements

### Requirement: Neil Ashby works in the synthesis lab
The synthesis lab SHALL hold Neil Ashby at his bench: the same NPC, body and voice as the scientist of freight's
Cutscene 1 (`freight_sci_a`, speaker `crew_freight_sci`), whose subtitles name him "Neil".

#### Scenario: Neil's subtitles
- **WHEN** Neil speaks, in the lab or in freight's Cutscene 1
- **THEN** his subtitle starts "Neil:"

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, and once Voss's first call has finished, Neil SHALL
walk over and greet him, walk him to the bio-synthesizer (BS-03), say in two lines how it works, and go back to his
bench. Movement SHALL be locked, with the look free, until Neil has gone back. Then the BS-03 SHALL be ready and an
objective SHALL point at it. The meeting SHALL play once.

#### Scenario: Walking into the lab
- **WHEN** Josh walks into the synthesis lab for the first time
- **THEN** the "find the synthesis lab" objective completes, Neil greets him, they walk to the BS-03, Neil explains it
  and goes back to his bench, and the BS-03 shows "Operate the bio-synthesizer"

#### Scenario: During Voss's call
- **WHEN** Josh walks into the lab while Voss is still talking on the radio
- **THEN** Neil looks up but waits for the call to end before greeting him

### Requirement: Josh makes Batch 47
When Josh solves the BS-03 in the synthesis lab, he SHALL receive Batch 47 (`batch47`), flag `wing_batch47_done` SHALL
be set and a checkpoint (`cp_wing_batch47`) taken. Neil SHALL react, Josh SHALL tell Voss on the radio, and Voss SHALL
answer on the radio that he should bring it straight up to Lab B and that the train is north. An objective SHALL then
point north up the spine to the stretch between the vault doors.

#### Scenario: Solving the synthesizer
- **WHEN** the batch equalizes and the synthesis finishes
- **THEN** Batch 47 is among Josh's items, Neil congratulates him, Voss answers on the radio, and the objective points
  north up the spine

#### Scenario: Reloading after Batch 47
- **WHEN** the player reloads `cp_wing_batch47`
- **THEN** Josh still has Batch 47, the BS-03 shows its finished batch with no prompt, and the objective points north

### Requirement: Story jumps into the lab
With `?debug`, `research_wing` SHALL offer `josh_lab` (inside the synthesis lab's door with everything before it done,
the lab meeting starting as the player lands) and `josh_batch47` (in the lab by its door facing the spine, Batch 47
made and carried, the objective north set). Each SHALL set the flags of everything before it.

#### Scenario: Josh in the lab
- **WHEN** the game opens with `jump=josh_lab`
- **THEN** the player is Josh inside the lab's door, holding the radio, and Neil comes over to greet him

#### Scenario: Batch 47 made
- **WHEN** the game opens with `jump=josh_batch47`
- **THEN** the player is Josh by the lab door facing the spine, holding Batch 47, the BS-03 finished, and the
  objective points north
