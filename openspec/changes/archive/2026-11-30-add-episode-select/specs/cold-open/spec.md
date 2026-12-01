# Spec Delta

## MODIFIED Requirements

### Requirement: The cold open plays on New Game only
A cold open belongs to an episode, named in that episode's data; Episode 1 has this one. It SHALL play on every new
game of its episode started from the title menu, and at no other time: not on Continue, Load game, a restart after
death, a new game of another episode, continuing into the next episode, or a developer URL that loads a session
directly.

#### Scenario: Debug jump
- **WHEN** the game opens with `?debug&jump=` or `?seq=`
- **THEN** the session loads without the cold open

#### Scenario: Continuing into the next episode
- **WHEN** the player chooses Continue at the end of Episode 1's credits
- **THEN** the next episode starts without Episode 1's cold open
