## MODIFIED Requirements

### Requirement: Play resumes inside Car B at Departure

The first playable moment of Jay’s act after Josh returns to the building in Episode 4 SHALL put Jay inside Car B as it finishes docking at Departure. The west boarding door SHALL open automatically onto a walkable route. Only Katie shall accompany Jay. The return SHALL omit the earlier train journey, reunion dialogue and any encounter in the bay.

#### Scenario: Recognising Platform A
- **WHEN** the player reaches Jay from `road_street` or uses the `ud_start` browser check
- **THEN** Jay can look out from the amber-lit coach at Platform A and follow Katie down the steps onto the west platform

#### Scenario: Walking to the pressure door
- **WHEN** Jay in the `ud_start` browser check turns right after leaving Car B and crosses the north catwalk eastward
- **THEN** the train is on his right, ocean windows lie ahead and the Upper Deck Access pressure door is on his left
- **AND** both Jay and Katie can reach the reader without entering the track or jumping
