# Spec Delta

## ADDED Requirements

### Requirement: Room authors can compose corridor finishes independently

The level kit SHALL let a room author place steel ribs with angled shoulders, enamel trim, window surrounds with ventilation grilles, suspended department signs and painted lane markings independently. Each placement SHALL follow its own position, rotation and applicable dimensions in metres. The author SHALL be able to change the department label and accent finish without editing another room or relying on a particular episode, room ID or story flag.

#### Scenario: Reuse in a different bay
- **WHEN** an author places a rib and a shorter trim run in a rotated bay with a different ceiling height and omits the sign
- **THEN** the rib fits the authored span and height, the trim follows its local axis for the requested length, and no sign or other dressing appears automatically

#### Scenario: Independent signs
- **WHEN** two rooms use the same overhead sign with different department labels and finishes
- **THEN** each sign retains its own lettering and finish regardless of which room loads first

#### Scenario: Existing room without the additions
- **WHEN** a room uses the existing wall, floor, ceiling and lighting kit without opting into the new fittings
- **THEN** its original materials, geometry, light slots and collision remain unchanged

### Requirement: Corridor finishes preserve the function of their supporting surfaces

Decorative corridor finishes SHALL preserve the underlying walking surface, window visibility and acoustic treatment. Paint and applied trim SHALL add no walkable step, interaction target or additional glass pane. Projecting supports SHALL respect the room’s clear route and door openings.

#### Scenario: Line across a floor joint
- **WHEN** a player crosses a painted lane line at a join between two concrete floor cells
- **THEN** the player stays at deck height with concrete footsteps and no obstruction or prompt

#### Scenario: Sealed window with a surround
- **WHEN** a player looks and listens through the dressed office partition from `josh_spine`
- **THEN** the frame and lower grille leave the view into the office clear and the existing sealed pane still blocks passage and muffles sound
