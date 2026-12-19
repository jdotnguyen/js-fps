# crew-quarters Specification

## Purpose

Defines the stretch of Episode 4 where Jay explores the residential wing with Katie, returns from the Commons window and helps her open the way to Laundry.

## Requirements

### Requirement: A direct route through Crew Quarters
Jay SHALL be able to obtain the maintenance key directly from Bunk B before or after the window, with Katie accompanying searches. The key and sighting SHALL permit one use at the passage.

#### Scenario: Try the passage early
- **WHEN** Jay skips all optional clues and tries the passage with either prerequisite missing
- **THEN** he learns what remains and can complete it without a timed hold or waiting for a companion animation

#### Scenario: Skip every side room
- **WHEN** Jay skips all bunks
- **THEN** the locked door identifies the key search

#### Scenario: Katie leads through the hall
- **WHEN** Jay explores at ud_quarters in the browser
- **THEN** Katie accompanies his search, leaves the maintenance notice and Washroom lane clear and regroups at the passage

#### Scenario: Search by clue
- **WHEN** Jay has neither the key nor the sighting
- **THEN** the window has a marker and the key objective gives directions only during a requested navigation pulse

### Requirement: Residential rooms respond to the player
Jay SHALL be able to draw bunk and shower curtains, operate individual lockers and bedside drawers, switch reading lamps and turn the television off and back on. Each control SHALL affect its own visible or audible source.

#### Scenario: Check the bunks
- **WHEN** the reviewer at `ud_quarters` opens a curtain hiding an infected occupant, searches a supply drawer and revisits both
- **THEN** the occupant is revealed once, collected supplies remain taken and nearby closed storage stays closed

#### Scenario: Follow the movement
- **WHEN** Jay investigates the shower curtains at `ud_quarters`
- **THEN** he can discover the service entrance and hear movement behind it but cannot bypass the passage through the Washroom

### Requirement: The crew’s belongings are optional
Jay SHALL be able to examine personal objects in his and Priya’s bunk rooms, Katie’s cabin and the safe recreation lounge. Katie SHALL be able to investigate nearby and respond to selected objects. No collectible meter or set reward SHALL appear.

#### Scenario: Spend time in the lounge
- **WHEN** Jay inspects a crew photograph in the lounge at `ud_quarters`
- **THEN** he can rotate it and put it back without an attack in the lounge, and Katie can rejoin him when he leaves

#### Scenario: Hear a comment once
- **WHEN** Jay examines the same commented object twice with Katie nearby
- **THEN** she can respond once, without repeating the exchange or preventing Jay from moving on

### Requirement: The return walk reflects the earlier visit
The unseen change SHALL affect the curtain, lamp and locker once, with a sound near the Washroom and no Priya attack.

#### Scenario: An interrupted routine
- **WHEN** Jay returns at ud_quarters_return in the browser
- **THEN** the booth stays empty, Jay can tell Katie, and taken supplies remain taken

#### Scenario: No searches
- **WHEN** Jay goes straight to the stairs
- **THEN** a changed locker is visible even without opening curtains

### Requirement: The next bulkhead separates the pair

The Laundry bulkhead SHALL close only after Jay clears it with Katie on the passage side. The failure SHALL be audible and visible. Jay and Katie SHALL agree through the sealed door to meet in Operations via Katie’s detour through Muster. She SHALL remain separated. Okafor’s first opportunity to help SHALL be over the Laundry intercom after the relay handoff.

#### Scenario: Stop in the threshold
- **WHEN** Jay waits or backs up in the Laundry doorway at `ud_release` in the browser
- **THEN** the door waits until he is clear, then separates them without trapping either actor
- **AND** a slam, physical jolt, pounding and failed mechanism draw attention even while facing away, followed by Jay calling out and Katie answering audibly through steel

#### Scenario: Sprint ahead
- **WHEN** Jay goes straight to the racks from `ud_release` in the browser
- **THEN** the exchange survives the change of room, stays intelligible without a functioning radio and gives the destination before the next conversation
- **AND** Jay keeps movement and weapons and an already completed farewell stays complete after restore

### Requirement: Checkpoint recovery respects the route
Restores SHALL preserve the key, supplies, open passage and separation as earned.

#### Scenario: Resume before latching
- **WHEN** Jay resumes after opening or crossing
- **THEN** he can continue on the correct side with no repeated requirement or duplicate companion

#### Scenario: Resume after separation
- **WHEN** Jay resumes in Laundry
- **THEN** Katie stays behind the sealed door

### Requirement: The key pays off twice
Marked optional storage SHALL provide one-time supplies with the key. Ordinary infected SHALL threaten searches while the lounge remains safe.

#### Scenario: Search
- **WHEN** Jay checks the bunks, showers and lounge from ud_quarters in the browser
- **THEN** there is an occupied curtain, a threat in Bunk B and two in the Washroom, with a safe opportunity for recovery

### Requirement: Hallway signs and keepsakes are inviting

The backlit side plates, lamps and high directional signs SHALL align with their frames and clear the surrounding trim. Optional local conversations SHALL let Jay and Katie tease each other naturally, and Katie SHALL give clear stair directions consistent with the key search.

#### Scenario: Look both ways
- **WHEN** walking the hall from both ends at `ud_quarters` in the browser
- **THEN** the full Bunk A, Bunk B, Washroom and K. Heins plates, their lights and the overhead directions are legible without overlap or clipping

#### Scenario: A moment between friends
- **WHEN** examining the ship and book with Katie nearby and approaching the stairs before or after taking the key at `ud_quarters` in the browser
- **THEN** the mast joke, admission about sleep and page-count teasing sound conversational, the stair direction carries clearly and no line asks Jay to repeat an already completed errand
