# terminal-puzzle Specification

## Purpose
Defines the reusable retro CRT terminal puzzle overlay and data-driven circuit-routing minigame that lets the player interact with wall terminals to restore locked station circuits.

## Requirements

### Requirement: Interactive wall terminal opens a retro CRT puzzle overlay
Activating an enabled wall terminal SHALL fade the viewport to black, release mouse pointer lock if held, and display a full-screen retro CRT terminal overlay with monospace phosphor styling and header status text. Escape or controller B SHALL fade back to gameplay and leave an unsolved terminal interactable for another attempt. Exit and completion SHALL support resuming mouse play with pointer lock or controller play without it.

#### Scenario: Entering and exiting a terminal before solving
- **WHEN** the player presses interact (`E`) on an active wall terminal and then presses `Escape` before solving
- **THEN** the viewport fades to black into the retro CRT overlay with mouse cursor free
- **AND** pressing `Escape` fades back to gameplay, restores pointer lock, and keeps the terminal interactable

#### Scenario: Terminal stays inactive until enabled or after solved
- **WHEN** a terminal has not been unlocked by its room sequence or has already been solved
- **THEN** it does not open the puzzle overlay on interact

#### Scenario: Exit with controller B
- **WHEN** the player opens an enabled terminal with RB and exits with B before solving it
- **THEN** gameplay resumes without pointer lock and the same terminal can be opened again

### Requirement: Rotatable circuit-routing grid from bottom-left to top-right
The circuit puzzle SHALL render a data-driven grid of rotatable conduit tiles supporting straight, 90-degree elbow, 3-way T-junction, and 4-way cross pieces with a power input at the bottom-left tile and a target output at the top-right tile. Every cell of the grid SHALL hold a conduit. A pipe SHALL run from outside the grid to its edge at both the input and the output corner, so the start and end are plain to see. Clicking a tile SHALL rotate it 90 degrees clockwise (right-click counter-clockwise), recalculate connected power flow from the input, and visually illuminate every energized segment in real time.

#### Scenario: Rotating tiles propagates live power flow
- **WHEN** the player clicks a conduit tile adjacent to an energized port so their ports align
- **THEN** the tile rotates 90 degrees clockwise and both that tile and any newly connected downstream tiles immediately illuminate as energized

#### Scenario: Completing the continuous path solves the puzzle
- **WHEN** a tile rotation completes a continuous powered path from the bottom-left input port to the top-right output port with no energized port left open
- **THEN** the terminal locks further edits, displays a brief circuit-online confirmation, fades back to gameplay, marks the terminal solved, and notifies listeners with the terminal's solved event

#### Scenario: An open branch does not solve
- **WHEN** the output is powered but an energized tile has a port that leads nowhere
- **THEN** the puzzle stays unsolved

### Requirement: The first power bay puzzle has three variants
The `R11` Phase 1 puzzle SHALL be one of three different full-grid layouts. Each layout SHALL start unsolved, and its solution path SHALL use only straight and elbow pieces, so no piece on it has a branch that leads nowhere. A terminal SHALL keep its layout when the player leaves and opens it again, until the level resets.

#### Scenario: Reopening the terminal
- **WHEN** the player presses `Escape` on an unsolved Phase 1 puzzle and opens the same terminal again
- **THEN** the same layout is shown

#### Scenario: Solving any variant
- **WHEN** the player routes power along a variant's solution path
- **THEN** every energized segment connects onward or to the input or output pipe, and the terminal counts as solved

### Requirement: Retro terminal menu and lock-in audio feedback
Interacting with tiles in the CRT terminal SHALL play the existing menu hover sound (`uiHover`) when moving focus across tiles and the menu click sound (`uiSelect`) when rotating a tile, paired with generated terminal boot and circuit lock-in audio on open and completion.

#### Scenario: Hovering and clicking tiles plays menu sounds
- **WHEN** the player hovers over a new grid tile and clicks to rotate it
- **THEN** `uiHover` plays on tile hover and `uiSelect` plays on tile rotation

#### Scenario: Opening and solving play terminal audio
- **WHEN** the terminal opens and later completes its circuit
- **THEN** the terminal open sound plays on entry and the generated circuit lock-in sound plays on completion

### Requirement: Controller operation of the circuit grid

The D-pad SHALL move visible focus between conduit tiles. A SHALL rotate the focused tile clockwise and X counterclockwise, using the same rotation and power-flow rules as mouse input.

#### Scenario: Rotate a tile with the controller
- **WHEN** the player focuses a conduit tile with the D-pad and presses A or X
- **THEN** the focused tile rotates in the corresponding direction and power flow updates
