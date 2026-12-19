## ADDED Requirements

### Requirement: Episode session behaviour in episode session modules
Behaviour that belongs to one episode's play session (wiring a scene to audio, the HUD, the camera or input, and its
debug jumps), rather than a mechanism any episode can use, SHALL live in a session module in that episode's session
folder, plugged into the play session through a shared interface. Adding or changing a ported episode's session
behaviour SHALL NOT require editing the play session's core module.

#### Scenario: A ported scene is put back in the core module
- **WHEN** an edit makes the play session's core module import or name a session behaviour that has already been moved to an episode session module
- **THEN** a unit test fails and names the folder the code belongs in

#### Scenario: A module applies by level
- **WHEN** a level is loaded that a session module applies to, and one that it does not apply to
- **THEN** the module is wired for the first and never loaded for the second

#### Scenario: A module's hooks run and are released
- **WHEN** a session with an active module runs a frame and is then disposed
- **THEN** each hook the module provides was called at its point in the frame, and its dispose ran once

#### Scenario: Gates take the most restrictive answer
- **WHEN** one active module disallows the sidearm and another allows it
- **THEN** the sidearm is disallowed

### Requirement: Porting a scene to a session module changes nothing in play
Moving a scene's session behaviour into an episode session module SHALL NOT change how the scene looks, sounds, is
paced or plays, nor its debug jumps, saves or checkpoints.

#### Scenario: Freight Storage after the move
- **WHEN** Freight Storage is played on a scoped Episode 2 copy through the jumps `freight_entry`, `freight_dark`, `freight_booth`, `freight_open`, `freight_cover` and `josh_service`
- **THEN** each jump lands where it did, and the throws, the cutscene camera, the Stalker's sounds, the death screen and the restart behave as before (browser check: those playtest jumps in `docs/PLAYTEST.md`)

#### Scenario: The research wing's hide after the move
- **WHEN** the synthesis hide is played on a scoped Episode 2 copy from the jump `josh_breach`
- **THEN** the locked view and the breathing play as before (browser check: that playtest jump)

### Requirement: A scoped build leaves out other episodes' session modules
A build or test run scoped to one episode SHALL NOT include a session module that belongs only to another episode.

#### Scenario: An Episode 4 scope
- **WHEN** the episode world is resolved for Episode 4 alone
- **THEN** Episode 2's session modules are not among the modules it imports

## MODIFIED Requirements

### Requirement: Map of where content lives
The repository's agent guidelines SHALL map episodes, unique rooms, visits, shared locations, reusable objects, characters, creatures, sounds, set pieces, episode session modules, scene sequences and episode credits to their owning folders. The map SHALL explain how to promote a room or object on reuse.

#### Scenario: A new agent dressing a room
- **WHEN** an agent reads the guidelines before dressing R02
- **THEN** the map directs edits to the shared Commons furnishings to the location file and breakfast staging to Episode 1's room file

#### Scenario: A new agent editing credits
- **WHEN** an agent reads the guidelines before changing Episode 1's credits
- **THEN** the map points it to Episode 1's credits file

#### Scenario: A new agent wiring a scene to the session
- **WHEN** an agent reads the guidelines before connecting an Episode 2 scene to audio or the camera
- **THEN** the map points it to Episode 2's session folder, not the play session's core module
