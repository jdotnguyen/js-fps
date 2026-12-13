# upper-deck-continuity Specification

## Purpose
Keep the return to Departure, residential search and pursuit connected across episode-owned rooms.

## Requirements

### Requirement: The route begins on Car B
New Game SHALL give Jay control at Departure with Katie, who uses her existing clearance. The full-access card remains missing until Operations.

#### Scenario: Return to the platform
- **WHEN** the player starts Episode 04 or restarts the initial checkpoint
- **THEN** Jay can follow Katie off the train, through the Upper Deck door and into Muster without an earlier save

### Requirement: The voices follow the people
The episode SHALL preserve the unanswered Conservatory hail, silent sighting, intercom-only guidance and exact overlap with Arrival. Personal dialogue must leave space for the player to move.

#### Scenario: Return from the window
- **WHEN** Jay comes back to Katie after the booth goes dark in ud_quarters
- **THEN** he can tell her who he saw before the attack, and the pair can still work the two releases

### Requirement: Jay can follow an opening during the call
The campaign SHALL make the way through Service Works usable while Mina speaks. Restarting the pursuit must leave a usable route and never duplicate the card.

#### Scenario: Move before the radio falls quiet
- **WHEN** Priya retreats and the call starts in ud_plant
- **THEN** Jay can move through the newly available shortcut without waiting on the voice queue or resetting a breaker

#### Scenario: Leave the station together
- **WHEN** Jay uses the recovered card and calls the lift in ud_rail
- **THEN** Katie accompanies Jay, the surface answer finishes, and the episode hands off to its credits once
