# episode-progression Specification

## Purpose

How an episode ends and leads to the next: marking it finished, unlocking the next, saving the playthrough with its
loadout, and continuing into the next episode or returning to the main menu.

## Requirements

### Requirement: Finishing an episode is recorded when its credits begin

When an episode's ending opens its credits, the episode SHALL be marked completed before the first card shows.
Closing the credits early SHALL preserve the completion record. Completion tracking SHALL be independent of New Game availability.

#### Scenario: Skipping the credits

- **WHEN** the player finishes Episode 1 and presses Escape as the credits fade in
- **THEN** Episode 1 is marked completed and shows its Completed marker in New Game

#### Scenario: Starting a later episode out of order

- **WHEN** the player starts a playable episode with no earlier episodes completed
- **THEN** the completion record continues to reflect only episodes the player has finished

### Requirement: The end of an episode is autosaved with its loadout
When an episode's credits begin, the game SHALL write an end-of-episode autosave to the playthrough's slot. It SHALL
record the finished episode, the next episode to start, and the loadout: weapons held, ammo in each magazine and in
reserve, health and carried items.

#### Scenario: The autosave after Episode 1
- **WHEN** the credits begin at the end of Episode 1
- **THEN** the slot's autosave records Episode 1 as finished, Episode 2 as next, and the weapons, ammo, health and items held at the end

#### Scenario: Scratch session
- **WHEN** a scratch session finishes Episode 1
- **THEN** the autosave goes to the scratch slot only

### Requirement: The roll ends on a choice when the next episode is playable
When the credit roll after an episode ends and the next episode is playable, the game SHALL show the next episode's
number and title with **Continue** and **Main menu**, with no countdown. When the next episode is Coming soon or there
is none, the game SHALL return to the title as it does now.

#### Scenario: Episode 2 playable
- **WHEN** the roll after Episode 1 ends and Episode 2 is playable
- **THEN** "Episode 2: <title>" shows with Continue and Main menu, and nothing happens until the player chooses

#### Scenario: Episode 2 Coming soon
- **WHEN** the roll after Episode 1 ends and Episode 2 is Coming soon
- **THEN** the game returns to the title with no choice shown

#### Scenario: Escape on the credits
- **WHEN** the player closes the credits early with Escape
- **THEN** the game returns to the main menu, and the end-of-episode autosave is kept

### Requirement: Continue carries the playthrough into the next episode
Choosing **Continue** SHALL start the next episode in the same slot, at its beginning, at the playthrough's difficulty,
with the loadout from the end-of-episode autosave. Story flags SHALL NOT carry from one episode to the next. Continuing
the slot later from the title before playing on SHALL do the same.

#### Scenario: Continue
- **WHEN** the player chooses Continue after Episode 1
- **THEN** Episode 2 starts in the same slot with the weapons, ammo, health and items Episode 1 ended with

#### Scenario: Main menu, then Continue later
- **WHEN** the player chooses Main menu, then later chooses Continue on the title for that slot
- **THEN** Episode 2 starts at its beginning with the carried loadout

### Requirement: Saves record the episode and the loadout
Every save SHALL record its episode and the player's loadout (weapons, ammo in each magazine and in reserve, health,
carried items). Loading a save SHALL restore that loadout. Saves made before this change SHALL load as Episode 1 saves
with the loadout the game gives at that point today.

#### Scenario: Loading a station save
- **WHEN** the player saves with 7 rounds in the pistol and 24 in reserve, then loads that save
- **THEN** the pistol has 7 rounds loaded and 24 in reserve

#### Scenario: An old save
- **WHEN** a save made before this change is loaded
- **THEN** it loads as an Episode 1 save in the same place with the same state as before
