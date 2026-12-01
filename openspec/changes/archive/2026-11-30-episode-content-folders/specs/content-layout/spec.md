# Spec Delta

## ADDED Requirements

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

### Requirement: Shared content stays shared
Content that more than one episode can use (characters, creatures, poses, motion capture, body models, items, enemies,
kills, difficulty, key bindings, speakers, UI text, scores, room foley, the modular kit, test sequences and test levels)
SHALL stay outside the episode folders. Episode-only content that a second episode starts using SHALL move to the shared
folders rather than be copied.

#### Scenario: A second episode reuses a file
- **WHEN** Episode 2 needs a dialogue file that only Episode 1 used so far
- **THEN** the file moves to the shared folder and exists once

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

## MODIFIED Requirements

### Requirement: Map of where content lives
The repository's agent guidelines SHALL include a map from each kind of work (an episode, a room, a character, a
creature, a sound, a set piece, a scene sequence, an episode's credits) to the folder that holds it.

#### Scenario: A new agent dressing a room
- **WHEN** an agent reads the guidelines before dressing R02
- **THEN** the map points it to R02's room file

#### Scenario: A new agent editing credits
- **WHEN** an agent reads the guidelines before changing Episode 1's credits
- **THEN** the map points it to Episode 1's credits file
