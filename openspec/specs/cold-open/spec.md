# cold-open Specification

## Purpose

The New Game opening before the intro: the menu tears into static, a distress call from the Halcyon plays on black three
days before it docks, and it runs while the session loads, handing off into the intro.

## Requirements

### Requirement: New game leaves the menu by signal loss
Choosing a difficulty under **New game** SHALL close the title menu with a signal loss: the menu jitters and tears into
static over about 1.2 s, and the menu music is muffled and fades out. The static SHALL carry straight on into the cold
open. **Continue** and **Load game** SHALL close the menu as they do now.

#### Scenario: Starting a new game
- **WHEN** the player picks a difficulty under New game
- **THEN** the menu breaks up into static, the menu music muffles and fades, and the cold open's static follows with no frame of the menu or a loading screen between

#### Scenario: Loading a save
- **WHEN** the player chooses Continue or a save under Load game
- **THEN** no signal loss or cold open plays, and the loading screen shows as before

#### Scenario: Reduced motion and reduced flashing
- **WHEN** reduced motion or reduced flashing is on
- **THEN** the menu crossfades into the static without jitter, tears or flicker

### Requirement: The cold open plays on New Game only
A cold open belongs to an episode, named in that episode's data; Episode 1 has this one. It SHALL play on every new
game of its episode started from the title menu, and at no other time: not on Continue, Load game, a restart after
death, a new game of another episode, continuing into the next episode, or a developer URL that loads a session
directly.

#### Scenario: Debug jump
- **WHEN** the game opens with `?debug&jump=` or `?seq=`
- **THEN** the session loads without the cold open

#### Scenario: Continuing into the next episode
- **WHEN** the player chooses Continue at the end of Episode 1's credits
- **THEN** the next episode starts without Episode 1's cold open

### Requirement: The cold open's order
On black, over radio static, the cold open SHALL show two short lines of text that place the scene and announce an
unscheduled contact on an open channel. A distressed radio call from the Halcyon's crew SHALL then play and be cut off
mid-word, followed by a silence. At most one short line of aftermath text SHALL follow, then "THREE DAYS LATER", and then
the intro. It SHALL last about 25-28 s.

#### Scenario: Watching it through
- **WHEN** the cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, the call, the cut-off, the silence, the aftermath line and "THREE DAYS LATER" play in that order, and the intro then fades in on the dock

#### Scenario: The cut-off
- **WHEN** the call ends
- **THEN** it stops mid-word with a squelch, the static stops, and at least 1.5 s of silence on black follows before any more text

### Requirement: The call does not name the bloom
The call SHALL be a radio-processed voice of the Halcyon's crew, in broken fragments, about 14 s long. It SHALL
describe only what the crew saw and heard. It SHALL NOT say what the threat is or where it came from. Its words SHALL show
as subtitles when subtitles are on, with dropouts shown as breaks.

#### Scenario: Subtitles on
- **WHEN** subtitles are on during the call
- **THEN** its fragments show as subtitles in time with the audio, with the gaps marked

### Requirement: The cold open stays smooth while the session loads
The session SHALL load while the cold open plays. The cold open's text, static and audio SHALL keep their timing and play
without visible stutter through every loading stage. The cold open SHALL NOT use the 3D renderer.

#### Scenario: Load stalls under the cold open
- **WHEN** a loading stage blocks the main thread for a moment during the cold open
- **THEN** no line of text or audio plays late against the others, and the static keeps moving

### Requirement: A ready session waits for the cold open
A session that finishes loading during the cold open SHALL show nothing and play nothing until the cold open hands off.
The intro SHALL then start from black.

#### Scenario: Load finishes mid-call
- **WHEN** the session is ready while the call is still playing
- **THEN** no game picture, ambience or music shows or plays until "THREE DAYS LATER" has faded, then the intro starts

### Requirement: Skipping the cold open
Holding the skip input for the skip hold time SHALL end the cold open, using the same prompt as the intro. If the session
is ready, the intro SHALL start. If not, the loading screen SHALL show at the current progress until it is ready, and then
fade into the intro. Skipping the cold open SHALL NOT skip the intro.

#### Scenario: Skip before the load is done
- **WHEN** the player holds skip 3 s into the cold open while the session is still loading
- **THEN** the cold open fades out, the loading screen shows the current progress, and the intro starts when the load completes

#### Scenario: Skip after the load is done
- **WHEN** the player holds skip once the session is ready
- **THEN** the intro starts from black without a loading screen

### Requirement: A slow load falls back to the loading screen
If the session is not ready when the cold open ends, the loading screen SHALL show at the current progress until it is,
then fade into the intro. If the load fails during the cold open, the cold open SHALL stop and the load error SHALL show.

#### Scenario: Load still running at the end
- **WHEN** "THREE DAYS LATER" has faded and the session is not ready
- **THEN** the loading screen shows until it is, then the intro starts

#### Scenario: Load fails
- **WHEN** a required asset fails to load while the cold open plays
- **THEN** the cold open stops and the readable load error shows
