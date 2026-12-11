# Spec Delta

## ADDED Requirements

### Requirement: Objective markers can be switched off
The settings SHALL offer an objective markers option, on by default, that applies in every episode, takes effect at once
and persists with the other settings. When it is off, no in-world objective marker and no edge arrow SHALL show. The
objective list, the compass and the glow on the marked object SHALL stay.

#### Scenario: Turning markers off during play
- **GIVEN** an objective shows an in-world marker
- **WHEN** the player turns objective markers off in the settings and returns to the game
- **THEN** the marker and any edge arrow are gone, and the objective list, the compass marker and the object's glow remain

#### Scenario: Existing players
- **WHEN** a player with saved settings from before this option starts the game
- **THEN** objective markers are on
