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

### Requirement: When a cold open plays
A cold open belongs to an episode, named in that episode's data; Episodes 1 to 6 each have one. It SHALL play on every new
game of its episode started from the title menu, and when its Coming soon entry is chosen or its call is replayed from that
entry's screen, and at no other time: not on Continue, Load game, a restart after death, a new game of another episode,
continuing into the next episode, or a developer URL that loads a session directly.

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

#### Scenario: A Coming soon entry plays its own
- **WHEN** the player chooses Episode 5 while it is Coming soon
- **THEN** Episode 5's cold open plays, and no game starts

### Requirement: The cold open's order
On black, over radio static, the cold open SHALL show two short lines of text that place the scene and the channel. A radio call SHALL then play and end on a sudden hard cut (mid-word, right after a finished line and breach sound, or right after a finished line), followed by a silence. At most one short line of aftermath text SHALL follow, then a card naming how much later, or for the last episode how much earlier, the episode begins, and then the episode's opening (its intro or its opening cinematic) or, from a Coming soon entry, that entry's screen. It SHALL last about 25-55 s. Every line of its text SHALL come from its episode's data.

#### Scenario: Watching it through
- **WHEN** Episode 1's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, the Halcyon's call, the cut-off, the silence, the aftermath line and "THREE DAYS LATER" play in that order, and the intro then fades in on the dock

#### Scenario: Watching Episode 2's through
- **WHEN** Episode 2's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, the dive team's call, the cut-off, the silence, the aftermath line and "SEVENTEEN DAYS LATER" play in that order, and the opening cinematic then fades in

#### Scenario: Watching Episode 3's through
- **WHEN** Episode 3's cold open plays without a skip on a machine that loads in under 10 s
- **THEN** the text, Meridian's call, the breach cut-off, the silence, the aftermath line and "FOUR MONTHS LATER" play in that order, and the opening cinematic then fades in

#### Scenario: Watching a Coming soon episode's through
- **WHEN** Episode 6's cold open plays from its Coming soon entry without a skip
- **THEN** the text, the call, the cut-off, the silence, the aftermath line and "ONE DAY EARLIER" play in that order, and Episode 6's Coming soon screen then shows

#### Scenario: The cut-off
- **WHEN** the call ends
- **THEN** it stops hard with a squelch, the static stops, and at least 1.5 s of silence on black follows before any more text

### Requirement: The call does not name the bloom
The call SHALL be radio-processed voices of the people on the channel, in broken fragments, about 12-40 s long. It SHALL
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

