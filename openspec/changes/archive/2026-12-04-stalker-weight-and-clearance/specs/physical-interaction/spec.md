## ADDED Requirements

### Requirement: A creature's body pushes loose objects aside
With physical interaction on, a live hunting creature's body SHALL push loose objects and severed pieces out of its way as it moves, harder the faster it moves. The objects SHALL NOT slow, block, lift or turn the creature. Each push SHALL be heard as the object's own impact sound. With physical interaction off, the creature SHALL move as it did before.

#### Scenario: Running through spilled cargo
- **WHEN** the Stalker charges through crates and drums spilled on the floor
- **THEN** the crates and drums are shoved aside from its path and clatter, and no object stays inside its body
- **AND** the Stalker's speed and path are the same as without the objects

#### Scenario: Walking past a loose canister
- **WHEN** the prowling Stalker passes a loose canister lying in its path
- **THEN** the canister is nudged aside and rolls, more gently than when it runs

### Requirement: A creature's claw swings throw loose objects
With physical interaction on, each claw swing of a creature's flail SHALL throw the loose objects within reach of that claw, along the direction of the swing and upward, each object at most once per swing. Objects latched to a shelf SHALL be released when thrown. With physical interaction off, the flail SHALL play the same without moving any object.

#### Scenario: Clawing a stocked shelf
- **WHEN** the Stalker's flail swings its right claw across a shelf holding latched crates
- **THEN** the crates within the claw's reach are released and thrown in the direction of the swing
- **AND** the crates out of reach stay on the shelf until something else moves them
