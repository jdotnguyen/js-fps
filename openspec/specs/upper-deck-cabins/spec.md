# upper-deck-cabins Specification

## Purpose

Defines what players see, reach and recognise in the two shared bunk rooms, Katie’s cabin and the washroom off Episode 4’s residential court.

## Requirements

### Requirement: Jay’s interrupted reading
Bunk A SHALL draw attention to Jay’s open lower berth with a warm pool of reading light, contrasting with cool light from the television and the deep folds of the neighbouring curtains.

#### Scenario: D1 from both ends of the aisle
- **WHEN** the reviewer enters U07 at `ud_bunks`, walks past the bench and turns back toward the court
- **THEN** the unfinished paperback rests on soft, creased linen beside a heavy ochre blanket, with photographs above and slippers tucked against the berth below
- **AND** the lockers, stacked bunks and bracketed television leave a clear return path

#### Scenario: Return from the Commons
- **WHEN** the reviewer returns to Bunk A at `ud_quarters_return` after the unseen change
- **THEN** the drawn curtain and extinguished lamp conceal the reading nook, with no duplicate book or lingering pool of amber light
- **AND** reopening the berth exposes the same belongings for examination

### Requirement: Priya’s abandoned berth
Bunk B SHALL distinguish Priya’s unmade lower berth by a stripe of simulated daylight, bright socks and her small photograph with Tomas.

#### Scenario: D2 before switching on the lamp
- **WHEN** the reviewer visits U08 from `ud_quarters` and looks along the mattress toward the doorway
- **THEN** a diagonal strip of light crosses the bedding and checked floor, the lamp is initially dark, bright striped socks hang over the edge and no cardigan is present
- **AND** the medbay photograph is visible and can be examined and returned

### Requirement: Katie’s ordered workspace
Katie’s private cabin SHALL contrast an immaculate single bed with a detailed lamp-lit workbench where the Halcyon miniature is still in progress.

#### Scenario: D3 at the work surface
- **WHEN** the reviewer enters U20 at `ud_quarters`, approaches the desk and turns toward the court
- **THEN** the tucked coverlet and turned sheet remain visible opposite the cutting mat, tools, unfinished miniature and work list
- **AND** the player can examine both keepsakes, use the lamp and drawer and leave past the furniture

### Requirement: Shared washroom and service access
The washroom SHALL frame the secured service door down a clear wet aisle with enamel basins on one side and curtained shower stalls on the other.

#### Scenario: D4 along the aisle
- **WHEN** the reviewer visits U09 from `ud_quarters` when the entrance is available and operates the shower curtain
- **THEN** steam, misted mirrors, taps and gathered waterproof curtains catch the light above green and cream checks
- **AND** the service door remains visible and secured against a shortcut, with room for the curtain to gather and the player to retreat

### Requirement: Continuous access from the court
The four rooms SHALL retain their existing entrances, clear approaches for Jay and Katie and space for the scripted reveals. The cabins SHALL open directly onto the same double-height residential court.

#### Scenario: Walk the thresholds
- **WHEN** the reviewer follows the optional route from `ud_quarters` and retraces it at `ud_quarters_return`
- **THEN** cream pressure frames, bronze numbers, green lower walls and checked floors remain coherent from both sides of each available entrance
- **AND** the furniture, moving fixtures and trim leave the door travel, companion searches, occupied berth reveal and washroom encounter unobstructed
