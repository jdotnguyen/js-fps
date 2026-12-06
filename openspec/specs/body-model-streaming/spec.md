# body-model-streaming Specification

## Purpose

Keeps only the body models near the player in memory: which models always stay loaded, which load and release as the
player moves through the level, and how a door covers a model that is not ready yet.

## Requirements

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

### Requirement: A streamed model is released after it leaves range
A streamed model that has been out of range for 30 seconds SHALL release its geometry and textures. A model that comes
back in range before then SHALL stay loaded. A released model that comes back in range SHALL load again as in the
requirement above. Releasing SHALL NOT remove a body that is still in the scene.

#### Scenario: Leaving the commons
- **WHEN** the player leaves R02 and R03 and stays more than two doors away for 30 seconds
- **THEN** the office crew's and Heins' textures and geometry are released

#### Scenario: Stepping back through a door
- **WHEN** the player goes one door past the range and comes back within 30 seconds
- **THEN** no model is released or loaded again

### Requirement: A session loads only what is near its start
A session's loading screen SHALL load the resident models and the streamed models in range of its start room, and
SHALL NOT wait for any other streamed model. This holds for a new game, Continue, Load game, a checkpoint restore and a
debug jump.

#### Scenario: A debug jump late in the level
- **WHEN** the game is opened with a debug jump to R11
- **THEN** the loading screen does not fetch Heins', Voss' or the office crew's models

#### Scenario: A checkpoint restore
- **WHEN** the player restarts from cp_climax
- **THEN** play resumes with the streamed models near R11 loaded and no others

### Requirement: A door holds until the rooms behind it are ready
A door that would open into a room that uses a streamed model not yet ready SHALL stay shut for the player, the squad
and scenes until every such model is ready, and SHALL then open as it would have. Holding SHALL NOT change the door's
state as saved or as scenes see it.

#### Scenario: Running ahead of a slow load
- **WHEN** the player reaches the door into R03 before Heins' model is ready
- **THEN** the door stays shut, and opens without another action once the model is ready

#### Scenario: A scene opens a held door
- **WHEN** a scene opens a door that is held
- **THEN** the scene waits at that step until the door opens, then carries on

#### Scenario: Saving while a door holds
- **WHEN** the game saves while a closed door is holding
- **THEN** the save records the door as closed

### Requirement: A holding door says it is authenticating
While a door holds, its status screens SHALL show an amber **AUTHENTICATING…** with a moving indicator in place of its
usual state, and SHALL show the usual state again once it opens.

#### Scenario: The player waits at a held door
- **WHEN** the player looks at the jamb screen of a door that is holding
- **THEN** it reads AUTHENTICATING… in amber with a moving indicator

### Requirement: A streamed model that fails to load is skipped
If a streamed model cannot be loaded, the session SHALL log a warning naming it, treat it as ready so no door holds on
it, and show the characters using it with procedural bodies.

#### Scenario: Heins' model is missing
- **WHEN** Heins' model cannot be fetched
- **THEN** a warning names it, the R03 door opens normally, and Heins appears with a procedural body
