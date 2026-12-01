# Spec Delta

## MODIFIED Requirements

### Requirement: The stinger ends the slice
When the feed cuts to static, the stinger SHALL end Episode 1 (episode-progression spec): the feed closes, Episode 1's
credits open, and the episode is recorded as finished. After the credits the game reaches the title, or the next-episode
choice when the next episode is playable.

#### Scenario: Back to the title
- **WHEN** the static ends while Episode 2 is Coming soon
- **THEN** the feed closes, Episode 1's credits roll, Episode 1 is marked completed, and the game reaches the title screen

#### Scenario: Skipped
- **WHEN** the player skips the stinger at any point
- **THEN** the feed closes and Episode 1 ends as if the stinger had finished
