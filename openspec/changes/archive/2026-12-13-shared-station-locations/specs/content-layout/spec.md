# Spec Delta

## MODIFIED Requirements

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

### Requirement: Map of where content lives
The repository's agent guidelines SHALL map episodes, unique rooms, visits, shared locations, reusable objects, characters, creatures, sounds, set pieces, scene sequences and episode credits to their owning folders. The map SHALL explain how to promote a room or object on reuse.

#### Scenario: A new agent dressing a room
- **WHEN** an agent reads the guidelines before dressing R02
- **THEN** the map directs edits to the shared Commons furnishings to the location file and breakfast staging to Episode 1's room file

#### Scenario: A new agent editing credits
- **WHEN** an agent reads the guidelines before changing Episode 1's credits
- **THEN** the map points it to Episode 1's credits file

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