### Requirement: Each episode's cold open reaches further back, until the last
Each episode's call SHALL take place earlier than the previous episode's, and its card SHALL name the real gap to the
episode's start. Episode 1's is the Halcyon on day -3 ("THREE DAYS LATER"). Episode 2's is TAG's dive team on the trench
wall on day -17 ("SEVENTEEN DAYS LATER"). Episode 3's is Station Meridian four months before ("FOUR MONTHS LATER").
Episode 4's is Station Anvil two years before ("TWO YEARS LATER"). Episode 5's is Kessler Deep six years before ("SIX YEARS
LATER"). Only the last episode's call MAY take place after its episode starts, and its card then says EARLIER: Episode 6's
is a day after ("ONE DAY EARLIER").

#### Scenario: The ladder holds
- **WHEN** the cold opens of every episode that has one are listed in episode order
- **THEN** each one's call is earlier than the one before it, except that the last episode's may come after its own start, and each card's gap and direction match its call's day

#### Scenario: A forward call before the last episode
- **WHEN** an episode that is not the last has a call that takes place after its start
- **THEN** the check fails and names that episode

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

### Requirement: Each line of a call is captioned with who says it
A call's subtitle SHALL be prefixed with the name of the speaker on that line, in the form "Name [radio]:". A line that
names no speaker SHALL use the episode's caller.

#### Scenario: Two sides of a channel
- **WHEN** TAG's operator answers in Episode 3's call with subtitles on
- **THEN** the line shows as "TAG [radio]:", and the lines before and after it as "Meridian [radio]:"

#### Scenario: One speaker
- **WHEN** Episode 1's call plays with subtitles on
- **THEN** every line shows as "Halcyon [radio]:"

### Requirement: Playing a call without a game
A call started from a Coming soon entry SHALL leave the menu by the same signal loss as New Game, SHALL NOT load a session or
show a loading screen, and SHALL end on that episode's Coming soon screen with the menu's backdrop and music restored.
Holding the skip input SHALL go to that screen at once. While it plays, menu input SHALL do nothing, and a second call
SHALL NOT start.

#### Scenario: Played through
- **WHEN** a Coming soon entry's call plays to the end
- **THEN** the episode's Coming soon screen shows with the menu backdrop and music back, and Back leads to the episode list

#### Scenario: Skipped
- **WHEN** the player holds skip during the call
- **THEN** the call stops and the Coming soon screen shows, with no loading screen

#### Scenario: Audio missing
- **WHEN** the call's clip cannot be fetched
- **THEN** its text and subtitles still play on silence, and the Coming soon screen follows

### Requirement: Episode 1's log says contact resumed
After the Halcyon's call is cut off, Episode 1's aftermath line SHALL report that contact resumed minutes later, that all was
reported well and that her arrival was rescheduled. It SHALL NOT say or hint who spoke.

#### Scenario: Reading the aftermath
- **WHEN** Episode 1's call has cut off and the silence has passed
- **THEN** "CONTACT RESUMED 03:19 · ALL WELL · ARRIVAL RESCHEDULED" shows, then "THREE DAYS LATER"

### Requirement: Episode 4's call is Station Anvil
Episode 4's call SHALL be a crew member of Station Anvil whispering from a crowd that has kept silent for two days, because
what is outside cannot see and listens. A calm TAG operator SHALL twice ask for a louder transmission, the second time far
too loudly, and the call SHALL be cut off during it. The aftermath line SHALL report the site closed with one live recovery
and the crew not recovered.

#### Scenario: What the player hears
- **WHEN** Episode 4's call has played
- **THEN** the player has heard that the crew must stay quiet, that the footsteps outside stopped, and TAG's loud voice cut dead, and has not heard an attack

### Requirement: Episode 5's call is Kessler Deep
Episode 5's call SHALL be a surveyor on Kessler Deep cheerfully telling Topside that they knocked three times on the floor
and something knocked four. The surveyor's own words SHALL then come back from the water, Topside SHALL ask for it to be kept
talking, and the call SHALL be cut off as it says the surveyor's name. The call SHALL play at 80% of its first speed, the whole
joined call alike, and Topside SHALL be slow to answer: a silence of over a second before each of his lines, and over two
seconds before "Keep it talking." The aftermath line SHALL report the site sealed and a replacement site approved, without
naming Thalassa.

#### Scenario: What the player hears
- **WHEN** Episode 5's call has played
- **THEN** the player has heard three knocks answered by four, the surveyor's own line replayed from deep water, and Topside unsurprised

### Requirement: Episode 6's call is the Halcyon coming home
Episode 6's call SHALL be the Halcyon asking her home port for a berth in Okafor's voice, reporting four aboard. Heins SHALL
break in to say there are three, and that Okafor closed the hatch from outside. Four knocks SHALL sound on the hull. Her plea
not to dock SHALL be lost to a dropout and then heard as the same recording without its first word, and the operator SHALL
grant the berth and welcome them home. The call SHALL play at 80% of its first speed, with about a second of silence between
one caller and the next.

#### Scenario: What the player hears
- **WHEN** Episode 6's call has played
- **THEN** the player has heard Heins say "Don't let us dock.", then the same recording say "Let us dock.", then the harbour grant the berth

#### Scenario: What the captions give away
- **WHEN** Episode 6's call plays with subtitles on
- **THEN** every line in a borrowed voice is captioned "Halcyon [radio]:", and only Heins's own lines are captioned "Heins [radio]:"

#### Scenario: Lead and aftermath
- **WHEN** Episode 6's cold open plays
- **THEN** its second lead line is Episode 1's, word for word, and its aftermath line reports the Halcyon docked, met by N. Cousineau, with four aboard
