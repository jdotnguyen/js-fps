# Spec Delta

## MODIFIED Requirements

### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, wet ooze idle, and warehouse echoes

Keeping `stalkerCatchRoar` unchanged, the Stalker's sounds SHALL be heavy and loud wherever it appears: heavy bass footsteps on concrete with no tick, patter or scrape (lighter than the Juggernaut's, no hoof clack), a loud shriek when it is alerted, deep wing-beat swings, and two patrol/idle layers (a wet oozing sound kept well under its steps, and a deep raptor-style purr). In Freight Storage they SHALL carry `large_hall` reverb and wall/rack echo. Its sounds SHALL be muffled by the walls between it and Josh and SHALL fall off with distance, so that from rooms beyond the freight connectors it is faint or silent.

#### Scenario: Stalker patrols and hunts with echoing heavy-bass audio
- **WHEN** the live Stalker prowls, bounds, or reacts to a thrown distraction in Freight Storage
- **THEN** its heavy footsteps, wet oozing idle, deep bassy raptor purr, and distraction roar play loudly with heavy sub-bass and audible `large_hall` reverb + wall/rack slapback echo tails

#### Scenario: Its steps carry weight
- **WHEN** the Stalker walks or runs on a concrete floor
- **THEN** each footstep is a deep bass thud of a heavy body, heavier when it runs, and lighter than the Juggernaut's
- **AND** no footstep is a hoof-like clack, and no footstep or hand landing carries a claw tick, a scrape or a light patter

#### Scenario: Its claws scrape now and then
- **WHEN** the Stalker walks or runs for several steps
- **THEN** no claw scrape is heard on any step; its steps are the bass thuds alone (the scrape layer was removed after
  playtest, since its claws are not seen touching the floor)

#### Scenario: The wet idle sits under it
- **WHEN** the Stalker stands or prowls near Josh
- **THEN** its wet oozing idle is heard under its breathing and purr, quieter than its steps at the same distance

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
- **AND** every Stalker sound, including its idle layers and hand landings, measured at the same distance and gain, stays within a set range below its distraction roar

#### Scenario: Heard from beyond the hall
- **WHEN** the Stalker moves in Freight Storage while Josh is in the service corridor or the Sector Comms Post
- **THEN** its sounds are muffled and faint, never louder than the room's own speech and ambience

### Requirement: The Stalker charges the closing gate
When Josh crosses the grille into the vestibule and the grille closes behind him, the Stalker SHALL come for the grille and slam into its bars once it reaches them. It SHALL then turn back into the hall, and once it is out of Josh's view it SHALL be put to rest for the rest of Josh's act: silent, never shown again, and never moved while seen. The slam SHALL be seen and heard from the vestibule.

#### Scenario: Watching it come
- **WHEN** Josh crosses the grille and turns to watch the hall while the Stalker is in view
- **THEN** it runs at the grille in plain sight and slams into the bars, which shake with a heavy metal impact

#### Scenario: Backing into the vestibule
- **WHEN** Josh backs through the grille watching it, and the Stalker is out of sight
- **THEN** it comes from the dark along one side of the hall and comes into view from that side before it slams the bars
- **AND** it never appears in the open in front of him

#### Scenario: After the slam
- **WHEN** the Stalker has slammed the grille and Josh walks on to the service corridor and the Sector Comms Post
- **THEN** it has turned away into the dark and is no longer heard
