# Episode progression delta

## MODIFIED Requirements

### Requirement: Finishing an episode is recorded when its credits begin

When an episode's ending opens its credits, the episode SHALL be marked completed before the first card shows.
Closing the credits early SHALL preserve the completion record. Completion tracking SHALL be independent of New Game availability.

#### Scenario: Skipping the credits

- **WHEN** the player finishes Episode 1 and presses Escape as the credits fade in
- **THEN** Episode 1 is marked completed and shows its Completed marker in New Game

#### Scenario: Starting a later episode out of order

- **WHEN** the player starts a playable episode with no earlier episodes completed
- **THEN** the completion record continues to reflect only episodes the player has finished
