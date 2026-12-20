# south-line Specification

## Purpose

Let the player uncover Kessler's fate and release the Halcyon without deciding what remains of its crew.

## Requirements

### Requirement: One seat and the journey south
The episode SHALL move from Okafor to Mina to Jay, preserve the loss at Arrival and let Jay take Batch 47 south with the squad.

#### Scenario: Inspection cannot change Mina's fate
- **WHEN** Okafor reviews all available cameras before using the one charged seat
- **THEN** the platform is genuinely clear and Mina reaches Arrival before B-47 appears

#### Scenario: Dispatch before descent
- **WHEN** Jay returns with the group and follows Heins to Dispatch
- **THEN** Mina and Josh remain dead and Heins takes the labelled vial before the South Line opens

### Requirement: The playable platform and mess hall preserve the studies
K01 and K05 SHALL preserve the original studies' interior scale, furnished sightlines, surface detail and lighting during normal play. Jay and the squad SHALL be able to traverse both rooms with working doors and reachable optional interactions.

#### Scenario: From Car B to Reception
- **WHEN** the reviewer compares the playable `south_line` jump `K01` with the platform views in `/sandbox/kessler.html` and the arrival concept at eye height with the flashlight off
- **THEN** the lit nameplate, six seats, jacket and luggage face Car B across the narrow platform
- **AND** the yellow edge, overhead ribs and amber lamps lead past the wall-side booth to the pressure door, with no open floor behind the booth

#### Scenario: Frank's party from the entrance
- **WHEN** the reviewer compares the playable `south_line` jump `K05` from the K04 doorway with `/sandbox/kessler.html?mess` and the birthday concept
- **THEN** the cake table and TV cart frame the near aisle on the left and right, the banner hangs overhead and the lit serving hatch faces the player beyond the tables
- **AND** the route to K06 leaves the serving hatch in place and the recording accessible

#### Scenario: The squad crosses both rooms
- **WHEN** Jay walks from SL07 through K01 to K02 and from K04 through K05 to K06, stopping at the register and TV cart or passing them by
- **THEN** the squad can follow through each doorway, the register and recording work from the aisle and neither interaction is required to leave
- **AND** the player can cross the track edge only through Car B's open doorway

### Requirement: Kessler construction and scale continue through Docking Control
The remaining playable spaces SHALL carry the restored rooms' standard of surface detail, purposeful spacing and lighting from visible fixtures. Each space SHALL frame its main subject at player eye height.

#### Scenario: Crew spaces and survey rooms
- **WHEN** the reviewer walks the `south_line` jumps `K02` through `K04` and `K06` through `K11` in both directions
- **THEN** the construction, finish wear and lighting are consistent with the platform and mess hall, and the furniture, controls and evidence are readable on approach

#### Scenario: Descent, trench and recovery plant
- **WHEN** the reviewer compares `south_line` jumps `SL07`, `K12`, `K12B` and `K13` through `K15` with the descent, two Shepherd and manual release concepts
- **THEN** the habitats give scale to the structures above them, the Shepherd is distinct against water and passage walls, and the booth and galleries establish B-47's size in the plant

### Requirement: Descent into Kessler
The descent and first seven rooms SHALL be safe to explore. The pressure controls SHALL gate Survey Operations.

#### Scenario: A quiet arrival
- **WHEN** Jay leaves Car B
- **THEN** the register shows 38 expected and zero boarded and the route passes Evan's locker, P-17 and the unfinished party

#### Scenario: The recording ends
- **WHEN** the optional party recording finishes
- **THEN** control returns before the last answering clap below the player

### Requirement: Evidence and encounter
The player SHALL discover Ward's evidence, compare the two Halcyon calls and operate five lights before the encounter. The Shepherd SHALL be passable alive.

#### Scenario: Seven minutes
- **WHEN** both archived calls are examined
- **THEN** the 03:12 and 03:19 calls share the same recorded breath and Tokyo's instruction preserves the arrival

#### Scenario: The flooded passage
- **WHEN** the player closes the bulkhead without killing the Shepherd
- **THEN** it survives to answer B-47 in the plant

### Requirement: Two releases
The plant SHALL preserve the Shepherd outcome and return B-47 alive before permitting the separate manual docking release.

#### Scenario: Treatment
- **WHEN** the shaft fails
- **THEN** B-47 receives an answer only if the Shepherd survived and both branches allow conditioning, Batch 47 and the flooded transfer

#### Scenario: Recovery
- **WHEN** Jay frees Ring 02
- **THEN** the Halcyon stays alongside, a different berth receives Recovery, and the welcome cuts to black with all four downstairs

#### Scenario: Last shift
- **WHEN** the credits conclude
- **THEN** the three knocks receive four replies and Tokyo accepts Evan's call
