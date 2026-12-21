# upper-deck-continuity Specification

## Purpose
Keep the return to Departure, residential search and pursuit connected across episode-owned rooms.

## Requirements

### Requirement: The route begins on Car B
After Josh’s evening, Jay’s station route SHALL begin in Car B with Katie at Departure. The full-access card SHALL remain missing until Laundry.

#### Scenario: Return to the platform
- **WHEN** Jay starts his Episode 04 route in the `ud_start` browser check
- **THEN** he can follow Katie into Muster with her existing clearance

#### Scenario: The watch rises
- **WHEN** Katie checks Ellis in Muster during the `ud_start` browser check
- **THEN** the survival objective waits until the first guard starts to rise

### Requirement: The voices follow the people

The Conservatory hail SHALL remain unanswered from Giles’s perspective. Jay SHALL witness Katie’s failed attempt to transmit. The silent sighting, local account of Priya, remote help from Okafor, Mina’s final call and in-person reunion SHALL follow their actual locations and story order.

#### Scenario: Both ends of a failed transmission
- **WHEN** comparing the `ud_quarters` browser check with the Episode 3 Conservatory bench conversation
- **THEN** both original calls play, Katie tries to answer, static cuts her off and she explains to Jay that they can hear Giles but he cannot hear them
- **AND** Giles and Okafor receive no reply in Episode 3

#### Scenario: Return from the window
- **WHEN** Jay returns to Katie after the silent sighting in the `ud_quarters_return` browser check
- **THEN** Katie notices his distress, Jay describes Priya sitting by the Commons window, acknowledges witnessing her death and explains that she was in their seat
- **AND** they can finish their account before separation on a direct route, with no hallway attack or forced camera move

#### Scenario: Separate lines of communication
- **WHEN** following `ud_release` through `ud_plant`, `ud_ring` and `ud_lock` in the browser
- **THEN** Okafor’s intercom connects after separation, Mina’s Arrival exchange and approaching threat play in order with movement available and Katie rejoins locally only after power is committed

### Requirement: Jay can follow an opening during the call
Movement SHALL continue during Mina’s call. Old checkpoints beyond Laundry SHALL keep a way forward without repeating Priya or duplicating her card.

#### Scenario: Move before the radio falls quiet
- **WHEN** a service, Operations or railway checkpoint loads
- **THEN** Jay retains progress, can reach the next objective and can finish with Katie and TAG

#### Scenario: Leave the station together
- **WHEN** Jay walks from ud_rail in the browser
- **THEN** Katie rejoins him for the lift and the TAG reply finishes before credits
