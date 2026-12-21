# upper-deck-campaign Specification

## Purpose

Make Episode 04 a continuous playable journey through Thalassa's Upper Deck and preserve its progress across interruptions.

## Requirements

### Requirement: Upper Deck is playable from New Game

The game SHALL offer Episode 04 from New Game with its Anvil call and a playable start as Josh on 13 March. Continue from Episode 3 SHALL join Josh without Anvil. The return latch SHALL lead to Jay inside Car B at Departure on 14 March, with a single episode title at Muster. Its normal route SHALL connect Upper Deck Access, Muster and Security to the residences, Laundry, Plant, Station Operations and Lift 01. Only Jay and Katie take part as the travelling team. Okafor provides remote help.

#### Scenario: Start and finish without a debug jump

- **WHEN** the player starts Upper Deck in the New Game browser check and completes the lift sequence
- **THEN** the game records Episode 04 completion and the next episode destination before playing the credits

#### Scenario: Continue into the evening
- **WHEN** continuing from the Episode 3 roll or its end save
- **THEN** the slot, difficulty and carried loadout are preserved, prior story flags are cleared and Josh starts unarmed

#### Scenario: Leave the apartment
- **WHEN** completing the `road_street` browser check
- **THEN** the latch cuts to docking, the carried or stock loadout becomes available to Jay, and only Muster shows the title
- **AND** there is no intermediate episode completion, credit roll or unlock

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

#### Scenario: Legacy save and direct jumps
- **WHEN** a player loads an existing Upper Deck save or enters an existing station jump directly
- **THEN** the correct station section starts without playing the evening or repeating the opening

#### Scenario: Interrupted handoff
- **WHEN** the Car B visit fails to load
- **THEN** the last valid evening checkpoint remains usable for retry with the same results
