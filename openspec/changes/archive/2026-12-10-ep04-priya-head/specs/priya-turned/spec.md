# Spec Delta

## MODIFIED Requirements

### Requirement: One eye is white
Her left eye SHALL be the clouded, iris-less white of the infected. Her right eye SHALL stay as it was until it is made to cloud.

#### Scenario: Looking at her face
- **WHEN** her turned body is seen from the front at 3 m, in either of her first two stages
- **THEN** her left eye is white and her right eye is her own

### Requirement: A sandbox shows her turned body
A sandbox page SHALL show turned Priya between her normal body and the blade creature, with her stance, walk, turn and slash, playback speed, a close camera on the shoulder, another on the chest and another on the head, a control that clouds her right eye, and the hit shapes, under neutral light and under a dim game-like light. It SHALL show any of her stages alone, the first two side by side, or all three.

#### Scenario: Reviewing the arm
- **WHEN** the page `sandbox/priya-turned.html` is opened on a development server
- **THEN** the three bodies load with no console error, and each motion, light and camera can be chosen on the page

#### Scenario: Reviewing the chest
- **WHEN** the second stage is chosen on the page, or the page is opened with it named in the address
- **THEN** her second stage takes the first's place with the same controls, and the chest camera frames the opening

#### Scenario: Reviewing the head
- **WHEN** the third stage is chosen on the page, or the page is opened with it named in the address
- **THEN** her third stage takes the first's place with the same controls, and the head camera frames her skull, jaw and hair

#### Scenario: Reviewing the eye
- **WHEN** the second stage is shown and the eye control is used
- **THEN** her right eye clouds while the page runs, and a new body has it brown again

## ADDED Requirements

### Requirement: Her right eye clouds while she is watched
Her right eye SHALL be able to turn from its own colour to the same white as her left, over a given time or at once, on a body already in play. It SHALL NOT glow at any point. No other body SHALL change with it.

#### Scenario: Clouding over time
- **WHEN** her right eye is told to cloud over 1.5 s
- **THEN** it passes smoothly from brown to white in that time and then matches her left eye

#### Scenario: At once
- **WHEN** it is told to cloud with no time, as when a scene is skipped or restored
- **THEN** it is fully white on the next frame

#### Scenario: Seen in the dark
- **WHEN** the sandbox clouds the eye under the dim light, from the front at 1 m and 3 m
- **THEN** the change is plain to see, and neither eye looks lit from inside

#### Scenario: Only hers
- **WHEN** one of two bodies made from the same model has its eye clouded
- **THEN** the other body's eyes stay as they were

#### Scenario: Blood afterwards
- **WHEN** a coat of blood is put on her after the eye has clouded
- **THEN** the white eye stays clean

### Requirement: Her head is the creature's under her own hair
In her third stage Priya SHALL have the blade creature's neck, skull and jaw in place of her own neck, face and jaw, with her own scalp and hair on the skull. The hair SHALL be torn along the hairline and matted with blood. None of her face, eyes or teeth SHALL remain.

#### Scenario: Still her
- **WHEN** `sandbox/priya-turned.html` shows her third stage from the front at 3 m, under the neutral light and under the dim light
- **THEN** the head reads as the creature's, and the hair and clothes still say it is Priya

#### Scenario: Close up
- **WHEN** the head camera circles her at 0.6 m
- **THEN** the hair sits on the skull with no gap or hole under the parting, the skull does not poke through it, and the hairline is ragged flesh, not a straight edge

#### Scenario: Nothing left of her face
- **WHEN** her third stage is built
- **THEN** no piece of her face, eyes, lashes, brows, teeth or tongue is part of it

### Requirement: The hump breaks out behind her left shoulder
In her third stage the creature's hump SHALL stand out through a ragged tear in the back of her shirt, behind her left shoulder only. Her right shoulder, the front of her shirt and the opening in her chest SHALL stay as in the second stage. Her head SHALL stand clear of the hump from the front.

#### Scenario: From behind
- **WHEN** she is seen from behind and from her left
- **THEN** the hump rises out of torn cloth rimmed with flesh, and it shows no straight cut, loose scrap or hollow inside

#### Scenario: From the front
- **WHEN** she is seen from the front at 3 m
- **THEN** the outline of her head and hair is clear of the hump

