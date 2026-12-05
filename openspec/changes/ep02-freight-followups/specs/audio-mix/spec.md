# Spec Delta

## ADDED Requirements

### Requirement: Station-wide sounds are heard at the player
A sound that stands for the whole station (a power failure, a power return, a station alarm) SHALL be declared station-wide where it is defined. A station-wide sound SHALL always play at the player at its set loudness, even when a scene or set piece gives it a position. Content SHALL NOT give a position to a station-wide sound.

#### Scenario: A power failure far from the player
- **WHEN** a scene plays a station-wide power-down while the player stands 15 m from where it names
- **THEN** it is heard at the player at its full set loudness, the same as at any other place

#### Scenario: Content gives one a position
- **WHEN** the content checks run over every sequence and set piece
- **THEN** they fail if any of them plays a station-wide sound at a position
