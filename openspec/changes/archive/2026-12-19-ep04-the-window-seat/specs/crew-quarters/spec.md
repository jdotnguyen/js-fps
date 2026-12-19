## MODIFIED Requirements

### Requirement: A direct route through Crew Quarters
Jay SHALL be able to reach the Commons landing, return to Katie and enter Laundry without searching any berth, operating electrical panels or collecting items. The two-person manual release SHALL be the only required mechanism in this stretch.

#### Scenario: Skip every side room
- **WHEN** a player starting at `ud_quarters` follows only the route guidance
- **THEN** the hail, window sighting, first attack, joint release and separation can occur in order with no discovery quota, breaker objective or waiting for an exploration timer

#### Scenario: Try the passage early
- **WHEN** Jay approaches the jammed passage before the landing
- **THEN** he learns where to check for another way through and can return to the manual release after the first encounter without restarting

#### Scenario: Katie leads through the hall
- **WHEN** Jay walks from Security and searches adjacent rooms at `ud_quarters`
- **THEN** no automatic hallway pursuer appears and Katie stays close enough for keepsake conversations without running to the far door between rooms
- **AND** she leads independently to the passage once she assigns the stair search and rejoins Jay for his account

## ADDED Requirements

### Requirement: The first attack follows the account
Jay and Katie SHALL finish their account before a directional warning, Priya's entrance and their reactions. Priya SHALL remain silent.

#### Scenario: Return to the hall
- **WHEN** Jay returns upstairs in `ud_quarters_return`
- **THEN** Katie stays with him, a sound draws attention to the Washroom and the pair react to the transformed Priya before resuming the release
