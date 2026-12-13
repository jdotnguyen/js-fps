## MODIFIED Requirements

### Requirement: Each physics feature has its own switch
Severed debris, physical interaction and creature ragdolls SHALL each be switchable on and off independently, by a URL flag and by a stored setting, and switching one off SHALL NOT affect the others beyond the fallbacks they define. All three SHALL be on by default.

#### Scenario: New or earlier save
- **WHEN** the game starts with no stored settings, or with settings saved while physics defaulted off
- **THEN** severed debris, physical interaction and creature ragdolls are on

#### Scenario: Debris on, interaction off
- **WHEN** severed debris is switched on and physical interaction is switched off
- **THEN** severed limbs collide physically, and neither the player nor a scripted kill pushes any body

#### Scenario: A save from before ragdolls
- **WHEN** settings saved while the ragdoll switch did nothing are loaded
- **THEN** their debris and interaction switches are kept as saved, and creature ragdolls are on

## ADDED Requirements

### Requirement: Creature ragdolls
A creature a scene lets fall limp SHALL fall as jointed rigid bodies over its skeleton, from the pose and speed it had, collide with the level as the player does, and come to rest within a set time, after which its bodies SHALL be freed and its pose kept. With the ragdoll switch off, before the engine has loaded, and when a checkpoint restores it lying, it SHALL lie in a pose recorded from such a fall. A restart or teardown SHALL free its bodies whichever order things are disposed in.

#### Scenario: It comes to rest
- **WHEN** a creature ragdoll falls onto a floor
- **THEN** it comes to rest on the floor within its longest fall time, no more than claw tips and toes dipping into it, and every body it made is freed afterward

#### Scenario: Restart during a fall
- **WHEN** the physics world is reset while a ragdoll is falling
- **THEN** it stops moving the creature, which keeps its last pose, and disposing of it is safe

#### Scenario: Without ragdolls
- **WHEN** the ragdoll switch is off, or the body is restored from a checkpoint
- **THEN** the creature lies in the recorded pose
