# opening-cinematic Specification

## Purpose
Lets an episode follow its cold open on New Game with a 3D cutscene drawn on the already loaded session, and defines
when it plays, how it is prepared, how it is skipped, and how it fades into play.

## Requirements

### Requirement: An episode may name an opening cinematic
An episode's manifest MAY name one opening cinematic. It SHALL play on every new game of that episode started from the
episode list, after the episode's cold open, and at no other time: not on Continue, Load game, a restart after death,
continuing into the episode from the previous episode's credits, or a developer URL that loads a session directly.

#### Scenario: New game of an episode with an opening cinematic
- **WHEN** the player starts a new game of an episode whose manifest names an opening cinematic
- **THEN** the episode's cold open plays, and the cinematic plays after it

#### Scenario: Loading a save does not replay it
- **WHEN** the player loads a save or continues a slot of that episode
- **THEN** the cinematic does not play

#### Scenario: Continuing from the previous episode's credits
- **WHEN** the player chooses **Continue** after the previous episode's credit roll
- **THEN** the cinematic does not play

#### Scenario: Developer URL
- **WHEN** the game opens with `?debug&jump=`, `?level=` or `?seq=` on that episode's level
- **THEN** the session loads without the cinematic

### Requirement: The cinematic plays on the loaded session
The cinematic SHALL start only once the session is ready, and SHALL be drawn on the session's renderer. While it plays,
the session SHALL be paused and SHALL show nothing and play no sound of its own: no simulation, no game picture, no
ambience, no music and no HUD.

#### Scenario: Session paused under the cinematic
- **WHEN** the cinematic is playing
- **THEN** no enemy, squadmate or physics body moves, and no game sound or HUD element plays or shows

### Requirement: The cinematic starts from black after the cold open
The cinematic SHALL start from black when the cold open hands off. If the session was not ready when the cold open
ended, the loading screen SHALL show until it is, and the cinematic SHALL then start from black.

#### Scenario: Session ready before the cold open ends
- **WHEN** the cold open's card has faded and the session is ready
- **THEN** the cinematic fades in from black with no loading screen between

#### Scenario: Slow load
- **WHEN** the cold open's card has faded and the session is not ready
- **THEN** the loading screen shows until it is, and the cinematic then starts from black

### Requirement: The cinematic fades into play
The cinematic SHALL end by cutting to black. Its closing sound MAY carry on over black for at most 4 s. The game SHALL
then fade in from black into first-person play, with the session unpaused, and no loading screen or click gate between.

#### Scenario: Handoff after the cut
- **WHEN** the cinematic cuts to black
- **THEN** its sound finishes over black, and the game fades into first-person play

### Requirement: Skipping the opening cinematic
Holding the skip input for the skip hold time SHALL end the cinematic, with the same prompt as the intro and the cold
open. Skipping SHALL stop the cinematic's sound and fade from black into play. Skipping the cold open SHALL NOT skip the
cinematic.

#### Scenario: Player skips the cinematic
- **WHEN** the player holds the skip input for the hold time during the cinematic
- **THEN** the cinematic's picture and sound stop and the game fades into play

#### Scenario: Player skips the cold open
- **WHEN** the player skips the cold open of an episode with an opening cinematic
- **THEN** the cinematic still plays once the session is ready

### Requirement: The cinematic is prepared during loading
The cinematic's models, textures and sounds SHALL be loaded, and its shader programs compiled, as a stage of the session
load. The cinematic SHALL compile no shader program for the first time while it plays. If its assets fail to load, the
session SHALL load without it, and the cold open SHALL hand off straight into play.

#### Scenario: No compile during the cinematic
- **WHEN** the cinematic plays from start to end with an empty shader cache at load
- **THEN** no shader program is compiled while it plays

#### Scenario: Cinematic assets fail
- **WHEN** the cinematic's room model fails to load during the session load
- **THEN** no error is shown for it, the session finishes loading, and the cold open hands off into play

### Requirement: The cinematic frees what it alone loaded
When the cinematic ends, is skipped or fails, every texture, model and sound it loaded that the session does not use
SHALL be freed before play begins.

#### Scenario: Memory after the handoff
- **WHEN** play has begun after the cinematic
- **THEN** no texture, geometry or audio buffer used only by the cinematic is still held

### Requirement: Reduced motion keeps focus changes and drops camera moves
With reduced motion on, the cinematic's camera SHALL NOT slide, pan or push in: each shot SHALL hold its final framing.
Focus changes, lighting changes and the actors' movements SHALL still play.

#### Scenario: Reduced motion on
- **WHEN** reduced motion is on and a shot's camera has keys that move it
- **THEN** the shot holds its final framing for its whole length

### Requirement: Subtitles follow the setting
Every spoken line in the cinematic SHALL show as a subtitle when subtitles are on, with the speaker's subtitle name.
Sound that carries no words a player could make out SHALL be captioned by a bracketed description, not by words.

#### Scenario: Subtitles on
- **WHEN** subtitles are on and a line plays
- **THEN** its text shows with its speaker's name, and an unintelligible voice shows as a bracketed caption

### Requirement: The cinematic can be viewed without starting an episode
A sandbox page SHALL play an opening cinematic on its own, from the start or from a chosen shot, without the title menu
or a save slot, so it can be reviewed while its episode is Coming soon.

#### Scenario: Reviewing from the sandbox
- **WHEN** a developer opens the cinematic's sandbox page and chooses a shot
- **THEN** the cinematic plays from that shot with its sound and subtitles
