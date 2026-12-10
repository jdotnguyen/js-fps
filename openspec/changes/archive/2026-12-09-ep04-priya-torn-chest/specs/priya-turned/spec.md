# Spec Delta

## ADDED Requirements

### Requirement: Her left chest is torn open
In her second turned stage, Priya's shirt SHALL be torn open over her left chest, from under the collar down round her left side, with the blade creature's ribs showing inside. The opening SHALL have a ragged edge and a rim of torn flesh. Her right side, collar, back, neck and head SHALL stay as in the first stage.

#### Scenario: Seen at fighting distance
- **WHEN** `sandbox/priya-turned.html` shows her second stage from the front at 3 m, under the neutral light and under the dim light
- **THEN** she still reads as Priya, and the torn chest and its ribs are plain to see in both lights

#### Scenario: Seen close
- **WHEN** the chest camera circles the opening at 0.6 m
- **THEN** the edge is ragged, flesh rims it all the way round, and no straight cut or loose scrap of the creature shows

#### Scenario: From behind
- **WHEN** she is seen from behind
- **THEN** her back is whole and no part of the creature's back shows through it

### Requirement: Nothing shows through the opening
Looking into the opening from any side, a viewer SHALL see only ribs and flesh: never the inside of her shirt, the room behind her or an open edge. This SHALL hold in every one of her poses.

#### Scenario: At rest
- **WHEN** lines of sight are cast into the opening from in front and from her left while she stands
- **THEN** each one meets a rib, the rim or the lining before anything else

#### Scenario: Blade raised to its limits
- **WHEN** the blade arm is held at 140 degrees to the side and at 100 degrees forward
- **THEN** the same lines of sight still meet only ribs and flesh, and the cloth under her arm does not stretch into sheets

#### Scenario: Through the slash
- **WHEN** the sandbox plays her slash at 0.25x from the front and from her left
- **THEN** the ribs move with her trunk as bone would, and the cloth and rim stay joined round them

### Requirement: The opening leaves her stab wounds whole
The opening SHALL NOT reach either of the stab wounds in her stomach, or the collar of her shirt.

#### Scenario: Clear of the wounds
- **WHEN** her second stage is built from its data
- **THEN** both torn holes in front, with the cloth round each, lie outside the opening

### Requirement: The opening bleeds
Dark blood SHALL soak the shirt round the opening and run down from it into the stains of her stab wounds and on down the skirt, with no break between them.

#### Scenario: Blood from chest to skirt
- **WHEN** her second stage is seen from the front and from her left under the neutral light
- **THEN** the blood runs unbroken from the opening into the older stains and down the skirt

### Requirement: The second stage keeps the first
Her second stage SHALL keep everything of her first: the blade arm and its torn sleeve, the white left eye, the long right fingers, the stab wounds and their blood. Her walk, her slash, the blade's height off the floor, her hit shapes and how the arm comes off SHALL follow the same rules.

#### Scenario: Side by side
- **WHEN** the sandbox shows the two stages side by side
- **THEN** they differ only in the torn chest, its blood and the stance

#### Scenario: The blade and the floor
- **WHEN** the blade tip's height is sampled through the second stage's stance and a full walk cycle
- **THEN** it is never more than 2 cm under the floor

#### Scenario: Shooting into the opening
- **WHEN** a shot goes into the opening
- **THEN** it hits her torso

#### Scenario: Losing the arm
- **WHEN** the second stage's blade arm is shot off
- **THEN** the arm falls as one piece, the cap closes her shoulder, and the torn chest stays as it was

### Requirement: The second stage stands worse
In her second stage she SHALL stand more hunched than in her first, bent toward the open side. It SHALL be held through her walk and given back after her slash.

#### Scenario: Comparing stances
- **WHEN** the sandbox shows both stages standing and walking at 0.8 and 1.6 m/s
- **THEN** the second stage is plainly more bent and lopsided, and her feet, skirt and blade do not pass through each other

### Requirement: The stages load and free on their own
Any of Priya's bodies SHALL be usable beside any other. Building or freeing the second stage SHALL leave the first stage, her normal body and the blade creature as they were.

#### Scenario: Freeing the second stage
- **WHEN** the second stage is freed while the first is still in use
- **THEN** only the textures made for the second stage are freed, and the first stage keeps all of its own

#### Scenario: Freeing the first stage
- **WHEN** the first stage is freed
- **THEN** the second stage built on it goes with it, and no texture is freed twice

#### Scenario: Creature model missing
- **WHEN** the creature's model fails to load and her second stage is asked for
- **THEN** her normal body is used, exactly one warning names the missing model, and nothing throws

## MODIFIED Requirements

### Requirement: A sandbox shows her turned body
A sandbox page SHALL show turned Priya between her normal body and the blade creature, with her stance, walk, turn and slash, playback speed, a close camera on the shoulder and another on the chest, and the hit shapes, under neutral light and under a dim game-like light. It SHALL show either of her stages, or both side by side.

#### Scenario: Reviewing the arm
- **WHEN** the page `sandbox/priya-turned.html` is opened on a development server
- **THEN** the three bodies load with no console error, and each motion, light and camera can be chosen on the page

#### Scenario: Reviewing the chest
- **WHEN** the second stage is chosen on the page, or the page is opened with it named in the address
- **THEN** her second stage takes the first's place with the same controls, and the chest camera frames the opening
