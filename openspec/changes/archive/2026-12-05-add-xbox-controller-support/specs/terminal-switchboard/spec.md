# Terminal Switchboard Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Controller operation of the override rows

The D-pad SHALL move visible focus between override rows and A SHALL activate the focused override using the same rules and feedback as mouse and keyboard input.

#### Scenario: Flip an override with a controller
- **WHEN** the player focuses an unengaged override row with the D-pad and presses A
- **THEN** the override engages, its status updates, and its switch event fires
