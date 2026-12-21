# upper-deck-departure Specification

## Purpose

Carry Jay and Katie from Episode 2's Car B reunion to the Upper Deck through the familiar Departure Boarding Bay.

## Requirements

### Requirement: Play resumes inside Car B at Departure

The first playable moment of Jay’s act after Josh returns to the building in Episode 4 SHALL put Jay inside Car B as it finishes docking at Departure. The west boarding door SHALL open automatically onto a walkable route. Only Katie shall accompany Jay. The return SHALL omit the earlier train journey, reunion dialogue and any encounter in the bay.

#### Scenario: Recognising Platform A
- **WHEN** the player reaches Jay from `road_street` or uses the `ud_start` browser check
- **THEN** Jay can look out from the amber-lit coach at Platform A and follow Katie down the steps onto the west platform

#### Scenario: Walking to the pressure door
- **WHEN** Jay in the `ud_start` browser check turns right after leaving Car B and crosses the north catwalk eastward
- **THEN** the train is on his right, ocean windows lie ahead and the Upper Deck Access pressure door is on his left
- **AND** both Jay and Katie can reach the reader without entering the track or jumping

### Requirement: Katie authorizes entry to Upper Deck Access

The pressure door SHALL remain secured until Katie uses her Level 3 access at the reader. It SHALL then admit both characters into Upper Deck Access before the stair to Muster. Jay SHALL retain his existing inventory.

#### Scenario: Jay overtakes Katie
- **WHEN** Jay reaches the door before Katie
- **THEN** it stays secured until she reaches the reader and opens it without a player card or puzzle

#### Scenario: Jay waits aboard
- **WHEN** Katie opens the door while Jay is still aboard or on the platform
- **THEN** the way stays clear and Katie continues up the stairs to Muster without waiting at either doorway
- **AND** Jay's entry into Access commits the crossing and his entry into Muster starts the encounter

### Requirement: Departure progress survives the opening handoff

The campaign SHALL commit the crossing once on entry to Upper Deck Access. Checkpoint restores and direct visits beyond the bay SHALL preserve their destination and prevent a second departure sequence.

#### Scenario: Restarting before the crossing
- **WHEN** the starting Car B checkpoint is restored before entering Upper Deck Access
- **THEN** the player can again leave the coach and follow one Katie through the pressure door

#### Scenario: Continuing after the crossing
- **WHEN** the player returns across the threshold, restores an Upper Deck Access or later save, or starts at `jump=ud_security`
- **THEN** the coach arrival and Katie's reader action do not replay and departure does not take control of Katie again

### Requirement: The shared boarding bay reads from both visits

The Platform A sign SHALL clear the structural post across its entire face. White diagonal supports SHALL join the overhead beam and wall as finished continuous members. The shared repairs SHALL preserve boarding, reader clearance and access in both episodes.

#### Scenario: Compare departures
- **WHEN** viewing the sign and ceiling from the carriage, platform and catwalk in the Episode 1 `r15a` and Episode 4 `ud_start` browser checks
- **THEN** both ends of the lettering and frame remain visible, the braces meet cleanly without intersections or gaps and the boarding route stays clear

### Requirement: Katie walks Jay to the reader

Katie SHALL walk with a matching gait and conversational pace across the bay, explaining Danny’s spare to Jay locally. She SHALL still use her own clearance when Jay overtakes her or waits aboard.

#### Scenario: Walking out of Car B
- **WHEN** following Katie from `ud_start` in the browser
- **THEN** she walks without jogging in place or sliding, finishes her directions naturally, scans the reader and leads toward Muster without another train reunion
