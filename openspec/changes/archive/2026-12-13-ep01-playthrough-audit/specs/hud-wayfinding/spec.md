## ADDED Requirements

### Requirement: Wall map stations glow for their optional objectives
An objective MAY name a wall map station as its target and as its glowing object (`map:<stationId>`). The station SHALL glow in the objective's marker colour while Jay is in its room, and the objective's marker SHALL point at the station. Each Episode 1 wall-map optional objective (hydroponics, dive bay, TAG Admin) SHALL name its own area's station.

#### Scenario: Finding the Hydroponics map
- **GIVEN** `opt_map_hydro` is active
- **WHEN** Jay walks into the room that holds the Hydroponics wall map
- **THEN** the map panel glows in the optional-objective colour and the marker's tether ends on it

#### Scenario: Downloaded
- **WHEN** Jay downloads the map and the objective completes
- **THEN** the panel stops glowing in that frame

#### Scenario: Every map reference resolves
- **WHEN** the Episode 1 objectives load
- **THEN** every `map:` highlight and target names exactly one map station in the level, and the highlight's station is in the target's room

### Requirement: The spare power cell glows until it is carried
While the Power Bay's phase-two objective is active, the spare power cell on the trolley SHALL glow and the marker SHALL point at it until Jay picks it up. From then until the cell is in the dock, the battery dock SHALL glow and the marker SHALL point at the dock instead. If Jay drops back to a checkpoint or the level resets, nothing counts as carried.

#### Scenario: Before the pickup
- **GIVEN** `obj_r11_phase2` is active and Jay is in the Power Bay without the cell
- **WHEN** the HUD renders
- **THEN** the spare cell glows and the dock does not

#### Scenario: Carrying the cell
- **WHEN** Jay picks up the spare cell
- **THEN** the cell's glow ends and the battery dock glows, and the marker moves to the dock

#### Scenario: Restart while carrying
- **WHEN** Jay dies carrying the cell and restarts from a checkpoint
- **THEN** he is not treated as carrying it, and the objective again points at the spare cell once it is active
