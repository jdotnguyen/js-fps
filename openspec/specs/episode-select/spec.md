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
It SHALL be focusable and clickable. Choosing it SHALL play its radio call when it has one (cold-open spec), then open a
screen showing the art, the episode number, "Coming soon", its teaser line when it has one, a button that plays the call
again when it has one, and Back. It SHALL NOT start a game or open a browser dialog.

#### Scenario: Clicking Episode 2
- **WHEN** the player chooses Episode 2 while it is Coming soon
- **THEN** its radio call plays, and a screen then shows Episode 2's art under static and "Coming soon", with Replay transmission and Back
- **AND** no slot or difficulty choice shows

#### Scenario: Replaying the call
- **WHEN** the player chooses Replay transmission
- **THEN** the call plays again and the same screen follows

#### Scenario: No call
- **WHEN** the player chooses a Coming soon episode that has no radio call
- **THEN** its screen opens at once, with no button to play one

#### Scenario: Reached from a finished episode's save
- **WHEN** the player chooses Continue on an end-of-episode save whose next episode is Coming soon
- **THEN** that episode's screen opens without playing the call, and offers Play transmission when it has one

#### Scenario: No teaser written yet
- **WHEN** a Coming soon episode has no teaser
- **THEN** its screen shows no teaser line and no placeholder text

#### Scenario: Keyboard and gamepad
- **WHEN** the player moves focus down the list with the keyboard or a gamepad
- **THEN** focus reaches the Coming soon entry and a screen reader announces it as Coming soon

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

### Requirement: Every playable episode can start

Every episode with playable manifest status SHALL be selectable from New Game regardless of the profile's completion history. Choosing a playable episode SHALL open the save slot choice.

#### Scenario: Episode 2 on a fresh profile

- **WHEN** a player with a fresh profile chooses playable Episode 2 from New Game
- **THEN** the save slot choice opens without requiring Episode 1 completion

#### Scenario: Replaying a completed episode

- **WHEN** the episode list shows a completed playable episode
- **THEN** its Completed marker appears and the episode can be started again

### Requirement: The list shows the whole series
The episode list SHALL show all six episodes, whether or not they can be played yet: "Thalassa Deep", "Research Wing",
"Surface Relay", "Upper Deck", "South Line" and "Halcyon". When the list is taller than the screen it SHALL scroll, and
moving focus SHALL bring the focused entry fully into view.

#### Scenario: Opening the list
- **WHEN** the player chooses New game
- **THEN** Episodes 1 to 6 are listed in order, each with its art, number and title

#### Scenario: Reaching the last entry
- **WHEN** the player moves focus to Episode 6 with the keyboard or a gamepad on a 1280x720 screen
- **THEN** the list scrolls until Episode 6's entry is fully visible
