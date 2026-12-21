# first-person-body Specification

## Purpose

A character's own body under the first-person camera, so the player sees their chest, legs and feet when they look down.
The game plays it as the body each episode names (Episode 1: Jay), and the first-person body sandbox tunes it with the
same shared rules.

## Requirements

### Requirement: First-person body sandbox
A sandbox SHALL let the viewer play in first person in a test room with the game's own movement, look and weapons, with a chosen named character's body under the camera. It SHALL offer at least Jay and Heins, a third-person view, toggles for the body, head and gun, and a slider for every placement and turning value below.

#### Scenario: Opening the sandbox
- **WHEN** the first-person body sandbox is opened on a dev server and the view is clicked
- **THEN** the viewer walks, sprints, jumps and looks as in the game, in a room with a 1 m floor grid, crates and a step
- **AND** Jay's body stands under the camera

#### Scenario: Seeing the body from outside
- **WHEN** the viewer turns on the third-person view
- **THEN** the camera orbits behind and above the body, looking at its chest, and the weapon viewmodel is hidden

### Requirement: Each body has its own weapon default
Choosing a body in the sandbox SHALL set whether the pistol is drawn: Jay, Giles and Okafor are armed; Heins, Priya and Voss are not. The viewer SHALL be able to toggle the gun afterwards.

#### Scenario: Switching to Heins
- **WHEN** the viewer picks Heins
- **THEN** no gun is drawn and the gun toggle shows off

#### Scenario: Switching to Jay
- **WHEN** the viewer picks Jay
- **THEN** the pistol is drawn and the gun toggle shows on

### Requirement: The camera never sees inside the body's head or neck
While the body is seen in first person, its head and neck SHALL be hidden, so the camera, which sits where the head is, never shows the inside of the head or a neck stump in the collar.

#### Scenario: Looking straight down
- **WHEN** the viewer looks 80° down in first person
- **THEN** no part of the head, hair, helmet or neck is drawn

#### Scenario: Third person
- **WHEN** the third-person view is on
- **THEN** the head and neck are drawn

### Requirement: The body's arms give way to the weapon's arms
While a gun is out in first person, the body's own arms SHALL be hidden, since the weapon viewmodel brings its own arms and hands. With no gun out and no explicit act restriction on first-person arms, the body's arms SHALL be drawn and swing with its gait.

#### Scenario: Armed
- **WHEN** a gun is out and the viewer looks down
- **THEN** only the viewmodel's arms are drawn, over the body's chest

#### Scenario: Unarmed
- **WHEN** no gun is out, arms are allowed and the viewer walks while looking down
- **THEN** the body's own arms and hands are drawn and swing with the walk

### Requirement: The body is placed by its neck
The body SHALL be placed so that its neck joint stays a set horizontal distance behind the eye (2 cm by default), whatever its animation does with the torso, so that a forward-leaning gait never carries the shoulders under or past the eye.

