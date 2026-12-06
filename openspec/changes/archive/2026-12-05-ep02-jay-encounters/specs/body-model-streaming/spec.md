## MODIFIED Requirements

### Requirement: A streamed model is loaded while it is in range
Every other body model is streamed. It SHALL be in range while any room within two doors of the player's room places a
character or crew member using it, or has an enemy spawn point using it (its `model`, or its `look`'s model, active or
not), or while a running scene uses it. A streamed model in range SHALL be loaded, prepared, uploaded and have its shader
programs compiled during play, without a frame over 33 ms caused by that work.

#### Scenario: Walking toward Heins' room
- **WHEN** the player walks from R02 toward R03
- **THEN** Heins' model loads while the player is still two doors away, and she is visible in R03 when its door opens

#### Scenario: A scene uses a streamed model
- **WHEN** a scene starts that places a character whose room is not near the player
- **THEN** that character's model is in range for as long as the scene runs

#### Scenario: An encounter's bodies load before it starts
- **WHEN** Jay walks from the Keeper's Service Hall (`W10`) into the South Track Tunnel (`W12`) with the Track Maintenance (`W13`) workers still to come
- **THEN** the streamed models their spawn points name are loaded, and when the switchboard activates the group, each worker wears its imported body, not a procedural one
