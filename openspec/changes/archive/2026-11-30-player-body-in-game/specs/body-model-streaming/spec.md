# Spec Delta

## MODIFIED Requirements

### Requirement: Resident body models stay loaded for the session
The squad's bodies, every infected and creature body, the running episode's player body, and every model marked resident
SHALL be loaded and prepared before the loading screen fades out, and SHALL stay loaded until the session ends.

#### Scenario: An enemy spawns far from the start
- **WHEN** a session starts in R01 and the first rusher spawns in R13d
- **THEN** it uses the rusher model, not a procedural body, and appears without fetching its model

#### Scenario: The squad moves through the level
- **WHEN** the squad follows the player from R01a to R11
- **THEN** each squad member keeps their own body throughout

#### Scenario: The player's body far from any NPC using it
- **WHEN** an Episode 1 session plays for more than 30 seconds in rooms where no NPC uses Jay's model
- **THEN** Jay's model stays loaded and the player's body under the camera never falls back to a procedural body
