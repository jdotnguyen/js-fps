# Spec Delta

## MODIFIED Requirements

### Requirement: The wing is Episode 2's own level
The research wing SHALL remain Episode 2's own level, `research_wing`, in Episode 2's folder on the station's 4 m grid. Its `R16c` SHALL use the common Dispatch footprint and connect to the wing without overlapping another room. Episode 1's level SHALL stay in its folder and SHALL gain no wing room, door into the wing or wing-only asset.

#### Scenario: One level from R16c to the dock
- **WHEN** the `research_wing` level loads
- **THEN** its rooms include its `R16c` and every wing room, and walking from `R16c` to the docking bay crosses no level change

#### Scenario: Where the levels live
- **WHEN** the level files are listed
- **THEN** `research_wing` is under `src/data/episodes/ep02/levels/`, `slice01` is under `src/data/episodes/ep01/levels/`, and neither is under `src/data/levels/`

#### Scenario: No overlap
- **WHEN** the level's rooms are checked cell by cell
- **THEN** no wing cell is also a cell of another room and Dispatch leaves the adjoining cell to Decontamination

### Requirement: Episode 1's door to the wing is a dead end
Episode 1 SHALL keep `D_R16b_R16c` shut and the shared Dispatch east boundary sealed. In `research_wing`, `D_R16b_R16c` SHALL join `R16b` and `R16c`, open onto pitch-black `R16b` only during Josh's end, and stay shut and locked in Jay's act. Jay's act SHALL start inside `R16c` with the door behind him.

#### Scenario: Episode 1 at the arrival concourse
- **WHEN** Episode 1 reaches `R16b`
- **THEN** `D_R16b_R16c` is shut as before, and Episode 1's level contains no wing room or passage into Decontamination

#### Scenario: Episode 2's R16c
- **WHEN** Jay stands in `research_wing`'s `R16c`
- **THEN** the door into `W0` is in its east end, and `D_R16b_R16c` in its north wall stays shut and locked

### Requirement: Arrival Concourse and Track Dock in Episode 2's level
The `research_wing` level SHALL use the shared Arrival Concourse (`R16b`) and Arrival Track Dock (`R16a`) on their station grid cells with `D_R16b_R16c` joining the concourse to Dispatch in place of `W16b`. Both rooms SHALL keep their lights off and tinted black during Josh's end, and `D_R16b_R16c` SHALL stay locked in Jay's act. Episode 2's story state SHALL stay local to its level.

#### Scenario: Opening onto a pitch-black concourse
- **WHEN** the reviewer opens `D_R16b_R16c` during Josh's end from the `josh_r16c` browser jump
- **THEN** `R16b` beyond the threshold is pitch black with its lights off

#### Scenario: Episode 1's rooms stay untouched
- **WHEN** an Episode 2 visit changes power, actors or access in Arrival and the reviewer starts `slice01` at `r16_finale`
- **THEN** Episode 1 uses the shared interiors with its own lighting cues, actors and route, independent of Episode 2's events
