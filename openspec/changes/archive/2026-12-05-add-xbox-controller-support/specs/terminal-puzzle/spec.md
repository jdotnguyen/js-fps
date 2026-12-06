# Terminal Puzzle Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Controller operation of the circuit grid

The D-pad SHALL move visible focus between conduit tiles. A SHALL rotate the focused tile clockwise and X counterclockwise, using the same rotation and power-flow rules as mouse input.

#### Scenario: Rotate a tile with the controller
- **WHEN** the player focuses a conduit tile with the D-pad and presses A or X
- **THEN** the focused tile rotates in the corresponding direction and power flow updates
