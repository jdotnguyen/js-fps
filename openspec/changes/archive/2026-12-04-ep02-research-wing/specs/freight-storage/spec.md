# Spec Delta

## MODIFIED Requirements

### Requirement: Solo arrival through double doors into a moody clean 4-row warehouse with gated mezzanine access

Josh SHALL enter alone (without Okafor or Giles) from the research wing's spine, through the freight entry hall and its double doors, into a moody, clean `32 × 24 m` 4-row racked hall with spotless TAG signage and an elevated `+2.2 m` Mezzanine reached by a single north stair. On arrival, all 5 West-to-East lanes to the Mezzanine SHALL be physically blocked, including a wide box wedged from the NW rack to the west end of the North Reject Hopper. Compass names in this spec are the hall's own, as it was authored; in the station the hall stands turned 180°.

#### Scenario: Enter and inspect the locked exit with Mezzanine access blocked
- **WHEN** Josh walks through the entry double doors into Freight Storage
- **THEN** he sees the moody clean 4-row racked hall, true rotating overhead fan shadows, locked red Exit Grille, and elevated Mezzanine across blocked east-west aisles (wide box at NW rack to Hopper west end, rolling wire cage in Lane 2, suspended hoist container in Lane 3, cargo barricades in Lanes 4–5)
- **AND** Josh cannot walk directly to the Mezzanine before trying the Exit Grille
- **AND** neither Okafor nor Giles is present

#### Scenario: Lane blockers look shoved aside by the creature
- **WHEN** Josh looks at the objects blocking the lanes on arrival
- **THEN** they sit at irregular angles off the floor grid, some tilted or jammed against racks, with spilled cargo, dents and floor scrape marks, while the racks, walls and signage stay clean
- **AND** Josh's movement is blocked by each object's actual rotated shape

#### Scenario: Reached from the spine
- **WHEN** Josh walks from the research wing's spine into the freight entry hall
- **THEN** the entry hall's double doors lead into the freight hall as before

## ADDED Requirements

### Requirement: The exit vestibule leads back toward R16c
The freight exit vestibule SHALL open onto the research wing's service corridor, which leads to `R16c`, so that leaving
Freight Storage brings Josh back toward the arrival concourse.

#### Scenario: Leaving Freight Storage
- **WHEN** Josh crosses the green-lit Exit Grille into the exit vestibule and walks on
- **THEN** the service corridor takes him north into `R16c`

### Requirement: The encounter works where the hall stands
Every freight scene, light, hoist pose, blood mark, physics spill, Stalker path and checkpoint SHALL keep its place
relative to the hall, so the encounter plays the same in the research wing as it did in its own level.

#### Scenario: Played through in the research wing
- **WHEN** the freight encounter is played from arrival to exit in Episode 2's `research_wing` level
- **THEN** the fan shadows, both cutscenes, the hopper blood, both rack knockdowns, the lures, the chute and the checkpoints behave as this spec describes
