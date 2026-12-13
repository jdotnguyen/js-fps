# ep04-residential-court Specification

## Purpose

Defines how players cross and explore the two-storey residential court and its adjoining recreation lounge on Episode 4’s Upper Deck.

## Requirements

### Requirement: A clear passage past the court

The north side of the court SHALL retain a continuous level passage between Security Hall, the existing residential entrances, the Commons stair and the manual release. Exploring the pit, gallery or lounge SHALL remain optional.

#### Scenario: Continue without exploring

- **WHEN** Jay and Katie enter from Security Hall at `ud_quarters` and follow the main route
- **THEN** they can pass the pit without a jump or detour through the lounge, Jay can reach the Commons stair and Katie can reach the release

#### Scenario: Return from the window

- **WHEN** Jay returns at `ud_quarters_return`
- **THEN** the hall locker and Washroom approach remain accessible and the existing encounter can run on the way to the release

### Requirement: Explore the court at three heights

Jay SHALL be able to walk down into the conversation pit and up to the guarded curved gallery from the same court floor, then return on foot. The cabin gallery SHALL overlook the occupied space below without giving access to adjoining rooms through the upper walls.

#### Scenario: First view from Security Hall

- **WHEN** the reviewer at `ud_quarters` reaches the opening into the court from the east
- **THEN** the sunken ochre seats, lounge windows, stair and numbered upper cabins share one view beneath a warm luminous ceiling with dark failed panels, as in C1

#### Scenario: Visit the pit and gallery

- **WHEN** Jay walks down to the tables, returns to the deck and climbs the gallery stair at `ud_quarters`
- **THEN** he can follow the railing past individually numbered doors and glazed transoms and look down on the same tables, lounge and stair as in C3
- **AND** he can walk back without jumping, falling through a seam or entering another room through the railing

### Requirement: A sheltered recreation lounge overlooking the court

The lounge SHALL open off the court through a clear doorway and show the same court through solid framed interior windows. Its relocated entrance SHALL preserve the refuge for Jay and allow Katie to visit and leave.

#### Scenario: Look through the windows from the lounge

- **WHEN** the reviewer enters U19 at `ud_quarters` and looks across the pool game from the kitchenette
- **THEN** the lit billiard shades, wood-panelled sitting corner and CRT cooking programme frame a view of the seating and gallery as in C2
- **AND** Jay can examine and replace the crew photo, toggle the TV and lamp independently and return to the court

#### Scenario: Reach the new threshold during pursuit

- **WHEN** Jay approaches the lounge entrance with a hall pursuer at `ud_quarters` or during the return encounter at `ud_quarters_return`
- **THEN** pursuit breaks off at the new entrance, the lounge stays safe and the doorway stays usable in both directions
- **AND** crossing the former entrance on the open court floor does not grant shelter
