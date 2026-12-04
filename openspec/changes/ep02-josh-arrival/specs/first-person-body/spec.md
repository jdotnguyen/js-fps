# Spec Delta

## MODIFIED Requirements

### Requirement: The episode names the player's body
An episode's manifest SHALL be able to name a named character's look as the player's body. A session of that episode SHALL put that body under the camera, unless the level's act in force names another (requirement "A level's acts name the player"). An episode that names none, in a level whose act names none, SHALL play with no body and no eye nod. Episode 1 SHALL name Jay. A manifest naming a look that does not exist SHALL fail validation.

#### Scenario: Episode 1
- **WHEN** a new game of Episode 1 reaches free play and the player looks 70° down
- **THEN** Jay's body (helmet hidden, plate carrier, trousers, boots) is in view under the camera

#### Scenario: An unknown look
- **WHEN** a manifest names a player body look that is not in the cast
- **THEN** loading the episode list fails validation, naming the manifest's field

## ADDED Requirements

### Requirement: A level's acts name the player
A level SHALL be able to list acts, each naming the player's body (a named cast look) and whether the player is armed. The first act SHALL be in force by default; each later act SHALL name a story flag and be in force while that flag is set, the last such act winning. The act in force SHALL be read from the flags as they change, so setting the flag in a sequence switches the body and the arms at once, and a save, checkpoint, restart or debug jump brings back the act its flags name. A level without acts SHALL play exactly as before. Every act's body model SHALL be loaded before play starts. A level naming an unknown look, two acts with no flag, or a later act with no flag SHALL fail validation.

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
While the act in force is unarmed, no gun SHALL be drawn or shown, firing and reloading SHALL do nothing, and the HUD SHALL show no ammo; the body's own arms SHALL be drawn and swing with the gait, and the flashlight SHALL work as usual. The loadout SHALL still carry the pistol, so an armed act that follows has it.

#### Scenario: Josh looks down
- **WHEN** the player walks in an unarmed act and looks 70° down
- **THEN** the act's body is in view with its own arms swinging, and no gun is in view

#### Scenario: Pressing fire unarmed
- **WHEN** the player presses fire in an unarmed act, away from anything to throw
- **THEN** nothing is fired and no ammo count appears

#### Scenario: Throwing in freight unarmed
- **WHEN** the player picks up a throwable in freight storage in an unarmed act and presses fire
- **THEN** it is thrown as before
