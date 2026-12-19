## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Hallway signs and keepsakes are inviting

The backlit side plates, lamps and high directional signs SHALL align with their frames and clear the surrounding trim. Optional local conversations SHALL let Jay and Katie tease each other naturally, and Katie SHALL give clear stair directions consistent with the key search.

#### Scenario: Look both ways
- **WHEN** walking the hall from both ends at `ud_quarters` in the browser
- **THEN** the full Bunk A, Bunk B, Washroom and K. Heins plates, their lights and the overhead directions are legible without overlap or clipping

#### Scenario: A moment between friends
- **WHEN** examining the ship and book with Katie nearby and approaching the stairs before or after taking the key at `ud_quarters` in the browser
- **THEN** the mast joke, admission about sleep and page-count teasing sound conversational, the stair direction carries clearly and no line asks Jay to repeat an already completed errand

## REMOVED Requirements

### Requirement: The first attack follows the account

**Reason**: The revised route leaves the hallway free of Priya and reserves her only attack for Laundry.
**Migration**: Keep the silent booth, return changes, Jay’s account and the existing keyed passage. A saved sighting never triggers a hallway attack.
