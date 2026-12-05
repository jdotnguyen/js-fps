# Spec Delta

## ADDED Requirements

### Requirement: An invisible wall can stop only the player
An `invisible_wall` SHALL be able to block the player only, letting NPCs and creatures pass through it. It SHALL have no
mesh in either mode, and a wall that is not player-only SHALL block everything as before.

#### Scenario: A guard and the player at a player-only wall
- **WHEN** an NPC walks through a player-only invisible wall and the player follows
- **THEN** the NPC passes and the player is stopped

#### Scenario: An ordinary invisible wall
- **WHEN** a wall without the player-only setting stands in a doorway
- **THEN** it stops the player and NPCs alike

### Requirement: A door a scene locks declares who may unlock it
Every door that any sequence sets to `locked` SHALL declare who may unlock it. A door the player is meant to unlock
SHALL say so explicitly; any other door SHALL be unlockable only by a scene and SHALL offer the player no unlock prompt.
The content tests SHALL fail on a door a sequence locks that declares neither, naming the door and the sequence.

#### Scenario: A hiding scene's door
- **WHEN** a scene locks a glass door behind the player and the player presses the interact key at it
- **THEN** the door offers no unlock and stays locked until the scene changes it

#### Scenario: An undeclared door
- **WHEN** a sequence locks a door whose data does not say who may unlock it
- **THEN** the content tests fail and name the door and the sequence
