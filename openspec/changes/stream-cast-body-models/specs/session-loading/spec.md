# Spec Delta

## MODIFIED Requirements

### Requirement: Stutter-free transition into gameplay and mid-game play
Before the loading screen fades out, the session SHALL pre-warm its rendering pipelines and textures across all rooms, resident cast and enemy body shaders and the streamed body models in range of the start room (body-model-streaming), viewmodel, gore effects, standing water reflections/ripples, and security camera feed shaders, and SHALL initialize enabled physics before play starts. Background decoding of non-critical sound effects and voice-over clips SHALL be throttled so it does not compete with active gameplay frames.

#### Scenario: First frame of a new game
- **WHEN** the loading screen completes for a new game on `slice01`
- **THEN** the opening cutscene fades in without a multi-frame shader-compilation or texture-upload freeze

#### Scenario: Entering new rooms and first combat encounters
- **WHEN** the player enters a newly opened room (including flooded rooms), triggers a security camera feed, or encounters and damages the first enemy
- **THEN** textures, body shaders, gore decals, water reflection targets, and feed shaders are already prepared and do not cause a first-use compilation stall

### Requirement: No shader program is first compiled during play
From the moment the loading screen fades out until the session ends, the game SHALL NOT compile a shader program for the first time, except a streamed body model's programs, which SHALL be compiled in the background before any body using that model is visible (body-model-streaming). This holds at the graphics quality the session loaded with. Changing graphics quality during play and using developer tools are exempt.

#### Scenario: Visiting every room
- **WHEN** a High-quality session on the station level has loaded with an empty shader cache and the view visits every room, facing four directions in each
- **THEN** no shader program is compiled during the visit, other than streamed body models' programs compiled before their bodies are visible

#### Scenario: A first fight
- **WHEN** enemies of every body model spawn after loading, wade through water, are shot, lose limbs and die
- **THEN** no shader program is compiled during the fight

#### Scenario: Squad far away
- **WHEN** the squad is more than 45 m from the view and then comes back into it
- **THEN** no shader program is compiled in either direction

#### Scenario: A streamed character comes into view
- **WHEN** a streamed character's model has loaded in the background and the player opens the door to that character's room
- **THEN** no shader program is compiled on the frames the character is visible

## REMOVED Requirements

### Requirement: Late-appearing models load with the session
**Reason**: Body models that appear only in some rooms now stream in as the player approaches them, so they are no longer all loaded before the loading screen fades out.
**Migration**: Replaced by "Models are ready before they can be seen" below and by body-model-streaming. The finale creature keeps loading with the session.

## ADDED Requirements

### Requirement: Models are ready before they can be seen
Every model a level shows during play, including one that first appears in a scripted scene, SHALL be loaded, uploaded and prepared before it can be seen: before the loading screen fades out for the finale creature and resident body models, and before the door to its room opens for a streamed body model (body-model-streaming). If such a model cannot be loaded, the session SHALL still start or carry on, and SHALL log a warning naming it.

#### Scenario: The finale creature
- **WHEN** the finale reveals the creature on CAM 10
- **THEN** it appears on that frame without fetching its model, uploading its textures or compiling a shader program

#### Scenario: A streamed character
- **WHEN** the door to a room with a streamed character opens
- **THEN** the character appears on that frame without fetching its model, uploading its textures or compiling a shader program

#### Scenario: A model fails to load
- **WHEN** the finale creature's model cannot be fetched during loading
- **THEN** the session reaches gameplay, a warning names the model, and the finale runs without it
