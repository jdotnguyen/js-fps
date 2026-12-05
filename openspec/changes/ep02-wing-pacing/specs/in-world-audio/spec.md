# Spec Delta

## ADDED Requirements

### Requirement: A scene can play sound through a wall
A sequence's sound and line steps SHALL be able to ask to be heard "through a wall": from the source's direction,
falling off with straight-line distance, with one fixed wall muffle (low-passed, quieter) that is the same for voices
and effects, in place of voice propagation and world sound occlusion. A sound within 0.6 m of the player SHALL never be
muffled.

#### Scenario: A death in the next room
- **WHEN** a scene plays a voice line and the kill's effects from the next room, both marked "through a wall"
- **THEN** the voice and the effects come from the same direction, are muffled alike, and the voice is as easy to
  hear relative to the effects as it would be in the same room

#### Scenario: Not marked
- **WHEN** a scene plays a sound or line from the next room without "through a wall"
- **THEN** it is heard as before this change
