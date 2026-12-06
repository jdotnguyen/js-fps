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
A cold open belongs to an episode, named in that episode's data; Episodes 1, 2 and 3 each have one. It SHALL play on every new
game of its episode started from the title menu, and at no other time: not on Continue, Load game, a restart after
death, a new game of another episode, continuing into the next episode, or a developer URL that loads a session
directly.

#### Scenario: Debug jump
- **WHEN** the game opens with `?debug&jump=` or `?seq=`
- **THEN** the session loads without the cold open

#### Scenario: Continuing into the next episode
- **WHEN** the player chooses Continue at the end of Episode 1's credits
- **THEN** the next episode starts without Episode 1's cold open or its own

#### Scenario: Each episode plays its own
- **WHEN** the player starts a new game of Episode 2
- **THEN** Episode 2's cold open plays, not Episode 1's

#### Scenario: Episode 3 plays its own
- **WHEN** the player starts a new game of Episode 3
- **THEN** Episode 3's cold open plays, not Episode 1's or Episode 2's

### Requirement: The cold open's order
On black, over radio static, the cold open SHALL show two short lines of text that place the scene and the channel. A distressed radio call SHALL then play and end on a sudden hard cut (either mid-word or right after a finished line and breach sound), followed by a silence. At most one short line of aftermath text SHALL follow, then a card naming how much later the episode begins, and then the episode's opening (its intro or its opening cinematic). It SHALL last about 25-35 s. Every line of its text SHALL come from its episode's data.

#### Scenario: Watching it through
- **WHEN** Episode 1's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, the Halcyon's call, the cut-off, the silence, the aftermath line and "THREE DAYS LATER" play in that order, and the intro then fades in on the dock

#### Scenario: Watching Episode 2's through
- **WHEN** Episode 2's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, the dive team's call, the cut-off, the silence, the aftermath line and "SEVENTEEN DAYS LATER" play in that order, and the opening cinematic then fades in

#### Scenario: Watching Episode 3's through
- **WHEN** Episode 3's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, Meridian's call, the breach cut-off, the silence, the aftermath line and "FOUR MONTHS LATER" play in that order, and the opening cinematic then fades in

#### Scenario: The cut-off
- **WHEN** the call ends
- **THEN** it stops hard with a squelch, the static stops, and at least 1.5 s of silence on black follows before any more text

### Requirement: The call does not name the bloom
The call SHALL be radio-processed voices of the people on the channel, in broken fragments, about 12-22 s long. It SHALL
describe only what they saw and heard. It SHALL NOT say what the threat is or where it came from. Its words SHALL show
as subtitles when subtitles are on, with dropouts shown as breaks and any non-speech sound cues (such as a roar or
screaming) shown as unprefixed bracketed captions.

#### Scenario: Subtitles on
- **WHEN** subtitles are on during the call
- **THEN** its fragments show as subtitles in time with the audio, with the gaps marked

#### Scenario: Non-speech sound caption
- **WHEN** subtitles are on during a non-speech breach cue in the call
- **THEN** the bracketed sound caption shows without the caller's radio name prefix

### Requirement: The cold open stays smooth while the session loads
The session SHALL load while the cold open plays. The cold open's text, static and audio SHALL keep their timing and play
without visible stutter through every loading stage. The cold open SHALL NOT use the 3D renderer.

#### Scenario: Load stalls under the cold open
- **WHEN** a loading stage blocks the main thread for a moment during the cold open
- **THEN** no line of text or audio plays late against the others, and the static keeps moving

### Requirement: A ready session waits for the cold open
A session that finishes loading during the cold open SHALL show nothing and play nothing until the cold open hands off.
The episode's opening, its intro or its opening cinematic, SHALL then start from black.

#### Scenario: Load finishes mid-call
- **WHEN** the session is ready while the call is still playing
- **THEN** no game picture, ambience or music shows or plays until the cold open's card has faded, then the episode's opening starts

### Requirement: Skipping the cold open
Holding the skip input for the skip hold time SHALL end the cold open, using the same prompt as the intro. If the session
is ready, the episode's opening SHALL start. If not, the loading screen SHALL show at the current progress until it is
ready, and then fade into the episode's opening. Skipping the cold open SHALL NOT skip the intro or the opening cinematic.

