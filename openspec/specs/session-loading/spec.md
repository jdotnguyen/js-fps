# session-loading Specification

## Purpose

Defines fast shell-only startup with a non-WebGL title backdrop, staged asynchronous session loading with responsive progress feedback, pre-warmed rendering and audio to prevent start-of-play and mid-game stutters, clean resource disposal when returning to the title screen, and automatic loading for developer/sandbox URLs.

## Requirements

### Requirement: Title screen opens without loading a 3D session
Booting the game to the title screen SHALL initialize the application shell (settings, saves, menu UI, UI interaction sounds, title music, splash sequence, and a lightweight non-WebGL title backdrop). It SHALL NOT create a renderer or hold GPU resources before the player starts or loads a playthrough (a context that only reads the GPU limits and is released at once is allowed). It MAY fetch and prepare session assets that need no renderer, including building the default level's world in memory, as the `title-preload` capability defines.

#### Scenario: Cold boot to title menu
- **WHEN** the player opens the game URL with no debug or sandbox auto-load parameters
- **THEN** the splash sequence and title menu appear without creating a renderer
- **AND** nothing is uploaded to the GPU and no frame is rendered while on the title screen

#### Scenario: Changing graphics quality on the title screen
- **WHEN** the player changes the graphics quality setting on the title screen and then starts a game
- **THEN** the session generates and loads textures and rendering settings directly for that selected quality tier

### Requirement: Lightweight atmospheric 2D title backdrop
The title screen SHALL display a lightweight CSS/SVG and subtle ambient 2D canvas backdrop aligned with the station visor aesthetic, respecting the reduced-motion and reduced-flashing accessibility settings.

#### Scenario: Reduced motion on title screen
- **WHEN** reduced motion is enabled in settings or system preferences while on the title screen
- **THEN** ambient backdrop animation pauses or reduces to a static presentation while keeping the menu legible

### Requirement: Staged asynchronous loading screen on session start
Selecting **Continue** or **Load game** from the title screen SHALL display a fullscreen loading screen featuring a station graphic, a progress bar, and a stage label while the session loads asynchronously. Selecting **New game** SHALL load the chosen episode's session the same way, under the cold open when that episode has one, and SHALL display the loading screen only when the cold open ends or is skipped before the session is ready. A new game of an episode without a cold open SHALL show the loading screen. Loading work SHALL yield between stages and chunks so the progress bar and UI remain responsive throughout the load.

#### Scenario: Starting a new game
- **WHEN** the player chooses Episode 1, a save slot and a difficulty under **New game**
- **THEN** the menu closes into the cold open, and the session loads underneath it with no loading screen shown
- **AND** loading progress advances monotonically across loading stages without freezing the UI for multi-second blocks

#### Scenario: Starting an episode without a cold open
- **WHEN** the player starts a new game of an episode that has no cold open
- **THEN** the loading screen shows until the session is ready, and the episode then starts

#### Scenario: New game outlasts the cold open
- **WHEN** the cold open ends or is skipped before a new game's session is ready
- **THEN** the fullscreen loading screen appears at the current progress with a station graphic, progress bar, and stage label

#### Scenario: Continuing or loading a saved game
- **WHEN** the player chooses **Continue** or selects a save under **Load game** from the title screen
- **THEN** the loading screen appears, builds the session, restores the save state, and transitions into the restored playthrough

#### Scenario: Load failure recovery
- **WHEN** a required level asset fails to load during session startup
- **THEN** the loading screen or cold open clears cleanly, any partially allocated session resources are disposed, and a readable error is presented instead of leaving the player stuck on the loading screen

### Requirement: Stutter-free transition into gameplay and mid-game play
Before the loading screen fades out, the session SHALL pre-warm its rendering pipelines and textures across all rooms, resident cast and enemy body shaders and the streamed body models in range of the start room (body-model-streaming), viewmodel, gore effects, standing water reflections/ripples, and security camera feed shaders, and SHALL initialize enabled physics before play starts. Background decoding of non-critical sound effects and voice-over clips SHALL be throttled so it does not compete with active gameplay frames.

#### Scenario: First frame of a new game
- **WHEN** the loading screen completes for a new game on `slice01`
- **THEN** the opening cutscene fades in without a multi-frame shader-compilation or texture-upload freeze

#### Scenario: Entering new rooms and first combat encounters
- **WHEN** the player enters a newly opened room (including flooded rooms), triggers a security camera feed, or encounters and damages the first enemy
- **THEN** textures, body shaders, gore decals, water reflection targets, and feed shaders are already prepared and do not cause a first-use compilation stall

### Requirement: Seamless handoff into gameplay without an extra click gate
When session loading reaches 100%, the loading screen SHALL fade directly into gameplay without requiring an intermediate confirmation screen. On a new game the handoff into the episode's opening, its intro or its opening cinematic, SHALL come from the cold open, or from the loading screen when it is showing. After an opening cinematic, play SHALL fade in from black with no loading screen.

