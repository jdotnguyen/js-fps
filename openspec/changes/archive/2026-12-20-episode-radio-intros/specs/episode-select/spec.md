# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
