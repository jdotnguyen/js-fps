# Episode selection delta

## ADDED Requirements

### Requirement: Every playable episode can start

Every episode with playable manifest status SHALL be selectable from New Game regardless of the profile's completion history. Choosing a playable episode SHALL open the save slot choice.

#### Scenario: Episode 2 on a fresh profile

- **WHEN** a player with a fresh profile chooses playable Episode 2 from New Game
- **THEN** the save slot choice opens without requiring Episode 1 completion

#### Scenario: Replaying a completed episode

- **WHEN** the episode list shows a completed playable episode
- **THEN** its Completed marker appears and the episode can be started again

## REMOVED Requirements

### Requirement: Only unlocked episodes can start

**Reason**: Manifest status determines whether an episode can start from New Game.

**Migration**: Use the playable manifest status for menu availability. Existing completion records still supply Completed markers.
