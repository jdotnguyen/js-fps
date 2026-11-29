# Spec Delta

## Purpose

Defines the reusable retro CRT terminal puzzle overlay and data-driven circuit-routing minigame that lets the player interact with wall terminals to restore locked station circuits.

## ADDED Requirements

### Requirement: Interactive wall terminal opens a retro CRT puzzle overlay
Activating an enabled wall terminal SHALL fade the viewport to black, release pointer lock, and display a full-screen retro CRT terminal overlay with monospace phosphor styling, header status text, and an exit control (`Escape`). Backing out before solving SHALL fade cleanly back to gameplay and leave the terminal interactable for another attempt.

#### Scenario: Entering and exiting a terminal before solving
- **WHEN** the player presses interact (`E`) on an active wall terminal and then presses `Escape` before solving
- **THEN** the viewport fades to black into the retro CRT overlay with mouse cursor free
- **AND** pressing `Escape` fades back to gameplay, restores pointer lock, and keeps the terminal interactable

#### Scenario: Terminal stays inactive until enabled or after solved
- **WHEN** a terminal has not been unlocked by its room sequence or has already been solved
- **THEN** it does not open the puzzle overlay on interact

### Requirement: Rotatable circuit-routing grid from bottom-left to top-right
The circuit puzzle SHALL render a data-driven grid of rotatable conduit tiles supporting straight, 90-degree elbow, 3-way T-junction, and 4-way cross pieces with a power input at the bottom-left tile and a target output at the top-right tile. Clicking a tile SHALL rotate it 90 degrees clockwise (right-click counter-clockwise), recalculate connected power flow from the input, and visually illuminate every energized segment in real time.

#### Scenario: Rotating tiles propagates live power flow
- **WHEN** the player clicks a conduit tile adjacent to an energized port so their ports align
- **THEN** the tile rotates 90 degrees clockwise and both that tile and any newly connected downstream tiles immediately illuminate as energized

#### Scenario: Completing the continuous path solves the puzzle
- **WHEN** a tile rotation completes a continuous powered path from the bottom-left input port to the top-right output port
- **THEN** the terminal locks further edits, displays a brief circuit-online confirmation, fades back to gameplay, marks the terminal solved, and notifies listeners with the terminal's solved event

### Requirement: Retro terminal menu and lock-in audio feedback
Interacting with tiles in the CRT terminal SHALL play the existing menu hover sound (`uiHover`) when moving focus across tiles and the menu click sound (`uiSelect`) when rotating a tile, paired with generated terminal boot and circuit lock-in audio on open and completion.

#### Scenario: Hovering and clicking tiles plays menu sounds
- **WHEN** the player hovers over a new grid tile and clicks to rotate it
- **THEN** `uiHover` plays on tile hover and `uiSelect` plays on tile rotation

#### Scenario: Opening and solving play terminal audio
- **WHEN** the terminal opens and later completes its circuit
- **THEN** the terminal open sound plays on entry and the generated circuit lock-in sound plays on completion