#### Scenario: Jogging while looking down
- **WHEN** the viewer moves at walk speed (a jog for the body's clips, whose torso leans 20-30 cm forward) and looks 70° down
- **THEN** the view shows the front of the body's chest, never its back

#### Scenario: Standing
- **WHEN** the viewer stands still and looks 80° down
- **THEN** the front of the chest fills the bottom of the view

### Requirement: The eye nods over the chest
As the view pitches down, the eye SHALL swing forward and down about a pivot behind it (16 cm by default), as a head nods, so that the body comes into view at moderate pitch and not only when looking straight down.

#### Scenario: Looking 60° down
- **WHEN** the viewer stands still and looks 60° down
- **THEN** the body's chest is visible at the bottom of the view

#### Scenario: Looking level
- **WHEN** the viewer looks level
- **THEN** the eye is where the game's camera puts it

### Requirement: The legs follow the movement and the body follows the view
While moving, the body SHALL face between the view and the movement direction, turning its hips toward it by at most 70°, and walk backwards when the movement is more than 110° from the view. Standing, it SHALL turn in place to the view once the view is 55° past it. The view SHALL never be more than 85° past the body.

#### Scenario: Strafing
- **WHEN** the viewer strafes right
- **THEN** the body's hips turn 70° toward the right and it steps that way

#### Scenario: Backpedalling
- **WHEN** the viewer walks backwards
- **THEN** the body faces the view and its walk plays in reverse

#### Scenario: Turning the view while standing
- **WHEN** the viewer stands still and turns the view 60° to one side
- **THEN** the body turns in place until it faces the view

### Requirement: The episode names the player's body
An episode's manifest SHALL be able to name a named character's look as the player's body. A session of that episode SHALL put that body under the camera, unless the level's act in force names another (requirement "A level's acts name the player"). An episode that names none, in a level whose act names none, SHALL play with no body and no eye nod. Episode 1 SHALL name Jay. A manifest naming a look that does not exist SHALL fail validation.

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
In play, the body's own arms SHALL be hidden while the viewmodel shows a gun or a held prop, and drawn, swinging with the gait, while it shows neither unless the current act hides arms. A hidden-arms act SHALL suppress both body and substitute first-person arms and hands even while interacting.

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

### Requirement: A level's acts name the player
Each act SHALL name a cast look and armed state. The first act is the default. Every later act SHALL require a flag, and the last active flag wins. Changes to flags SHALL apply immediately, including on load, restart, checkpoint restore or debug jump. All act bodies SHALL load before play. Unknown looks and missing flags on later acts SHALL fail validation. Levels without acts SHALL retain their previous behaviour.

#### Scenario: The act switches
- **WHEN** a sequence sets the flag of the level's second act
- **THEN** the body under the camera becomes that act's body on the next frame, with no download

#### Scenario: Loading a save from a later act
- **WHEN** a save made while the second act's flag was set is loaded
- **THEN** the player has the second act's body and arms

#### Scenario: Episode 1 is unchanged
- **WHEN** Episode 1 is played from any jump
- **THEN** its level has no acts, and the player has Jay's body and the pistol by the same rules as before

#### Scenario: An unknown look in an act
- **WHEN** a level's act names a body look that is not in the cast
- **THEN** loading the level fails validation, naming the act's field

### Requirement: An unarmed act
While the act in force is unarmed, no gun SHALL be drawn or shown, firing and reloading SHALL do nothing, and the HUD SHALL show no ammo. The body's own arms SHALL be drawn and swing with the gait except when explicitly hidden for that act, and the flashlight SHALL work as usual. The loadout SHALL still carry the pistol, so an armed act that follows has it.

#### Scenario: Josh looks down
- **WHEN** the player walks in Episode 2’s ordinary unarmed act and looks 70° down
- **THEN** the act's body is in view with its own arms swinging, and no gun is in view

#### Scenario: Pressing fire unarmed
- **WHEN** the player presses fire in an unarmed act, away from anything to throw
- **THEN** nothing is fired and no ammo count appears

#### Scenario: Throwing in freight unarmed
- **WHEN** the player picks up a throwable in freight storage in an unarmed act and presses fire
- **THEN** it is thrown as before

### Requirement: Holding something up
A scene SHALL be able to bring an item up into view (`player:hold` with the item) and put it away again (an empty
item), as the power cell is carried: it rises from below the screen into the lower right over about a third of a
second, upright with its front to the eye, and sinks back out of view. No hands or arms SHALL be drawn for it, and the
body's own arms SHALL stay as they are. It SHALL stay in place on screen while the player looks round or walks, and
lower the weapon while it is up.

#### Scenario: The station radio
- **WHEN** Josh takes the station radio from Hale on the dock
- **THEN** the radio rises into the lower right of the view, without a hand, and sinks out of view once Voss's first call ends

### Requirement: An act can carry its own loadout
An armed act SHALL be able to name its own weapons and ammunition. While it is in force the player SHALL use only those,
and the loadout carried from before SHALL be set aside unchanged. When the act ends, the carried loadout SHALL be back.
Ammunition used in such an act SHALL NOT reach another act or episode. An act that names no loadout SHALL behave as before.

#### Scenario: Okafor takes a pistol
- **WHEN** a player who carries 30 pistol rounds and a shotgun enters an act with its own loadout of one magazine
- **THEN** they hold the pistol with that magazine, no reserve and no shotgun

#### Scenario: The act ends
- **WHEN** that act ends with the pistol empty and the episode is finished
- **THEN** the end-of-episode autosave holds the 30 rounds and the shotgun

#### Scenario: Saving inside the act
- **WHEN** the player saves with four rounds left in the act's pistol and loads that save
- **THEN** the pistol has four rounds, and the carried loadout is still set aside unchanged

#### Scenario: An unknown weapon
- **WHEN** a level's act names a weapon the game does not have
- **THEN** loading the level fails validation, naming the act's field

### Requirement: Josh’s evening keeps hands out of every interaction
Episode 4’s evening SHALL keep Josh’s existing body with chest, legs and feet visible when looking down. His arms and hands SHALL never appear during play, including transitions, reflections, preview, captured images and their reuse. No generated hands, duplicate limbs, reaching gestures or hand-driven interaction animations SHALL be added. Nick SHALL keep his own complete body.

#### Scenario: First frame to last
- **WHEN** looking steeply down or sideways during `road_start`, `road_home`, `road_darts`, `road_pack`, `road_photo` and `road_street` browser checks, including interaction entry, cancel and restore
- **THEN** no Josh hand, wrist, arm or substitute flashes into view, the visible body remains coherent and object feedback makes each action legible

#### Scenario: Other views
- **WHEN** inspecting the mirror, phone at extreme angles, missed shots, both accepted photographs and the post-roll image in the `road_photo` and `ud_lift` browser checks
- **THEN** Josh’s face is present when framed, with no hands, severed surfaces or headless body visible

#### Scenario: Leave the act
- **WHEN** the player switches to Jay or loads Josh’s Episode 2 act
- **THEN** normal body and weapon visibility rules resume without inheriting the evening restriction
