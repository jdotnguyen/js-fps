# content-layout Specification

## Purpose

Defines where authored game content lives and how its parts are combined, so agents working on different rooms,
characters, creatures or sounds edit different files and never keep two sources of truth for the same data.

## Requirements

### Requirement: One file per room
Each room SHALL have its own file in the level. A unique room holds its layout, props, lights, atmosphere, water, NPCs, anchors, walks, spawns and triggers. A recurring room references a shared location and holds only its local identity, placement, bindings, story changes and visit content. Doors and vents spanning rooms, start points, checkpoints and map stations SHALL remain in the level's own files outside room files.

#### Scenario: Dressing one room touches one room file
- **WHEN** an author adds a permanent prop and a light to Arrival Concourse
- **THEN** only the shared location file changes and every visit inherits both

#### Scenario: Staging one visit
- **WHEN** an author adds a local trigger to one visit to Arrival Concourse
- **THEN** the only room data file edited is that visit's file

#### Scenario: A door between two rooms
- **WHEN** an agent moves the door between R07 and R08
- **THEN** the change is in the level's doors file, and neither room file changes unless its layout changes too

### Requirement: Split level data loads as before
The game, data validator and headless test loader SHALL combine level, doors and room files with referenced locations and objects in the same way, preserving level order and the existing combined data contract. Consumers SHALL be independent of which file supplied a field. Existing standalone levels and self-contained rooms SHALL continue to load unchanged.

#### Scenario: Same level after the split
- **WHEN** an equivalent self-contained level is read from its split files
- **THEN** the combined data equals the data from its single file, field for field

#### Scenario: Validation names the file
- **WHEN** a room file names an unknown kit piece
- **THEN** the validation error names that room's file and the field's path inside it

#### Scenario: A shared reference in a split level
- **WHEN** the browser, data validator and test loader resolve the same visit
- **THEN** they agree on room order, resolved content, shell openings and local identifiers

### Requirement: Room shells are built from the layout
A room's floors, walls and ceilings SHALL be built from its layout (cells, height, finishes, glass edges and extra
pieces placed by hand) and the level's doors whenever the level loads. Built shell pieces SHALL NOT be stored in the
authored data, and no script SHALL write over authored level files.

#### Scenario: Adding a cell
- **WHEN** an agent adds a cell to a room's layout
- **THEN** the next load shows floor and ceiling in the new cell and moves the outer walls to the new edge, with no
  script to run

#### Scenario: A door removes a wall
- **WHEN** a door is placed on a room edge in the doors file
- **THEN** neither room on that edge gets a wall tile there

#### Scenario: Stairs placed by hand
- **WHEN** a room's layout lists stairs as an extra piece
- **THEN** the stairs appear exactly where the layout places them, alongside the built tiles

### Requirement: One folder per character and creature
Each named character SHALL keep its body model, its own poses, its motion profile and its motion-capture pack in a
folder of its own. Each creature SHALL keep its profile and poses in a folder of its own. Poses used by more than one
character SHALL live in shared pose files grouped by family (sitting, leaning, corpses, kills and so on).

#### Scenario: Rigging one character
- **WHEN** an agent retunes Heins's poses and motion profile
- **THEN** the only data files changed are in Heins's folder

#### Scenario: A pose name is used once
- **WHEN** two pose files define the same pose name
- **THEN** loading fails with an error naming both files

### Requirement: Sounds registered by area
Sound definitions SHALL be authored in one file per area of the game (weapons, UI, creatures, a wing of the station
and so on). One index SHALL list the area files. Sound names SHALL stay checked by the type checker, and a name defined
in two area files SHALL fail the checks.

#### Scenario: Adding a sound to an existing area
- **WHEN** an agent adds a flood sound
- **THEN** only the flood area's sound file changes

#### Scenario: Typo in a sound name
- **WHEN** code asks for a sound name that no area file defines
- **THEN** the type check fails

### Requirement: Scene-specific level behaviour in set pieces
Behaviour that belongs to one scene of a level (such as the Lab B floor breaking), rather than a mechanism any room
can use, SHALL live in a set-piece module of its own, plugged into the level through a shared interface. Adding or
changing a set piece SHALL NOT require editing the level's core code.

