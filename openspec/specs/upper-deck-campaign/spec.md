# upper-deck-campaign Specification

## Purpose

Make Episode 04 a continuous playable journey through Thalassa's Upper Deck and preserve its progress across interruptions.

## Requirements

### Requirement: Upper Deck is playable from New Game

The game SHALL offer Episode 04 from New Game with its Anvil call and a start inside Car B at Departure. Its normal route SHALL connect Upper Deck Access, Muster and Security to the residences, Laundry, Plant, Station Operations and Lift 01. Only Jay and Katie take part as the travelling team. Okafor provides remote help.

#### Scenario: Start and finish without a debug jump

- **WHEN** the player starts Upper Deck and completes the lift sequence
- **THEN** the game records Episode 04 completion and the next episode destination before playing the credits

### Requirement: Resume in the correct section

A restart or load SHALL restore the active objective, passage state and companions appropriate to the saved events without replaying earlier encounters or enabling the standalone prototype.

#### Scenario: Restore after the closure

- **WHEN** the Laundry checkpoint is loaded
- **THEN** Jay is on the Laundry side, the passage is shut and the pursuit can proceed without Katie in the room

#### Scenario: Restore on the final walk

- **WHEN** the player resumes on the railway
- **THEN** Katie accompanies Jay and the defeated pursuer stays gone

#### Scenario: No medic on the deck

- **WHEN** Jay takes fatal damage in the campaign
- **THEN** the game restarts from the latest checkpoint without asking him to wait for a field medic
