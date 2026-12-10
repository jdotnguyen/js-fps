# Spec Delta

## ADDED Requirements

### Requirement: The player sees Flight 8B fall
When Flight 8B shears loose, play SHALL turn the player's view onto the flight for the fall and hand control back
afterwards, whether the player stops on the Deck 9 landing or keeps sprinting. The falling span and the Stalker SHALL be
lit by sparks against the dark shaft on every quality tier, and a moment of near-silence SHALL follow before Giles
speaks.

#### Scenario: Stopping on the landing
- **WHEN** the player reaches Deck 9 and stops on the landing as Flight 8B shears
- **THEN** the view turns onto the flight, the spark-lit span and the Stalker are seen to fall, control returns, and near-silence follows before Giles speaks

#### Scenario: Sprinting on
- **WHEN** the player is still sprinting when they reach Deck 9
- **THEN** the span is seen to fall from the landing, not through the vestibule doorway

#### Scenario: Reduced flashing
- **WHEN** Flight 8B falls with `reducedFlashing` on
- **THEN** the same shot plays with the light ramping smoothly and no strobing

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player on the Deck 9 landing in the post-collapse state, with Flight 8B
gone, the lower decks dark and the vestibule door ahead.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** the player stands on the Deck 9 landing at `cp_stairwell_top`, the chase is in `collapsed`, and the vestibule door is reachable
