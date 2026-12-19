# upper-lift-machinery Specification

## Purpose

Let Jay find and restore the lift drive on foot through two connected industrial routes.

## Requirements

### Requirement: Repair from either approach
After Plant, Jay SHALL be able to reach the motor using an exposed high route or by operating a sump to open the lower route. The motor SHALL unlock the way to Operations. Combat SHALL use ordinary infected and movement SHALL remain under player control.

#### Scenario: Reach the motor
- **WHEN** Jay explores from ud_annex in the browser
- **THEN** the motor is visible before it is reachable, water and practical lights communicate the route state and either path can reach the drive and shortcut

#### Scenario: The sump changes traversal
- **WHEN** Jay energizes the sump and resumes a save
- **THEN** the changed water, walkable route and power demand survive and neither route strands the player

#### Scenario: Replan after changing the water level
- **WHEN** the lower gates open, close and reopen
- **THEN** navigation can use the drained lane, avoids it when flooded and keeps the high crossing available

### Requirement: Restore the motor in the room
The motor SHALL have a visible index that can be aligned from either approach without a timed input, external item, camera lock or modal screen. It SHALL show the result on both the shaft and the local instrument.

#### Scenario: Align the drive
- **WHEN** Jay uses either jog button
- **THEN** the indicated number of marks moves in the indicated direction, progress survives a reload and the starter is available once the marks coincide

#### Scenario: Recover from a wrong turn
- **WHEN** the player has linked the workshop supply or made several unsuccessful turns
- **THEN** a local pilot light shows a move toward alignment, and following the lights can always complete the repair without leaving the machine
