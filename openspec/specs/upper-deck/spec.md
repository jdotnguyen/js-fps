# upper-deck Specification

## Purpose

Defines what Jay sees and can reach in the Upper Deck’s residential rooms, Laundry and Station Operations, including how to review those spaces before the full episode opens.

## Requirements

### Requirement: The four views can be visited independently
Scratch visits SHALL preserve the quiet bunks, window and Operations previews. ud_laundry SHALL enter the playable encounter and ud_armfight SHALL preserve the standalone prototype.

#### Scenario: Review a room
- **WHEN** a reviewer jumps directly to Laundry
- **THEN** the actual campaign fight runs without affecting normal saves

#### Scenario: Keep the existing encounter
- **WHEN** ud_armfight starts
- **THEN** the standalone encounter remains isolated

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
- **AND** Jay keeps ordinary movement, look and field of view while Priya remains seated indefinitely until he looks away after seeing her, without speech or an early transformation reveal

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
The illuminated habitat and duty desk SHALL lead the eye from the lock across the console tiers.

#### Scenario: First sight from the lock
- **WHEN** the reviewer enters ud_operations in the browser
- **THEN** the empty theatre, lit observation areas and returning routes are visible without a staged enemy

#### Scenario: Leave the painted viewpoint
- **WHEN** Jay walks both sides at ud_operations in the browser
- **THEN** the console tiers and both onward routes remain accessible

### Requirement: The Upper Deck has distinct landmarks
The residences SHALL use contrasting practical light, layered fabrics and personal clutter. Wet rooms SHALL use reflected light, mist and moving machinery detail. The walk and Operations SHALL reward looking away from the objective.

#### Scenario: Compare
- **WHEN** a reviewer plays ud_quarters, ud_laundry, ud_plant, ud_lock and ud_rail in the browser
- **THEN** the flashlight reveals materials, localized sound and light distinguish the rooms, and details leave the routes legible
