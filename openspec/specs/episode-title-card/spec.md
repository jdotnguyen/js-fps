# episode-title-card Specification

## Purpose

Each episode's title card: what it shows, when in the episode it appears, how it avoids combat, and how it plays only
once per playthrough of the episode.

## Requirements

### Requirement: Each episode shows its title card
Each episode SHALL show a title card with its number and title ("EPISODE 1" over "THALASSA DEEP"), fading in, holding
and fading out. The text SHALL come from the episode's own data. The card MAY appear over live play rather than on black.

#### Scenario: Episode 1
- **WHEN** Episode 1 reaches its title card
- **THEN** "EPISODE 1" and "THALASSA DEEP" fade in, hold and fade out

### Requirement: The card plays at a calm moment its episode chooses
Each playable episode's sequences SHALL place its title card exactly once, at a moment with no fighting. The checks
SHALL fail when a playable episode places it zero times or more than once. Episode 1's card SHALL show as the player
gets control after the intro's last opening credit.

#### Scenario: Episode 1's placement
- **WHEN** the intro's last opening credit has faded and the player has control
- **THEN** Episode 1's title card shows

#### Scenario: Missing card
- **WHEN** a playable episode's sequences never place its title card
- **THEN** the data checks fail and name the episode

### Requirement: The card waits out combat
If hostile enemies are active when the card is due, it SHALL wait until none are, and then show. It SHALL NOT show while
the player is in a fight.

#### Scenario: Due during a fight
- **WHEN** the card is due while hostile enemies are active
- **THEN** it shows only after the last of them is no longer active

### Requirement: The card plays once per playthrough of the episode
The card SHALL play the first time a playthrough reaches it. Loading a save, restarting from a checkpoint or skipping a
scene SHALL NOT play it again once it has played. Skipping the scene that places the card before it has played SHALL
still show it.

#### Scenario: Restart after death
- **WHEN** the player dies after the card played and restarts from a checkpoint
- **THEN** the card does not show again

#### Scenario: Skipping the intro
- **WHEN** the player skips the intro before the card has played
- **THEN** the card shows once the player has control
