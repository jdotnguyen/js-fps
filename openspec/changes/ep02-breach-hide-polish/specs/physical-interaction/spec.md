# Spec Delta

## ADDED Requirements

### Requirement: A scene can throw, tip or roll a named prop
A sequence step SHALL be able to throw, tip or roll a named movable prop (such as a cart) from a given direction with
an authored strength. With physical interaction on, the prop SHALL move as a physical body and come to rest where it
lands. With every physics feature off, it SHALL play a scripted tumble to an authored resting pose.

#### Scenario: Physics on
- **WHEN** a scene throws a cart sideways with physical interaction on
- **THEN** the cart is knocked over, tumbles and rolls, and settles where physics leaves it

#### Scenario: Physics off
- **WHEN** the same step runs with every physics feature off
- **THEN** the cart tips and rolls along a scripted path to its authored resting pose

### Requirement: A thrown prop is placed silently on skip or load
A skipped scene or a restored checkpoint SHALL place a prop a scene throws at its resting pose, with no motion and no
sound. A scene SHALL never throw a prop while it overlaps the player.

#### Scenario: After a load
- **WHEN** a checkpoint after the throw is loaded
- **THEN** the cart is already lying at its resting pose and makes no sound

#### Scenario: The player beside the cart
- **WHEN** a throw step runs while the player stands overlapping the cart
- **THEN** the cart is not thrown, and the scene carries on
