# Spec Delta

## ADDED Requirements

### Requirement: A bookshelf can lie fallen
A `bookshelf` SHALL take a `fallen` option that lays it on its back across the floor in front of where it would stand,
its open shelves facing up, some books still caught in it and more scattered on the floor around it. A fallen bookshelf
SHALL block movement only with a low collider no higher than its lying depth, and SHALL be built from the same seed as
an upright one, so the same shelf can be placed twice, one standing and one fallen, and swapped by a story flag.

#### Scenario: Upright and fallen
- **WHEN** a room places a standing `bookshelf` hidden by a flag and a `fallen` one shown by it at the same spot
- **THEN** before the flag the shelf stands against the wall, and after it the shelf lies on the floor in front of that
  wall with books spilled round it

#### Scenario: Walking past a fallen shelf
- **WHEN** the player walks into a fallen bookshelf
- **THEN** it stops them as a low obstacle no taller than the lying shelf, and they can walk round it

### Requirement: A glass door can carry blood
A door of kit `glass_slide` SHALL take a `blood` param naming a story flag (with an optional `bloodSeed`). While the
flag is set, both glass leaves SHALL show blood smears and spatter on the glass, built from the same blood art as a
bloodied glass partition, moving with the leaves as the door opens and shuts. The blood SHALL follow the same show and
hide rules as a flag-gated room prop, including only changing while unseen when the room asks for that.

#### Scenario: Flag set
- **WHEN** the door's `blood` flag is set and the player looks at the closed door
- **THEN** both leaves are smeared with blood across their glass

#### Scenario: Door opens
- **WHEN** the bloodied door slides open
- **THEN** the blood slides with each leaf into the wall, and the doorway is clear

#### Scenario: Flag not set
- **WHEN** the flag is not set
- **THEN** the door's glass is clean
