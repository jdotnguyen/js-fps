## ADDED Requirements

### Requirement: Crouch is a quiet way to move

The player SHALL be able to toggle a crouch (C by default) that lowers the view and the collision body, slows movement to a creep and makes footsteps that listening enemies do not hear. Pressing crouch again, sprinting or jumping SHALL stand the player up when there is headroom. Saves SHALL store the standing position, and a load SHALL place the player standing.

#### Scenario: Crouch and creep
- **WHEN** the player presses the crouch key in free play
- **THEN** the view drops to about 1.05 m, the body to 1.2 m tall, and movement slows to about 1.5 m/s with a softer bob and softer footsteps
- **AND** pressing the crouch key again stands the player up

#### Scenario: Crouched steps go unheard
- **WHEN** the player moves crouched near the Stalker or an infected
- **THEN** the footsteps draw no reaction, while a walk at the same distance can be heard

#### Scenario: Sprint or jump stands the player up
- **WHEN** the player is crouched and presses sprint while moving forward, or presses jump
- **THEN** the player stands up (and sprints); a crouched jump does not leave the ground

#### Scenario: Crouched under something low
- **WHEN** the player crouches to pass under something lower than a standing head and asks to stand beneath it
- **THEN** the player stays crouched while it is overhead and stands up as soon as the head is clear

#### Scenario: The body under the camera never clips the view
- **WHEN** the player crouches, or stands back up
- **THEN** the player's own body is not drawn until the view is back at full standing height

#### Scenario: A save made crouched loads standing
- **WHEN** a checkpoint is saved while the player is crouched and later loaded
- **THEN** the player stands on the floor where the save was made
