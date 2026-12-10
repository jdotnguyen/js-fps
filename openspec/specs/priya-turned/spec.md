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
A sandbox page SHALL show turned Priya between her normal body and the blade creature, with her stance, walk, turn and slash, playback speed, a close camera on the shoulder and the hit shapes, under neutral light and under a dim game-like light.

#### Scenario: Reviewing the arm
- **WHEN** the page `sandbox/priya-turned.html` is opened on a development server
- **THEN** the three bodies load with no console error, and each motion, light and camera can be chosen on the page
