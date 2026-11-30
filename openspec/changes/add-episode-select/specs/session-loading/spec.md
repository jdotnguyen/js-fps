# Spec Delta

## MODIFIED Requirements

### Requirement: Staged asynchronous loading screen on session start
Selecting **Continue** or **Load game** from the title screen SHALL display a fullscreen loading screen featuring a station graphic, a progress bar, and a stage label while the session loads asynchronously. Selecting **New game** SHALL load the chosen episode's session the same way, under the cold open when that episode has one, and SHALL display the loading screen only when the cold open ends or is skipped before the session is ready. A new game of an episode without a cold open SHALL show the loading screen. Loading work SHALL yield between stages and chunks so the progress bar and UI remain responsive throughout the load.

#### Scenario: Starting a new game
- **WHEN** the player chooses Episode 1, a save slot and a difficulty under **New game**
- **THEN** the menu closes into the cold open, and the session loads underneath it with no loading screen shown
- **AND** loading progress advances monotonically across loading stages without freezing the UI for multi-second blocks

#### Scenario: Starting an episode without a cold open
- **WHEN** the player starts a new game of an episode that has no cold open
- **THEN** the loading screen shows until the session is ready, and the episode then starts

#### Scenario: New game outlasts the cold open
- **WHEN** the cold open ends or is skipped before a new game's session is ready
- **THEN** the fullscreen loading screen appears at the current progress with a station graphic, progress bar, and stage label

#### Scenario: Continuing or loading a saved game
- **WHEN** the player chooses **Continue** or selects a save under **Load game** from the title screen
- **THEN** the loading screen appears, builds the session, restores the save state, and transitions into the restored playthrough

#### Scenario: Load failure recovery
- **WHEN** a required level asset fails to load during session startup
- **THEN** the loading screen or cold open clears cleanly, any partially allocated session resources are disposed, and a readable error is presented instead of leaving the player stuck on the loading screen