#### Scenario: Skip before the load is done
- **WHEN** the player holds skip 3 s into the cold open while the session is still loading
- **THEN** the cold open fades out, the loading screen shows the current progress, and the episode's opening starts when the load completes

#### Scenario: Skip after the load is done
- **WHEN** the player holds skip once the session is ready
- **THEN** the episode's opening starts from black without a loading screen

### Requirement: A slow load falls back to the loading screen
If the session is not ready when the cold open ends, the loading screen SHALL show at the current progress until it is,
then fade into the episode's opening. If the load fails during the cold open, the cold open SHALL stop and the load error
SHALL show.

#### Scenario: Load still running at the end
- **WHEN** the cold open's card has faded and the session is not ready
- **THEN** the loading screen shows until it is, then the episode's opening starts

#### Scenario: Load fails
- **WHEN** a required asset fails to load while the cold open plays
- **THEN** the cold open stops and the readable load error shows

### Requirement: Each episode's cold open reaches further back
Each episode's call SHALL take place earlier than the previous episode's, and its card SHALL name the real gap to the
episode's start. Episode 1's is the Halcyon on day -3 ("THREE DAYS LATER"). Episode 2's is TAG's dive team on the trench
wall on day -17 ("SEVENTEEN DAYS LATER"). Episode 3's is Station Meridian four months before ("FOUR MONTHS LATER").

#### Scenario: The ladder holds
- **WHEN** the cold opens of every episode that has one are listed in episode order
- **THEN** each one's call is earlier than the one before it, and each card's gap matches its call's day

### Requirement: Episode 2's call is the trench dive team
Episode 2's call SHALL be TAG's dive team on the trench wall, over helmet comms with their surface control, on the
expedition's last day. A diver SHALL bring up the fourth core and find it warm. Something SHALL then show on the wall in
their lights, and the call SHALL be cut off mid-word. The aftermath line SHALL say the cores were recovered and the dive
team was not.

#### Scenario: What the player hears
- **WHEN** Episode 2's call has played
- **THEN** the player has heard the fourth core called warm and the divers turn their lights onto something, and has not heard what it was

### Requirement: Episode 3's call is Station Meridian
Episode 3's call SHALL take place on Station Meridian's held emergency channel four months before Thalassa's outbreak.
A Meridian crew member SHALL hail an arriving TAG vessel about their held distress relay and survivors, and a calm TAG
operator SHALL reply in passive voice that the vessel is for lower-bay recovery, not evacuation. The caller SHALL finish
their angry and terrified lines before a breach, the Vault B specimen's roar, and screaming overload and stutter out
into the squelch.

#### Scenario: What the player hears
- **WHEN** Episode 3's call has played
- **THEN** the player has heard Meridian's distress relay called held by HQ, TAG's refusal to evacuate in favor of lower-bay recovery, the caller's complete angry/terrified lines without a mid-word cutoff, and an overdriven, rapidly stuttering metallic breach, roar, and screaming cutting dead on the squelch
- **AND** neither speaker names the bloom or explains what the creature is

#### Scenario: Lead and aftermath cards
- **WHEN** Episode 3's cold open plays
- **THEN** the lead lines place Station Meridian's held emergency channel, the aftermath line reports Station Meridian closed with one live recovery and the crew not recovered, and the final card reads "FOUR MONTHS LATER"

### Requirement: Episode 2's call is paced to be followed
Episode 2's dive-team call SHALL play 20% slower than its first bake: the whole joined call, voices, pauses and dropouts
alike, at 0.8 of that speed, so it runs about 18 s instead of about 14.5 s. Its subtitles SHALL stay in step, each
cue's start and end 1.25 times what they were, and the call SHALL still end hard on the clipped "ov—" with the squelch.

#### Scenario: Hearing Episode 2's call
- **WHEN** a New Game of Episode 2 plays its cold open
- **THEN** the divers and Control speak noticeably slower than before, each subtitle shows while its words are heard,
  and the squelch still lands on the cut-off "ov—"
