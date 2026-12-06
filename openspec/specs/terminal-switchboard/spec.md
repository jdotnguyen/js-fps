# terminal-switchboard Specification

## Purpose

Provides a reusable full-screen retro phosphor CRT command and override interface for world terminals that toggle station systems, doors, and power buses directly without a circuit-routing minigame.

## Requirements

### Requirement: Full-screen phosphor CRT switchboard overlay
Activating an enabled switchboard terminal SHALL fade the viewport to black, release mouse pointer lock if held, and display a full-screen retro CRT overlay with monospace phosphor styling, system status readouts, and interactive override rows. Escape or controller B SHALL fade back to gameplay and preserve engaged switches until level reset. Exit and completion SHALL support resuming mouse play with pointer lock or controller play without it.

#### Scenario: Opening and backing out of a switchboard
- **WHEN** the player presses interact (`E`) on an active switchboard terminal and then presses `Escape` before completing all switches
- **THEN** the viewport fades to black into the CRT switchboard with mouse cursor free, and pressing `Escape` fades back to gameplay leaving the terminal interactable

#### Scenario: Inactive or completed terminal does not reopen
- **WHEN** a switchboard terminal is offline or has already completed all required overrides
- **THEN** pressing interact (`E`) on it does not open the overlay

#### Scenario: Exit with controller B
- **WHEN** the player engages an override and then presses B before completing the switchboard
- **THEN** gameplay resumes without pointer lock and the override stays engaged when reopened

### Requirement: Direct override switches without a circuit puzzle
Each switchboard definition SHALL list status lines and one or more named override actions (`[1]`, `[2]`, ...), without a rotatable conduit grid. Hovering an unengaged override row SHALL play `uiHover`, and clicking it (or pressing its number key) SHALL play `uiSelect`, mark that override engaged, update its status readout in real time, and emit a per-switch event for world listeners.

#### Scenario: Flipping an individual override switch
- **WHEN** the player clicks an unengaged override row in the CRT switchboard
- **THEN** `uiSelect` plays, the row shifts to its engaged state with updated status text, and its switch event fires

### Requirement: Completing all required overrides closes and notifies
When the final required override row on the switchboard is engaged, the overlay SHALL lock further input, play `terminalSolved`, hold briefly on an online confirmation banner, fade back to gameplay, mark the terminal completed, and emit `switchboard:completed` with the terminal and switchboard ids.

#### Scenario: Engaging the last required switch
- **WHEN** the player engages the final unflipped override on the switchboard
- **THEN** the confirmation banner displays with `terminalSolved`, the overlay fades back to gameplay, and `switchboard:completed` is emitted

### Requirement: Controller operation of the override rows

The D-pad SHALL move visible focus between override rows and A SHALL activate the focused override using the same rules and feedback as mouse and keyboard input.

#### Scenario: Flip an override with a controller
- **WHEN** the player focuses an unengaged override row with the D-pad and presses A
- **THEN** the override engages, its status updates, and its switch event fires
