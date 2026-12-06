# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, wet ooze idle, and warehouse echoes`
- TO: `### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, and warehouse echoes`

## MODIFIED Requirements

### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, and warehouse echoes

Keeping `stalkerCatchRoar` unchanged, the Stalker's sounds SHALL be heavy and loud wherever it appears: heavy footsteps on concrete with a sharp attack and no tick, patter, scrape or onset hiss (lighter than the Juggernaut's, no hoof clack), a loud shriek when it is alerted, deep wing-beat swings, and one patrol/idle layer, a deep raptor-style purr (the wet oozing layer was removed after the 2026-12-06 audit: it sounded like a leak). In Freight Storage they SHALL carry `large_hall` reverb, and all but its steps SHALL carry wall/rack echo. Its sounds SHALL be muffled by the walls between it and Josh and SHALL fall off with distance, so that from rooms beyond the freight connectors it is faint or silent.

#### Scenario: Stalker patrols and hunts with echoing heavy-bass audio
- **WHEN** the live Stalker prowls, bounds, or reacts to a thrown distraction in Freight Storage
- **THEN** its heavy footsteps, deep bassy raptor purr, and distraction roar play loudly with heavy sub-bass and audible `large_hall` reverb
- **AND** its roar and other non-step sounds also carry wall/rack slapback echo tails

#### Scenario: Its steps carry weight
- **WHEN** the Stalker walks or runs on a concrete floor
- **THEN** each footstep is a heavy body's thud with a sharp, distinct attack ahead of its low body and a short tail, heavier when it runs, and lighter than the Juggernaut's
- **AND** its walking and running steps are one family of sounds: a walking step is a softer, slightly deeper version of a running one
- **AND** no footstep is a hoof-like clack, and no footstep or hand landing carries a claw tick, a scrape, a light patter, or a burst of high hiss at its start
- **AND** successive steps vary, drawn from several takes in several treatments

#### Scenario: Its claws scrape now and then
- **WHEN** the Stalker walks or runs for several steps
- **THEN** no claw scrape is heard on any step; its steps are the bass thuds alone (the scrape layer was removed after
  playtest, since its claws are not seen touching the floor)

#### Scenario: In the same room it is heard clean
- **WHEN** Josh is in Freight Storage while the Stalker walks or runs there
- **THEN** each step is heard unmuffled and once, with the room's reverb, and no delayed, filtered or detuned copy of it follows

#### Scenario: The wet idle sits under it
- **WHEN** the Stalker stands or prowls near Josh
- **THEN** only its breathing and purr are heard from it between steps, and no wet oozing or dripping loop plays

#### Scenario: It shrieks when alerted
- **WHEN** the Stalker hears a sound and turns toward it
- **THEN** it lets out a loud, piercing shriek from where it stands
- **AND** it shrieks no more often than once every few seconds, however many sounds it hears in that time

#### Scenario: Its swings sound huge
- **WHEN** the Stalker swings a claw wide in a sweep or a flail
- **THEN** the swing sounds like the beat of a huge dragon's wing: a deep whump of displaced air with a leathery snap
- **AND** no swing sounds like a thin whoosh or whistle

#### Scenario: It is heard across the hall
- **WHEN** the Stalker walks, runs, shrieks or swings 10 m from Josh
- **THEN** each sound is clearly audible over the hall's ambience and music
- **AND** every Stalker sound, including its purr and hand landings, measured at the same distance and gain, stays within a set range below its distraction roar

#### Scenario: Heard from beyond the hall
- **WHEN** the Stalker moves in Freight Storage while Josh is in the service corridor or the Sector Comms Post
- **THEN** its sounds are muffled and faint, never louder than the room's own speech and ambience
