# episode-select Specification

## Purpose

The New Game episode list: which episodes it shows, how each looks, which can be started, how Coming soon entries
behave, and how finished episodes are marked.

## Requirements

### Requirement: New Game opens the episode list
Choosing **New game** on the title menu SHALL first show the episode list, in episode-number order, before the save slot
and difficulty choices. Back SHALL return to the title menu.

#### Scenario: Starting Episode 1
- **WHEN** the player chooses New game, then Episode 1, a slot and a difficulty
- **THEN** a new game of Episode 1 starts in that slot at that difficulty

#### Scenario: Backing out
- **WHEN** the player presses Back on the episode list
- **THEN** the title menu shows again

### Requirement: Each episode is a card with art
Each entry SHALL show the episode's art, its number, its title and a one-line description. The art SHALL be an image
captured from the game, not a placeholder. Focusing an entry SHALL highlight it; with reduced motion on, the highlight
SHALL NOT move or scale.

#### Scenario: The list on open
- **WHEN** the episode list opens
- **THEN** Episode 1 shows its captured art, "EPISODE 1", "Thalassa Deep" and its description

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the player moves focus between entries
- **THEN** the focused entry changes brightness or outline only

### Requirement: Card art never slows the title
Card art SHALL NOT be part of the startup bundle and SHALL load only when the episode list is first opened. An entry
whose art has not loaded or failed to load SHALL still show its text and stay usable.

#### Scenario: Art fails to load
- **WHEN** an episode's art file cannot be fetched
- **THEN** the entry shows its number, title and description on a plain card and can still be chosen

### Requirement: Coming soon entries
An episode marked Coming soon SHALL appear in the list with its art under signal static and the words "Coming soon".
It SHALL be focusable and clickable. Choosing it SHALL open a screen showing the art, the episode number, "Coming soon",
its teaser line when it has one, and Back, and SHALL NOT start a game or open a browser dialog.

#### Scenario: Clicking Episode 2
- **WHEN** the player chooses Episode 2 while it is Coming soon
- **THEN** a screen shows Episode 2's art under static and "Coming soon", with Back
- **AND** no slot or difficulty choice shows

#### Scenario: No teaser written yet
- **WHEN** a Coming soon episode has no teaser
- **THEN** its screen shows no teaser line and no placeholder text

#### Scenario: Keyboard and gamepad
- **WHEN** the player moves focus down the list with the keyboard or a gamepad
- **THEN** focus reaches the Coming soon entry and a screen reader announces it as Coming soon

### Requirement: Only unlocked episodes can start
Episode 1 SHALL always be unlocked. A playable episode that is not yet unlocked SHALL show as locked, with the words
"Finish Episode N to unlock" naming the episode before it, and choosing it SHALL start nothing.

#### Scenario: Episode 2 released but not reached
- **WHEN** Episode 2 is playable and the player has not finished Episode 1
- **THEN** Episode 2 shows as locked with "Finish Episode 1 to unlock" and cannot be started

#### Scenario: Episode 2 unlocked
- **WHEN** Episode 2 is playable and the player has finished Episode 1
- **THEN** Episode 2 can be started from the list

### Requirement: Finished episodes show a checkmark
An episode the player has finished SHALL show a checkmark and the word "Completed" on its entry. Completion SHALL be
kept apart from save slots: deleting or overwriting a slot SHALL NOT remove it. A scratch session SHALL neither read nor
write the player's completion record.

#### Scenario: After finishing Episode 1
- **WHEN** the player finishes Episode 1 and later opens New game
- **THEN** Episode 1 shows a checkmark and "Completed"

#### Scenario: Overwriting the slot
- **WHEN** the player overwrites the slot that finished Episode 1
- **THEN** Episode 1 still shows "Completed"

#### Scenario: Scratch session
- **WHEN** a session opened with `?slot=scratch` finishes Episode 1
- **THEN** the player's own completion record is unchanged

### Requirement: An episode chosen from the list starts at its beginning
Starting an episode from the list SHALL always start it at its beginning, with that episode's stock loadout (weapons,
ammo, health and carried items) and no flags from any other playthrough.

#### Scenario: Replaying Episode 1
- **WHEN** the player has finished Episode 1 and starts it again from the list
- **THEN** it starts at its opening with Episode 1's stock loadout
