## MODIFIED Requirements

### Requirement: Arrival Concourse clean grand terminal finish and architectural dressing
`R16b` ("Arrival Concourse") SHALL use a clean `cleanSlate` architectural wall and pillar finish matching `R15a` (with no raw weathered concrete on walls, `concourse_pillar` shafts, or `concourse_truss` webs). It SHALL be dressed as a grand deep-sea transit terminal hall with overhead `concourse_truss` ceiling beams spanning the `8.0 m` volume, a focal west-wall `concourse_monument_sign` (`THALASSA TRANSIT TERMINAL // ARRIVAL CONCOURSE`) directly down the central sightline from `R16a`, labeled `checkin_booth` enclosures with interior teller workstations, wayfinding `transit_sign` plaques, perimeter `concourse_bench` seating, `stanchion_barrier` check-in queue runs, and uncollided `luggage_cluster` storytelling props. Placed props SHALL keep the central east-west aisle (`z = 36`) and the south path to `D_R16b_R16c` unobstructed. `R16c` ("Arrival Dispatch") SHALL have a dispatcher’s console, route diagram and analog instruments against the outer wall, with a clear doorway and aisle.

#### Scenario: Viewing the Arrival Concourse from R16a
- **WHEN** Jay looks west from Train Car B or the `R16a` platform across the stairs into `R16b`
- **THEN** he sees clean `cleanSlate` walls and full-height fluted pillars framed by overhead structural ceiling trusses, the focal `THALASSA TRANSIT TERMINAL` monument sign on the far west wall, illuminated check-in booths with queue stanchions, waiting benches, and abandoned passenger luggage along the margins

#### Scenario: Walking the Arrival Concourse central aisle
- **WHEN** a player capsule walks west from the east stair landing (`x = 76, z = 36`) down the central aisle toward the west focal wall
- **THEN** it completes the walk smoothly past the pillar colonnade and check-in bays without colliding with benches, stanchions, or luggage

#### Scenario: Inspecting dispatch
- **WHEN** the player uses `jump=r16b` and enters dispatch through the south doorway
- **THEN** the rail control instruments stand opposite the door with room to cross to both sides

## ADDED Requirements

### Requirement: Railway architecture across the crossing

Episode 1 SHALL link departure and arrival through paired canopies, railway clocks and coloured guide stripes. The enclosed tunnel SHALL carry the railway trim through the crossing. Arrival architecture SHALL preserve the blackout and camera views.

#### Scenario: Departure
- **WHEN** the player uses `jump=r15a`
- **THEN** the platform clock marks the boarding area and a framed upper deck entrance remains locked beyond the catwalk

#### Scenario: Crossing and arrival
- **WHEN** the player follows `jump=transit_ride` through the tunnel to arrival
- **THEN** tunnel trim moves with the walls and the hall opens out to a vault and clock beyond the platform without blocking the surveillance views or remaining lit through the blackout
