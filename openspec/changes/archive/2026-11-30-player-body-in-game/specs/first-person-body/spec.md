# Spec Delta

## ADDED Requirements

### Requirement: The episode names the player's body
An episode's manifest SHALL be able to name a named character's look as the player's body. A session of that episode SHALL put that body under the camera. An episode that names none SHALL play with no body and no eye nod. Episode 1 SHALL name Jay. A manifest naming a look that does not exist SHALL fail validation.

#### Scenario: Episode 1
- **WHEN** a new game of Episode 1 reaches free play and the player looks 70° down
- **THEN** Jay's body (helmet hidden, plate carrier, trousers, boots) is in view under the camera

#### Scenario: An unknown look
- **WHEN** a manifest names a player body look that is not in the cast
- **THEN** loading the episode list fails validation, naming the manifest's field

### Requirement: The body in play follows the sandbox's rules
In play, the player's body SHALL be placed, turned and hidden by the same rules as in the first-person body sandbox: head and neck hidden, the neck anchored behind the eye, legs following the movement, turning in place and the view limit. The game and the sandbox SHALL use one implementation of these rules.

#### Scenario: Jogging while looking down in the game
- **WHEN** the player walks forward in Episode 1 while looking 70° down
- **THEN** the view shows the front of Jay's chest and legs, never his back, head or the inside of his neck

#### Scenario: Strafing in the game
- **WHEN** the player strafes right while looking down
- **THEN** the body's hips turn toward the right and it steps that way

### Requirement: The eye nods in play
With a body, the camera SHALL swing forward and down about a pivot behind the eye as the view pitches down, as in the sandbox. Looking level, the camera SHALL be where it is without a body. Saves, checkpoints and spawns SHALL store and restore the eye without the nod.

#### Scenario: Looking 60° down while standing
- **WHEN** the player stands still and looks 60° down
- **THEN** Jay's chest is at the bottom of the view

#### Scenario: Saving while looking down
- **WHEN** the player saves while looking 80° down and loads that save
- **THEN** the player stands at the same feet position as when they saved, not 16 cm further forward

### Requirement: The interaction ray starts at the nodded eye
The ray that picks what the player can use SHALL start at the camera's eye, nod included, so that what sits under the crosshair is what gets used, at any pitch.

#### Scenario: A pickup at the feet
- **WHEN** a pickup lies on the floor in front of the player and the crosshair is on it while looking 60° down
- **THEN** the use prompt shows for that pickup

### Requirement: The body's arms give way to the viewmodel in play
In play, the body's own arms SHALL be hidden while the viewmodel shows a gun or a held prop, and drawn, swinging with the gait, while it shows neither.

#### Scenario: Before the pistol is drawn
- **WHEN** Episode 1's player walks before the pistol first comes up and looks down
- **THEN** Jay's own arms and gloves are drawn and swing with the walk

#### Scenario: Pistol out
- **WHEN** the pistol is out and the player looks down
- **THEN** only the viewmodel's arms are drawn over Jay's chest

### Requirement: The body is hidden where it cannot act
The player's body SHALL be hidden while the player is downed or dead, and whenever the game is not in play (title screen, cold open, menus over the title). It SHALL be shown again when the player is revived or play resumes.

#### Scenario: Downed
- **WHEN** the player is downed and the view drops toward the floor
- **THEN** no part of the body is drawn

#### Scenario: Revived
- **WHEN** the downed player is revived
- **THEN** the body is under the camera again

### Requirement: The body casts no shadow and does not block the flashlight
The player's body SHALL cast no shadow from any light, so the flashlight's beam is never blocked by the chest it is carried at and no headless shadow falls on the floor or walls.

#### Scenario: Flashlight on, looking ahead
- **WHEN** the flashlight is on and the player looks at a wall 2 m ahead
- **THEN** the lit pool on the wall shows no shadow of the body

### Requirement: The body is left out of reflections and camera feeds
The player's body SHALL NOT appear in water reflections or in security-camera feeds, so a headless body is never seen from outside.

#### Scenario: Standing in water
- **WHEN** the player stands in a flooded room and looks at the reflection on the water
- **THEN** the body does not appear in the reflection

#### Scenario: A live feed of the player's room
- **WHEN** a live security feed shows the room the player is in
- **THEN** the player's body is not in the feed

### Requirement: The debug fly camera shows the whole body
While the debug fly camera is on, the player's body SHALL be drawn whole, head and arms included, where the player stands.

#### Scenario: Flying away
- **WHEN** the debug fly camera is turned on and flown 3 m away facing the player
- **THEN** Jay's whole body, head included, stands where the player is

### Requirement: The body can be switched off for comparison
Opening the game with `?body=off` SHALL play with no body and no eye nod, as before this change.

#### Scenario: Body off
- **WHEN** Episode 1 is opened with `?body=off` and the player looks 80° down
- **THEN** no body is drawn and the camera stays at the eye height it has looking level
