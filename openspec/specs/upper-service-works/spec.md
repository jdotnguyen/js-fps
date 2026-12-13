# upper-service-works Specification

## Purpose

Give Jay readable routes through the Upper Deck service works while preserving Priya’s approaches, retreat paths and the quiet transition into Station Operations.

## Requirements

### Requirement: A visible choice of service lanes

U13 SHALL split into two walkable lanes separated by a glazed bulkhead. Jay SHALL be able to see the other lane and anticipate where the routes rejoin. The shortcut reader SHALL indicate access when Priya opens the way.

#### Scenario: A possible flank

- **WHEN** Jay approaches the split in the `ud_ring` browser playtest
- **THEN** he sees the far route through the glass above the petrol-green sill and can follow the deck markings along either side to the junction

#### Scenario: The shortcut opens

- **WHEN** Priya uses the card during the `ud_ring` browser playtest
- **THEN** the green reader identifies the opened way without asking Jay to reset a breaker

### Requirement: Machinery breaks up sightlines without trapping the player

U14 SHALL provide cover and more than one route around the separator drums. Jay SHALL be able to cross the machinery floor and regain sight of a door after moving past cover.

#### Scenario: Crossing the hall

- **WHEN** Jay enters from the west in the `ud_plant` browser playtest and moves across the grating
- **THEN** tall separators under an overhead hoist mask and reveal an exit as he moves, with distinct warm pools of light below the cooler upper machinery

### Requirement: The pursuit retains its working approaches

The west, north and east Plant Room doorways SHALL retain their encounter positions and usable approaches on both sides. The service routes SHALL connect their outside marks to the Washroom approach without requiring a path through the Plant Room. Campaign checkpoints and pickups SHALL remain accessible in the corresponding open-door states.

#### Scenario: Returning by a different door

- **WHEN** the three Plant Room doors are shut
- **THEN** Priya can reach every other exterior approach from each exterior mark without crossing the closed doors

#### Scenario: Crossing a single open door

- **WHEN** any one Plant Room door opens with the other two shut
- **THEN** the route through that doorway connects its exterior and interior marks to the machinery floor with clearance for the encounter

#### Scenario: Continuing from checkpoints

- **WHEN** the route ahead from each service checkpoint is open
- **THEN** Jay has a clear starting position, can reach the supplies along that route and can continue to the next room

#### Scenario: Standalone prototype

- **WHEN** the `ud_armfight` browser playtest runs through the final retreat
- **THEN** Priya can complete her circuit and leave through the Washroom while the lock remains outside the prototype route

### Requirement: The lock frames Station Operations

U15 SHALL give Jay a confined, quiet transfer space with a clear path between both pressure doors and a view into the actual dispatch room when its door opens.

#### Scenario: A pause before dispatch

- **WHEN** Jay faces east from the `ud_lock` browser playtest start
- **THEN** a cream pressure frame, intercom, gauges and warm lamp surround a clear opening onto the blue and walnut interior, and Jay can walk through without catching on the fittings
