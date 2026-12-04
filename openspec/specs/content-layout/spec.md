# content-layout Specification

## Purpose

Defines where authored game content lives and how its parts are combined, so agents working on different rooms,
characters, creatures or sounds edit different files and never keep two sources of truth for the same data.

## Requirements

### Requirement: One file per room
Each room of a level SHALL be authored in a file of its own, holding everything about that room: its layout, props,
lights, atmosphere, water, NPCs, anchors, walks, spawns and triggers. Data that spans rooms (doors, vents) and data
about the whole level (start points, checkpoints, map stations) SHALL live in the level's own files, not in a room file.

#### Scenario: Dressing one room touches one room file
- **WHEN** an agent adds a prop and a light to room R16b
- **THEN** the only level data file changed is R16b's room file

#### Scenario: A door between two rooms
- **WHEN** an agent moves the door between R07 and R08
- **THEN** the change is in the level's doors file, and neither room file changes unless its layout changes too

### Requirement: Split level data loads as before
Loading a level SHALL combine its level, doors and room files into the same level data the single level file gave.
The game, the data validator and the headless test loader SHALL all read a level through that combination, and none of
them SHALL depend on which file a field came from.

#### Scenario: Same level after the split
- **WHEN** slice01 is loaded from its split files right after the migration
- **THEN** the combined data equals the data from the old `slice01.json`, field for field

#### Scenario: Validation names the file
- **WHEN** a room file names an unknown kit piece
- **THEN** the validation error names that room's file and the field's path inside it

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
The repository's agent guidelines SHALL include a map from each kind of work (an episode, a room, a character, a
creature, a sound, a set piece, a scene sequence, an episode's credits) to the folder that holds it.

#### Scenario: A new agent dressing a room
- **WHEN** an agent reads the guidelines before dressing R02
- **THEN** the map points it to R02's room file

#### Scenario: A new agent editing credits
- **WHEN** an agent reads the guidelines before changing Episode 1's credits
- **THEN** the map points it to Episode 1's credits file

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
Every level an episode plays SHALL live in that episode's folder; no level SHALL be shared between episodes or moved
to the shared levels folder, which holds test levels only. A later episode playing where an earlier one was built SHALL
build its own level, copying the rooms it needs. The earlier episode's level SHALL stay where it is, keep its way into
the new place shut as a dead end, and gain no room, door or asset only the later episode uses (user, 2026-12-03).

#### Scenario: Episode 2 plays behind an Episode 1 door
- **WHEN** Episode 2 needs rooms beyond a door that Episode 1 keeps shut
- **THEN** those rooms, and a copy of any Episode 1 room Episode 2 also plays in, go in a level inside Episode 2's folder
- **AND** Episode 1's level is not moved, keeps that door shut, and gains no Episode 2 room

#### Scenario: Two episodes in one station
- **WHEN** both episodes take place in the same station
- **THEN** each episode still has its own level files in its own folder, and `src/data/levels/` gains no episode level

### Requirement: Shared content stays shared
Content that more than one episode can use (characters, creatures, poses, motion capture, body models, items, enemies,
kills, difficulty, key bindings, speakers, UI text, scores, room foley, the modular kit, test sequences and test levels)
SHALL stay outside the episode folders. Episode-only content that a second episode starts using SHALL move to the shared
folders rather than be copied, except levels and their rooms (see "Each episode owns its levels").

#### Scenario: A second episode reuses a file
- **WHEN** Episode 2 needs a dialogue file that only Episode 1 used so far
- **THEN** the file moves to the shared folder and exists once

#### Scenario: A second episode reuses a room
- **WHEN** Episode 2 needs a room that Episode 1's level has
- **THEN** Episode 2's level gets its own copy of that room, and Episode 1's level stays in Episode 1's folder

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
