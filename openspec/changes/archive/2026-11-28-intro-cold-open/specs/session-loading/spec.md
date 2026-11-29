# Spec Delta

## MODIFIED Requirements

### Requirement: Staged asynchronous loading screen on session start
Selecting **Continue** or **Load game** from the title screen SHALL display a fullscreen loading screen featuring a station graphic, a progress bar, and a stage label while the session loads asynchronously. Selecting **New game** SHALL load the session the same way under the cold open, and SHALL display the loading screen only when the cold open ends or is skipped before the session is ready. Loading work SHALL yield between stages and chunks so the progress bar and UI remain responsive throughout the load.

#### Scenario: Starting a new game
- **WHEN** the player chooses a save slot and difficulty under **New game**
- **THEN** the menu closes into the cold open, and the session loads underneath it with no loading screen shown
- **AND** loading progress advances monotonically across loading stages without freezing the UI for multi-second blocks

#### Scenario: New game outlasts the cold open
- **WHEN** the cold open ends or is skipped before a new game's session is ready
- **THEN** the fullscreen loading screen appears at the current progress with a station graphic, progress bar, and stage label

#### Scenario: Continuing or loading a saved game
- **WHEN** the player chooses **Continue** or selects a save under **Load game** from the title screen
- **THEN** the loading screen appears, builds the session, restores the save state, and transitions into the restored playthrough

#### Scenario: Load failure recovery
- **WHEN** a required level asset fails to load during session startup
- **THEN** the loading screen or cold open clears cleanly, any partially allocated session resources are disposed, and a readable error is presented instead of leaving the player stuck on the loading screen

### Requirement: Seamless handoff into gameplay without an extra click gate
When session loading reaches 100%, the loading screen SHALL fade directly into gameplay without requiring an intermediate confirmation screen. On a new game the handoff into the intro SHALL come from the cold open, or from the loading screen when it is showing.

#### Scenario: New game intro handoff
- **WHEN** a new game finishes loading on a level with an intro sequence
- **THEN** the session waits until the cold open hands off, then fades directly into the on-rails intro, and mouse capture activates on the player's click once free control begins

#### Scenario: Continue or Load game handoff
- **WHEN** a saved game finishes loading from the title screen
- **THEN** the loading screen fades directly into the live scene and displays the existing click-to-continue prompt until the player clicks to capture the mouse
