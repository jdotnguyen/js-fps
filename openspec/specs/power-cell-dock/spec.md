# power-cell-dock Specification

## Purpose
Defines the reusable wall-mounted power-cell dock with an animated release and auto-locking lever, physics-dropped dead battery, pickupable spare power cell, and first-person held-battery viewmodel presentation.

## Requirements

### Requirement: Wall battery dock releases a dead cell via lever pull
A wall-mounted battery dock starting in its faulted state SHALL display a red status indicator, hold a dead power cell latched behind a closed mechanical lever, and expose a lever-pull interaction once enabled. Activating the lever SHALL animate the lever upward, play a generated lever-release sound, and release the dead cell to fall onto the floor with a generated drop sound and Rapier rigid-body physics (or deterministic ballistic fallback when physics is disabled).

#### Scenario: Pulling the dock lever ejects the dead battery
- **WHEN** the player interacts (`E`) with an enabled faulted battery dock
- **THEN** the lever swings open with the generated lever-release sound
- **AND** the dead battery detaches and drops to the floor as a loose physical prop, leaving the dock empty and ready to accept a fresh cell

#### Scenario: Fallback when physics is disabled
- **WHEN** the player pulls the dock lever with `?physics=off`
- **THEN** the lever opens and the dead cell falls cleanly to a settled floor pose without errors

### Requirement: First-person held power cell rises into view without hands
Picking up a spare industrial power cell SHALL remove it from the world, lower the equipped weapon, and smoothly raise a large glowing power cell model from the bottom of the screen to mid-lower first-person view (without hand meshes) with subtle movement bob so the player clearly sees they are carrying it.

#### Scenario: Picking up the spare battery raises the held cell viewmodel
- **WHEN** the player presses interact (`E`) on an enabled spare power cell
- **THEN** the world cell disappears, the player's weapon lowers, and the large glowing power cell rises from the bottom of the screen into first-person view

#### Scenario: Carrying the spare cell before pulling the lever never soft-locks
- **WHEN** the player picks up the spare battery before pulling the dock release lever and interacts with the faulted dock
- **THEN** the first interact pulls the lever and drops the dead cell, and a second interact inserts the carried cell

### Requirement: Inserting a fresh power cell automatically snaps the lever down
Interacting (`E`) with an open empty battery dock while carrying a fresh power cell SHALL lower the held battery out of first-person view, seat a live glowing cell inside the dock with a generated insertion sound, automatically animate the lever back down to its locked position with a generated lock-down sound, flip the dock indicator from red to green, raise the player's weapon, and emit the dock's powered completion event.

#### Scenario: Slotting the spare cell auto-locks the lever
- **WHEN** the player interacts (`E`) with an empty open battery dock while carrying a fresh power cell
- **THEN** the held battery lowers out of viewmodel, the live cell seats into the bay, the lever automatically swings down and locks with generated insert and lock sounds, the dock LED turns green, the player's weapon returns, and the dock emits its energized event

#### Scenario: Checkpoint restore snaps the dock to its energized state
- **WHEN** a save or level restore loads after the dock has been energized
- **THEN** the fresh cell is seated with the lever down and green indicator lit, the spare world cell is hidden, the player is not holding a battery, and the dead cell rests silently on the floor
