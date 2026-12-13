# upper-deck Specification

## Purpose

Defines what Jay sees and can reach in the Upper Deck’s residential rooms, Laundry and Station Operations, including how to review those spaces before the full episode opens.

## Requirements

### Requirement: The four views can be visited independently

Each Upper Deck art jump SHALL place Jay on foot at a safe approach to its subject. Review starts SHALL be debug-only and independent of the Plant Room prototype, campaign saves and episode progression.

#### Scenario: Review a room
- **WHEN** a reviewer opens `?level=upper_deck&debug&slot=scratch&jump=` with `ud_bunks`, `ud_window`, `ud_laundry` or `ud_operations`
- **THEN** Jay can walk into the scene and look around without triggering the prototype’s enemy, lines or completion flag
- **AND** the review leaves the player’s saves, unlocks and episode completion unchanged

#### Scenario: Keep the existing encounter
- **WHEN** the reviewer opens `?level=upper_deck&debug&slot=scratch&rifle` without a jump
- **THEN** Jay starts in the west stub with the original encounter, doors, supplies and restart behaviour, without any staged duplicate of Priya

### Requirement: Crew quarters show an interrupted shift

The approach to Bunk Room A SHALL frame the open lower berth and the closed bunks beyond it as in Off Duty. Jay SHALL be able to inspect the berth and return through the doorway.

#### Scenario: Walk into the room
- **WHEN** the reviewer walks from `ud_bunks` to the bedside and turns toward the lockers
- **THEN** a warm lamp lights the book, personal photographs and rumpled bedding while the television casts a cool reflection across the room
- **AND** the layers of curtains, bunk frames and furniture remain convincing from both ends of the aisle

### Requirement: The stair window looks into the Commons

From the landing Jay SHALL see the same booth reserved at breakfast in Episode 1, now occupied by Priya alone. The window and blocked lower stairs SHALL prevent entry into the Commons.

#### Scenario: Don’t Be Late
- **WHEN** the reviewer descends from `ud_window` and reaches the viewing position
- **THEN** through the high pane Jay sees Priya in profile with her left side concealed, an empty opposite cushion, one lit pendant and stripes of simulated afternoon light
- **AND** the view settles briefly, the lights dip and the booth is empty when they recover, without speech or an early transformation reveal

#### Scenario: Return to the landing
- **WHEN** Jay leaves and looks again during the same `ud_window` visit
- **THEN** the seat stays empty, movement is free and the scene beyond the glass stays complete across the width of the landing

### Requirement: Laundry rewards a second look

Laundry SHALL initially conceal Priya behind the suspended work clothes. The difference between hanging cuffs and feet resting on the wet floor SHALL be discoverable in Jay’s flashlight without an indicator.

#### Scenario: Check the gap below the rail
- **WHEN** the reviewer enters at `ud_laundry` and sweeps the light from the near sleeves to the floor
- **THEN** a pair of white shoes touches the deck under one row, while the surrounding empty uniforms hang clear of it and the dryers catch the light on the right

#### Scenario: Look along the aisle
- **WHEN** the reviewer moves sideways at `ud_laundry` and walks between the rails
- **THEN** the overlapping garments reveal depth, the shoes belong to a figure and the player can pass without walking through the machinery or meeting an invisible wall in the aisle

### Requirement: Station Operations frames the duty desk

Jay SHALL see the duty desk and illuminated station section from the Operations Lock and be able to descend to the low floor and circulate around the curved consoles. The room SHALL preserve access to its planned exits.

#### Scenario: First sight from the lock
- **WHEN** the reviewer approaches from `ud_operations`
- **THEN** the centre aisle leads to Priya’s still recognizable face behind the desk beneath the illuminated habitat diagram, with the later transformation concealed by the staging

#### Scenario: Leave the painted viewpoint
- **WHEN** the reviewer walks both sides of the console tiers at `ud_operations` and looks back
- **THEN** the stepped floor, seats, instruments and desk have depth and finished reverse sides, and clear routes reach the Muster Hall and Rail Walkway door positions
