# Spec Delta

## MODIFIED Requirements

### Requirement: Seamless handoff into gameplay without an extra click gate
When session loading reaches 100%, the loading screen SHALL fade directly into gameplay without requiring an intermediate confirmation screen. On a new game the handoff into the episode's opening, its intro or its opening cinematic, SHALL come from the cold open, or from the loading screen when it is showing. After an opening cinematic, play SHALL fade in from black with no loading screen.

#### Scenario: New game intro handoff
- **WHEN** a new game finishes loading on a level with an intro sequence
- **THEN** the session waits until the cold open hands off, then fades directly into the on-rails intro, and mouse capture activates on the player's click once free control begins

#### Scenario: New game opening cinematic handoff
- **WHEN** a new game of an episode with an opening cinematic finishes loading
- **THEN** the session waits paused until the cold open hands off, the opening cinematic plays, and play then fades in from black with mouse capture activating on the player's click

#### Scenario: Continue or Load game handoff
- **WHEN** a saved game finishes loading from the title screen
- **THEN** the loading screen fades directly into the live scene and displays the existing click-to-continue prompt until the player clicks to capture the mouse

## ADDED Requirements

### Requirement: An opening cinematic is prepared as a loading stage
A new game of an episode with an opening cinematic SHALL load that cinematic's assets and compile its shader programs as
a stage of the session load, counted in the progress bar. Its shader programs SHALL count as warmed for the rule that no
program is first compiled during play.

#### Scenario: Progress includes the cinematic
- **WHEN** a new game of Episode 2 loads behind the loading screen
- **THEN** the progress bar shows a stage for the opening cinematic before it reaches 100%
