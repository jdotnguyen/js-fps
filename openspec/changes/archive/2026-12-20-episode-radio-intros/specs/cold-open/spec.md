# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The cold open plays on New Game only`
- TO: `### Requirement: When a cold open plays`
- FROM: `### Requirement: Each episode's cold open reaches further back`
- TO: `### Requirement: Each episode's cold open reaches further back, until the last`

## MODIFIED Requirements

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

## ADDED Requirements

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
