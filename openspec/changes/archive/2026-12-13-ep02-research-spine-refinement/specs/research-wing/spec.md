# Spec Delta

## ADDED Requirements

### Requirement: A working Research Spine on Josh’s arrival

The Research Spine SHALL retain its 8 m by 36 m plan, 4.5 m pipe ceiling and clear central 3 m aisle. From Dock Decontamination, an overhead TAG department sign, angled steel ribs, seafoam enamel trim and paired worn yellow lane lines on painted concrete SHALL draw the eye north. Warm fittings SHALL keep the guards, room signs and people behind the glass distinct from the surrounding steel.

#### Scenario: First walk north
- **WHEN** Josh walks north from `josh_spine` before the alarm
- **THEN** he can read the overhead RESEARCH WING lettering from the approach, see repeated ribs and overhead services, and follow the yellow lines towards the two warm pools of light at the vault posts
- **AND** the fluorescent housings, caged wall lamps and guard pendants leave the dormant sirens, Freight sign and door labels unobstructed

#### Scenario: Passing the workstations
- **WHEN** Josh walks from `josh_spine` past Synthesis and the offices
- **THEN** steel window frames and grilles below the sills leave Neil and the seated analysts visible through their respective windows
- **AND** a framed marine research display and the transfer cart with its two cases are visible without narrowing the route or hiding either pair of specimen screens

### Requirement: Distinct guard stances at the vaults

At their posts Kerrigan and Pruitt SHALL keep their helmeted Jay models. Kerrigan SHALL watch the aisle upright while Pruitt rests in a relaxed lean. Small shifts of weight and glances SHALL yield to conversation, scripted attention and movement. Each stance SHALL apply only while the guard is alive, present and at his post.

#### Scenario: Talking before synthesis
- **WHEN** Josh approaches both posts from `josh_spine` before making Batch 47 and talks to each guard
- **THEN** each turns his attention to Josh, answers and settles back into his own stance without clipping the door or losing his talk prompt at rest

#### Scenario: The guards leave
- **WHEN** Josh walks up from `josh_vaults` and stays for the telemetry failure and alarm
- **THEN** Kerrigan steps out to intercept Josh and returns to his post, Pruitt leaves his lean to examine the failed screen and both can follow their existing routes to the keeper door without sliding or returning to a stationary pose in transit

### Requirement: The same corridor remains legible through the breach

The fixed corridor fittings SHALL stay in place across the breach, act change and checkpoint restore. They SHALL follow the existing change in illumination and leave the moving carts, both blood trails, vault approaches and the lobby fire visible. The transfer equipment and its debris SHALL each appear only once.

#### Scenario: Watching from Synthesis
- **WHEN** Josh watches the corridor through the lab door during `josh_breach`
- **THEN** the frame leaves the thrown equipment in view as the red sweeps cross the ribs and lane lines, with no steady decorative light cancelling the power failure

#### Scenario: Following the trails
- **WHEN** Josh walks north from `josh_trails`, sees the fire door close and turns back to Freight
- **THEN** the narrow trail to Freight and wide trail to the lobby stay distinguishable from the lane paint and the existing routes between the debris and doors stay clear

#### Scenario: Jay returns
- **WHEN** Jay walks south from `jay_vaults`, then returns with the maintenance pass and reloads an aftermath checkpoint
- **THEN** the same landmarks remain recognisable from either direction, the forced vault approach stays passable and the guard posts remain empty
- **AND** the debris matches the saved state without replaying the throw or interfering with Kerrigan’s return encounter
