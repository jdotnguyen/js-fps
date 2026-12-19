# upper-deck-muster-atrium Specification

## Purpose

Give Jay and Katie a continuous climb from the machinery deck to Muster Hall, where an interrupted evacuation explains the scene around the fallen watch.

## Requirements

### Requirement: Upper Deck Access leads through a residential threshold

The approach SHALL give the player a clear route from the south arrival doorway through an open pressure hatch, up one deck and left into Muster Hall. The change from cool machinery to warm crew spaces SHALL be visible before the climb.

#### Scenario: The first view through the hatch
- **WHEN** the player enters Upper Deck Access from the south on the `ud_start` playtest
- **THEN** the arrival doorway remains unobstructed and the blue machinery, open pressure frame and crew belongings frame a view of the stairs climbing to the right

#### Scenario: Following the stairs
- **WHEN** the player climbs with Katie from `ud_start`
- **THEN** amber wired glass, timber handrails and contrasting stair edges lead to a clear landing with Muster Hall to the left
- **AND** the stair and vestibule stay visible through their open boundary in either direction

### Requirement: The hall shows an interrupted evacuation

Muster Hall SHALL reveal a double-height assembly space with a mechanical roster suspended in front of an elevated glazed watch corridor. The abandoned issue counter and waiting area SHALL leave the fallen watch and the left turn to Security visible from the approach.

#### Scenario: Reaching the hall before the watch rises
- **WHEN** the player looks into Muster Hall from the top landing on `ud_start` and crosses the threshold
- **THEN** the player can distinguish the hanging roster, the depth behind the upper panes, packed bags by benches on the left and partly distributed orange lifejackets on the right
- **AND** the Security route is identifiable while its door remains locked and the lighting change still reveals the watch

#### Scenario: Looking back after the evacuation
- **WHEN** the player returns to the hall from `ud_security` after the encounter
- **THEN** the counter, suspended board, gallery and seating have finished sides and backs where visible and the upper corridor presents no accessible exit

### Requirement: The opening routes remain usable

The hall furnishings and stair finishes SHALL leave continuous walkable approaches for Jay and Katie, clear of all scripted standing and rise positions. The hall SHALL retain at least 1.2 m of clear route between door approaches, including the later return from Station Operations.

#### Scenario: Encounter positions remain reachable
- **WHEN** the opening is loaded with the Security and Operations doors locked
- **THEN** the stair connects the vestibule to the hall, Katie can reach her landing and hall positions, and every watch member has space to rise and a path to the open aisle

#### Scenario: Story doors become available
- **WHEN** each story door opens in its permitted state
- **THEN** the approaches to Security Hall and Station Operations connect to the stair entrance without crossing furniture or passing through a closed door

### Requirement: The climb looks through wired glass
The stair SHALL show a furnished, warm interior with depth behind its wired panes.

#### Scenario: Ascend from Access
- **WHEN** Jay climbs in `ud_start`
- **THEN** lamps and furniture move relative to the wire and frames and amber light falls across the climb