#### Scenario: A new set piece
- **WHEN** an agent adds a set piece for a new room
- **THEN** the change adds a set-piece module and its registration, and the level's core module is unchanged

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

### Requirement: One folder per episode
Content that only one episode uses SHALL live in that episode's own folder: its levels, scene sequences, dialogue,
cinematics, objectives, overheard conversations, cold open and credits. Each episode folder SHALL hold a manifest naming
the episode's id, number, title and starting level.

#### Scenario: Writing a scene for one episode
- **WHEN** an agent adds or edits a scene sequence or dialogue file for Episode 1
- **THEN** the change touches only files inside Episode 1's folder and any shared files the scene uses

#### Scenario: Two agents on two episodes
- **WHEN** one agent edits Episode 1's level and another edits Episode 2's dialogue
- **THEN** neither changes a file inside the other episode's folder

### Requirement: Each episode owns its levels
Every playable level SHALL live in its episode's folder. The shared levels folder SHALL hold test levels only. Later episodes SHALL use their own levels with references to common locations. Earlier episodes SHALL keep their own level files and sealed dead ends and SHALL gain no room, door or asset exclusive to a later episode.

#### Scenario: Episode 2 plays behind an Episode 1 door
- **WHEN** Episode 2 needs rooms beyond a door that Episode 1 keeps shut
- **THEN** Episode 2's level holds those rooms and references any locations both episodes visit
- **AND** Episode 1's level stays in place, keeps that door shut and gains no Episode 2 room

#### Scenario: Two episodes in one station
- **WHEN** both episodes take place in the same station
- **THEN** each episode still has its own level files in its own folder, and `src/data/levels/` gains no episode level

### Requirement: Shared content stays shared
Content used across episodes SHALL live outside episode folders, including characters, creatures, poses, motion capture, body models, items, enemies, kills, difficulty, key bindings, speakers, UI text, scores, room foley, modular kit, test sequences, test levels, locations and reusable objects. On second use, the common definition SHALL move to shared content. Episode levels and visit files SHALL stay with their owners.

#### Scenario: A second episode reuses a file
- **WHEN** Episode 2 needs a dialogue file that only Episode 1 used so far
- **THEN** the file moves to the shared folder and exists once

#### Scenario: A second episode reuses a room
- **WHEN** Episode 2 needs a room that Episode 1's level has
- **THEN** both room files reference one shared physical definition and each level retains its own events and routes

#### Scenario: A second room reuses an assembly
- **WHEN** two locations use the same assembled object
- **THEN** the common parts are defined once and each location owns its placement

### Requirement: Content ids stay unique across episodes
Level ids, sequence ids, dialogue line ids and objective ids SHALL be unique across every episode and the shared
content, and the checks SHALL fail when two files define the same id.

#### Scenario: Two episodes use one sequence id
- **WHEN** Episode 1 and Episode 2 each define a sequence named `intro`
- **THEN** the data checks fail and name both files

### Requirement: Credits authored per episode
Each episode's credits (its headline cards, credit roll sections and third-party attributions) SHALL be authored as data
in the episode's folder, not in code. Every entry in the repository's attribution record SHALL appear in at least one
episode's credits, and the checks SHALL fail when one is missing.

#### Scenario: Adding a credit
- **WHEN** an agent adds a credit to Episode 1's roll
- **THEN** the change edits only Episode 1's credits file

#### Scenario: Attribution dropped
- **WHEN** an imported asset is listed in the attribution record but in no episode's credits
- **THEN** the checks fail and name the asset

### Requirement: Moving content into episodes changes nothing in play
Moving content into episode folders SHALL NOT change any id, any loaded data or anything the player sees or hears.
Saves and developer URLs that name a level, sequence or jump SHALL keep working.

#### Scenario: Same level after the move
- **WHEN** the slice's level is read before and after the move
- **THEN** the combined level data is identical

#### Scenario: An old save
- **WHEN** a save made before the move is loaded
- **THEN** it loads into the same place with the same state

#### Scenario: Same credits after the move
- **WHEN** the slice ends and its credits roll
- **THEN** the cards, the roll, the post-credits scene and the music play exactly as before the move
