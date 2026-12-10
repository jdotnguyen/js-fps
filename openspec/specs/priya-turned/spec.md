# priya-turned Specification

## Purpose
Defines how Priya looks, moves and takes hits once the blade creature has begun to grow out of her in Episode 4, and how that body is reviewed. The first stage is the bladed left arm.

## Requirements

### Requirement: Priya's left arm is the creature's
In her first turned stage, Priya SHALL have the blade creature's left upper arm, forearm and blade in place of her own left arm. Her head, hair, face, torso, right arm, legs and clothes SHALL stay her own, apart from the white eye, the stretched fingers and the wounds and blood required below.

#### Scenario: One arm replaced
- **WHEN** her turned body is built
- **THEN** its left upper arm, forearm and hand come from the creature's model, every other piece comes from hers, and no skin of her own left forearm or hand remains

#### Scenario: Recognisably Priya
- **WHEN** the sandbox `sandbox/priya-turned.html` shows her beside her normal body, from the front at 3 m
- **THEN** she reads as Priya with a monster's arm, at her own height

### Requirement: The join at the shoulder is covered
The place where the creature's arm meets Priya's body SHALL be covered by the torn end of her sleeve and by torn flesh. No gap, open edge or inside of the mesh SHALL show at the shoulder in any of her poses.

#### Scenario: Close up at rest
- **WHEN** the sandbox camera circles her left shoulder at 0.6 m while she stands
- **THEN** torn cloth and flesh cover the join all the way round, with no gap

#### Scenario: At full reach
- **WHEN** the sandbox holds the top of her slash wind-up and the end of the strike
- **THEN** the join stays covered and the shoulder's skin does not tear or stretch into sheets

### Requirement: One eye is white
Her left eye SHALL be the clouded, iris-less white of the infected. Her right eye SHALL stay as it was.

#### Scenario: Looking at her face
- **WHEN** her turned body is seen from the front at 3 m
- **THEN** her left eye is white and her right eye is her own

### Requirement: Her right fingers are stretched
The fingers of her right hand SHALL be visibly longer and thinner than a person's, without tearing at the knuckles, and SHALL still bend with her hand's motion.

#### Scenario: The hand at rest and moving
- **WHEN** she stands, walks and slashes in the sandbox
- **THEN** her right hand's fingers are long, whole and bent at their own joints

### Requirement: She carries the wounds she died of
Her shirt SHALL have two torn, bloody stab holes at the stomach and two at the back, where the blade went through her in Episode 1. Dark blood SHALL soak the shirt around them and run down her skirt and both legs. Her legs SHALL have no wound of their own.

#### Scenario: Seen whole
- **WHEN** she is seen from the front under the neutral light
- **THEN** both stomach wounds show, and the blood runs unbroken from them down the skirt and on down both legs

#### Scenario: Normal body stays clean
- **WHEN** her turned body has been made
- **THEN** her normal body, in the same scene, has no wound, blood, white eye or stretched finger

### Requirement: Priya's normal body is unchanged
Priya's normal body, poses and motion SHALL stay as they are in Episodes 1 and 2. The blade creature SHALL also stay as it is.

#### Scenario: Both source bodies untouched
- **WHEN** the turned body has been built from the two prepared models
- **THEN** both models' pieces, joint offsets and bone lists are the same as before it was built

#### Scenario: Earlier scenes
- **WHEN** `?debug&jump=stinger_priya` plays
- **THEN** Priya rises with her own two arms and her own motion

### Requirement: The blade arm moves as a blade
Her left arm SHALL be posed by the blade's own poses while the rest of her body keeps Priya's motion. Nothing meant for a human hand SHALL drive it: no fingers, held items or hand contact.

#### Scenario: Walking
- **WHEN** she walks in the sandbox at 0.8 and 1.6 m/s
- **THEN** her legs, hips, head and right arm move as Priya's, while the blade hangs on her left, lags her steps and weighs her shoulder down

#### Scenario: Turning
- **WHEN** she turns on the spot through 180 degrees
- **THEN** the blade swings after her and settles, without passing through her legs or body

#### Scenario: Slashing
- **WHEN** the sandbox plays her slash
- **THEN** she winds up with the blade above her shoulder, strikes across her front and returns to her stance, and the wind-up is long enough to read before the strike

### Requirement: The blade stays out of the floor
At rest and while walking on a flat floor, the blade's tip SHALL NOT sink more than 2 cm below the floor.

#### Scenario: Standing and walking
- **WHEN** the tip's height is sampled through her stance and a full walk cycle at each sandbox speed
- **THEN** it is never more than 2 cm under the floor

### Requirement: Shots and strikes follow the arm that is drawn
Her hit shapes SHALL cover the blade arm that is drawn, and her blade's reach SHALL be measured to the blade's drawn tip. The arm SHALL come off under the same rules as any other body's arm.

#### Scenario: Hitting the forearm
- **WHEN** a shot passes through the middle of the drawn left forearm
- **THEN** it hits her left arm

#### Scenario: Losing the arm
- **WHEN** her left arm takes enough damage to come off
- **THEN** the creature's arm falls as one piece, a wound cap closes her shoulder, and she keeps moving without it

### Requirement: A failed model does not break her
If either source model cannot be loaded, the turned body SHALL be replaced by Priya's normal body, or by her stand-in when that is missing too, with one warning logged.

#### Scenario: Creature model missing
- **WHEN** the creature's model fails to load and her turned body is asked for
- **THEN** her normal body is used, one warning names the missing model, and nothing throws

### Requirement: A sandbox shows her turned body
A sandbox page SHALL show turned Priya between her normal body and the blade creature, with her stance, walk, turn and slash, playback speed, a close camera on the shoulder and another on the chest, and the hit shapes, under neutral light and under a dim game-like light. It SHALL show either of her stages, or both side by side.

#### Scenario: Reviewing the arm
- **WHEN** the page `sandbox/priya-turned.html` is opened on a development server
- **THEN** the three bodies load with no console error, and each motion, light and camera can be chosen on the page

#### Scenario: Reviewing the chest
- **WHEN** the second stage is chosen on the page, or the page is opened with it named in the address
- **THEN** her second stage takes the first's place with the same controls, and the chest camera frames the opening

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
