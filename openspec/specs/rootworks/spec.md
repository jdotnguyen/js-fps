# rootworks Specification

## Purpose

Defines Okafor’s solo route beneath the Episode 03 garden and the sound-driven hunt that ends at the oxygen room.

## Requirements

### Requirement: A continuous descent below the roots

The player SHALL descend on foot after cutting the grow lights, cross a walkable maintenance level beneath the nursery and ascend to the reunion airlock. A standing route SHALL connect all required interactions. Low shortcuts SHALL be optional. Neither the service gallery nor the upper perimeter SHALL bypass the hunt.

#### Scenario: Taking either route
- **WHEN** Okafor reaches the root basin
- **THEN** both the shallow irrigation trench and raised grate lead around the roots to filtration and the oxygen room, with no jump, prone action or mandatory crawl
- **AND** the escape stairs remain sealed until the blast

#### Scenario: Looking back from the stairs
- **WHEN** the player descends from `conservatory_dark` and turns back
- **THEN** emergency light catches the yellow rail, falling water and roots through the planting collar, with footsteps crossing overhead and the cold pump aisle below (browser check against plates 03 and 04)

### Requirement: One hunter follows through connected spaces

The same blind Stalker SHALL follow the garden’s hearing, warning, memory, difficulty and contact rules below. It SHALL have a traversable approach from above and a route around every low shelter. The floor between decks and solid partitions SHALL block contact. Neither crossing a room boundary nor hiding silently SHALL reveal the player’s position.

#### Scenario: Directly overhead
- **WHEN** the creature and player occupy matching horizontal coordinates on separate floors
- **THEN** neither a catch nor a search on the wrong floor occurs through the slab

#### Scenario: A slow or fast descent
- **WHEN** the player stops on the stairs or rushes to filtration from `conservatory_dark`
- **THEN** one creature moves by a continuous route, with no visible relocation, duplicate, or prolonged empty crossing after waiting out the garden patrol (browser check)

### Requirement: The pumps mask movement only while running

Running pumps SHALL shorten the range of player noise in their bay. As they coast to a stop the masking SHALL end with the audible machinery. Silence alone SHALL never alert the Stalker. A brush against a loose fitting SHALL make a local sound once per disturbance. Story, Standard and Survival SHALL each remain passable while the pumps are silent.

#### Scenario: A step either side of shutdown
- **WHEN** the same step is taken at a distance between its masked and unmasked hearing ranges
- **THEN** only the step after shutdown is heard, with no retrospective alert for past steps

#### Scenario: Still beside the filters
- **WHEN** the player waits in `rootworks` through the shutdown
- **THEN** the pump motors wind down in sequence, exposed drips and breathing become locatable, and the player can also read the change from the equipment with sound muted (browser check)

### Requirement: The low route provides concealment and a way out

Okafor SHALL be able to crouch under a filter bank, see through the gap and leave at either end. The creature SHALL respond to a nearby sound by investigating a reachable opening, without reaching through steel, entering insufficient clearance, or camping both exits. Remaining still through the investigation SHALL be viable.

#### Scenario: When the pumps stop
- **WHEN** a noise draws the creature to the occupied filter from `rootworks_filter` and Okafor falls silent
- **THEN** the player retains control as its feet, hand and lowered head pass the gap and it listens, loses interest and leaves (browser check against plate 05)

#### Scenario: Declining shelter
- **WHEN** the player takes the standing bypass without entering the filter
- **THEN** the encounter continues without waiting for the hiding scene or granting immunity

### Requirement: Opening the oxygen valve commits the player to a crossing

The valve SHALL attract the creature to the vessel. Okafor SHALL have a clear opportunity to leave by cover. The Stalker SHALL still respond to audible movement and catch on unobstructed contact off the pad. After a diversion it SHALL return to the open vessel. Waiting in cover SHALL always allow another opportunity without reopening the valve.

#### Scenario: Crossing too loudly
- **WHEN** the player makes a detectable noise on the way to the breaker
- **THEN** the Stalker can turn off its approach and pursue the noise under the hunt rules, and the breaker cannot finish the encounter while it is away

#### Scenario: Reaching cover
- **WHEN** the player opens the valve from `conservatory_tank` and watches the approaching creature
- **THEN** the red beacon, green vessel, exposed crossing, side entrance and protected lever are legible and a careful escape is achievable without a guaranteed safe sprint (browser check against plate 06)

### Requirement: The breaker opens the escape route once

Only a throw while the creature attacks the open vessel SHALL cause the blast. The player at the protected lever SHALL be safe from the blast. The scorched creature SHALL fall, stay visible while observed and disappear only after the player has lost sight on leaving. The fire SHALL remain local, the grow lights off and the escape stairs open.

#### Scenario: Early or repeated throw
- **WHEN** the lever is tried before opening the valve, while the creature is away, or again after success
- **THEN** no extra blast, unlock or save occurs and an early attempt does not prevent later success

#### Scenario: Apparent death
- **WHEN** the player finishes from `conservatory_tank` with physics on or off
- **THEN** the creature burns, runs and falls in view from cover, lies clear of the short escape route and leaves no visible pop as Okafor climbs to the airlock (browser check)
- **AND** no live hunter follows into Signals

### Requirement: Safe restarts below the garden

The `rootworks` and `rootworks_filter` starts SHALL restore the basin before pump shutdown and the filtration approach with pumps silent respectively. Death and load SHALL return to the latest reached checkpoint with the correct pump sound, routes, hunter and task, Giles absent and the radio off.

#### Scenario: Second attempt
- **WHEN** the player dies after the valve opens or loads the tank checkpoint
- **THEN** the valve is shut, the fire cold, the hunter alive at a safe approach, the pumps silent and the lever unable to finish the encounter

#### Scenario: Returning after the blast
- **WHEN** the player restores `cp_conservatory_clear`
- **THEN** the fire and fallen creature are present, the hunt stays over and only the reunion lies ahead before Signals