#### Scenario: Clear of the older tears
- **WHEN** her third stage is built from its data
- **THEN** the tear in her back reaches neither the opening in her chest, nor the torn sleeve, nor the front of her shirt

### Requirement: The new neck is closed all round
In her third stage, a viewer looking at her collar, neck or back from any side SHALL see only cloth, hair and flesh: never the inside of her shirt, the room through her neck or an open edge. This SHALL hold in every one of her poses.

#### Scenario: At rest
- **WHEN** lines of sight are cast at her collar, her neck and the tear in her back from all round while she stands
- **THEN** each one that enters meets flesh, bone or hair before anything else

#### Scenario: Head and arm at their limits
- **WHEN** her head is turned and bent as far as her motion takes it, and the blade arm is held at 140 degrees to the side and at 100 degrees forward
- **THEN** the same lines of sight still meet only flesh, bone or hair, and neither neck nor cloth stretches into a sheet

### Requirement: The head and back bleed
Dark blood SHALL soak the shirt round her collar and round the tear in her back, and run down into the stains she already has, with no break between them.

#### Scenario: Fresh blood into old
- **WHEN** her third stage is seen from the front, from her left and from behind under the neutral light
- **THEN** the blood runs unbroken from the collar and the hump into the older stains

### Requirement: Her jaw hangs and gapes
In her third stage the creature's jaw SHALL hang a little open, open wide as she slashes, and close back to its hang after. It SHALL still follow her voice when she speaks or screams.

#### Scenario: Through the slash
- **WHEN** the sandbox plays her slash at 0.25x from the front
- **THEN** the jaw is at its widest as the blade falls, and hangs again once she is back in her stance

### Requirement: The third stage keeps the second
Her third stage SHALL keep everything of her second but her head, neck and the cloth torn at her back: the blade arm, long right fingers, stab wounds, torn chest and their blood. Her walk, her slash, the blade's height off the floor and how the arm comes off SHALL follow the same rules.

#### Scenario: Side by side
- **WHEN** the sandbox shows the second and third stages side by side
- **THEN** they differ only in the head and neck, the hump, the new blood, the jaw and the stance

#### Scenario: The blade and the floor
- **WHEN** the blade tip's height is sampled through the third stage's stance and a full walk cycle
- **THEN** it is never more than 2 cm under the floor

### Requirement: The third stage stands worst
In her third stage she SHALL stand more bent than in her second, with the head thrust forward and held up toward whoever she faces. It SHALL be held through her walk and given back after her slash.

#### Scenario: Comparing stances
- **WHEN** the sandbox shows all three stages standing and walking at 0.8 and 1.6 m/s
- **THEN** each is plainly more bent than the one before, the third still faces forward, and no hump, hair, skirt or blade passes plainly through another

### Requirement: Shots follow the head and hump that are drawn
In her third stage, shots through the drawn skull or neck SHALL hit her head, and shots through the hump SHALL hit her torso. Her head SHALL come off under the same rules as any other body's.

#### Scenario: Hitting the skull
- **WHEN** a shot from the front passes through the middle of the drawn skull
- **THEN** it hits her head

#### Scenario: Hitting the hump
- **WHEN** a shot from behind passes through the middle of the drawn hump
- **THEN** it hits her torso

#### Scenario: Losing the head
- **WHEN** her head takes enough damage to come off
- **THEN** skull, jaw and hair go together, a stump closes the neck, and the hump and the torn chest stay as they were

### Requirement: The third stage loads and frees on its own
Building or freeing the third stage SHALL leave her other bodies and the blade creature as they were. Freeing either stage below it SHALL free it too, and no texture SHALL be freed twice. If the creature's model cannot be loaded, her normal body SHALL be used, with exactly one warning.

#### Scenario: Freeing the third stage
- **WHEN** the third stage is freed while the second is still in use
- **THEN** only the textures made for the third are freed, and the second keeps all of its own

#### Scenario: Freeing a stage below
- **WHEN** the first stage is freed
- **THEN** the second and third go with it, and each texture is freed once

#### Scenario: Creature model missing
- **WHEN** the creature's model fails to load and her third stage is asked for
- **THEN** her normal body is used, exactly one warning names the missing model, and nothing throws
