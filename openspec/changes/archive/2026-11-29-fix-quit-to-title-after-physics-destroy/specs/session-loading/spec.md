# Spec Delta

## MODIFIED Requirements

### Requirement: Returning to the title screen disposes the play session
Selecting **Quit to title** SHALL stop the simulation and render loop, dispose the active 3D world, navmesh, physics world, post-processing targets, water and camera-feed targets, characters, viewmodel, gore, textures, materials, session voice-over buffers, and WebGL context, and return to the non-WebGL 2D title backdrop.

#### Scenario: Quit to title and start again
- **WHEN** the player quits to the title screen and starts a new game or loads a save
- **THEN** the previous session has been fully torn down and a fresh session loads cleanly without duplicated event listeners, leaked audio loops, or stale level state

#### Scenario: Quit with physics debris in the level
- **GIVEN** severed debris with live physics bodies lies in the level (for example after a full playthrough to the end credits)
- **WHEN** the player quits to the title screen, or closes the end credits
- **THEN** the title backdrop and title menu are shown, and no error is raised by releasing physics bodies after the physics world was disposed

#### Scenario: A teardown error still reaches the title
- **WHEN** disposing the play session raises an error while returning to the title screen
- **THEN** the error is logged, and the title backdrop and title menu are still shown instead of the last frame of the session