#### Scenario: New game intro handoff
- **WHEN** a new game finishes loading on a level with an intro sequence
- **THEN** the session waits until the cold open hands off, then fades directly into the on-rails intro, and mouse capture activates on the player's click once free control begins

#### Scenario: New game opening cinematic handoff
- **WHEN** a new game of an episode with an opening cinematic finishes loading
- **THEN** the session waits paused until the cold open hands off, the opening cinematic plays, and play then fades in from black with mouse capture activating on the player's click

#### Scenario: Continue or Load game handoff
- **WHEN** a saved game finishes loading from the title screen
- **THEN** the loading screen fades directly into the live scene and displays the existing click-to-continue prompt until the player clicks to capture the mouse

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

### Requirement: Developer and sandbox URLs auto-trigger session loading
Opening the game with developer or sandbox URL parameters that target an in-world state (`?debug&jump=`, `?level=`, `?enemies=`, `?seq=`) SHALL automatically bypass the title menu and run the session loading pipeline directly into the requested level or jump state.

#### Scenario: Debug jump URL
- **WHEN** the game is opened with `?level=slice01&debug&jump=r11` (with or without `?nosplash`)
- **THEN** the shell automatically launches session loading and enters the `r11` jump state without requiring manual menu navigation

#### Scenario: Sandbox level URL
- **WHEN** the game is opened with `?level=lab` or `?level=corner` or `?level=demo`
- **THEN** the shell automatically loads that sandbox level via the loading screen and enters play

### Requirement: The splash plays in full
After the player unlocks audio with a click or key press, the splash sequence SHALL play to its end and SHALL NOT be skippable. The audio-unlock prompt SHALL stay. Debug and sandbox URLs that bypass the splash SHALL keep doing so.

#### Scenario: Pressing a key during the splash
- **WHEN** the player presses Escape, Enter, Space or clicks while a splash stage is playing
- **THEN** the splash keeps playing and reaches the title menu at its normal time

#### Scenario: Developer URL with the splash disabled
- **WHEN** the game is opened with `?nosplash`
- **THEN** the splash is not shown and the title or the requested session loads as before

### Requirement: The splash cards are intro videos
After the audio unlock, the splash SHALL play the JUST-IN-TIME engine intro video and then the J00K80 signature intro video, each to its end. Their sound SHALL play on the SFX bus, so the volume settings apply. Each video SHALL be provided as H.264 MP4 and as VP9 WebM. A video that cannot play or stalls SHALL NOT keep the player from reaching the title. With reduced motion, each card SHALL hold a still of its finished logo instead of playing. The `?zombiesplash` URL SHALL replace the developer video with the zombie act on the J00K80 logo image.

#### Scenario: Default boot
- **WHEN** the player unlocks audio on the loading screen
- **THEN** the engine intro plays to its end, then the signature intro plays to its end, then the title menu shows

#### Scenario: A browser without H.264
- **WHEN** the browser cannot decode H.264
- **THEN** both cards play their WebM versions

#### Scenario: A video cannot play
- **WHEN** a card's video fails to load or stalls past its length
- **THEN** the splash moves on to the next stage

#### Scenario: Reduced motion
- **WHEN** the system asks for reduced motion
- **THEN** each card shows a still frame of the finished logo for a fixed hold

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

### Requirement: Warmed shader programs last the session
A shader program prepared during loading SHALL stay available until the session ends, even when nothing on screen or in the world uses it any more.

#### Scenario: The last enemy of a kind is removed
- **WHEN** every enemy and corpse using one body model has been removed and another one spawns later
- **THEN** it appears without compiling a shader program

#### Scenario: Restart from checkpoint
- **WHEN** the player restarts from a checkpoint after a fight
- **THEN** replaying the fight compiles no shader program

### Requirement: First-use shader compiles are reported
In a developer session, every shader program first compiled during play SHALL be logged once with its name, so a regression shows up in a playtest.

#### Scenario: A new material misses the warm-up
- **WHEN** a developer session draws a material during play whose program was not prepared during loading
- **THEN** the console shows one warning naming the program

#### Scenario: A clean session
- **WHEN** a developer session visits every room and every program was prepared during loading
- **THEN** no such warning is logged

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

### Requirement: An opening cinematic is prepared as a loading stage
A new game of an episode with an opening cinematic SHALL load that cinematic's assets and compile its shader programs as
a stage of the session load, counted in the progress bar. Its shader programs SHALL count as warmed for the rule that no
program is first compiled during play.

#### Scenario: Progress includes the cinematic
- **WHEN** a new game of Episode 2 loads behind the loading screen
- **THEN** the progress bar shows a stage for the opening cinematic before it reaches 100%
