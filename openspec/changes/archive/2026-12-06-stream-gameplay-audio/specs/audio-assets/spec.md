## ADDED Requirements

### Requirement: Recorded gameplay cues are ready for the chosen destination
The session SHALL prepare recordings for immediately available actions, audible rooms and active scenes before releasing player control. As play advances it SHALL prepare upcoming room and scene cues before their first possible use, including offscreen and station-wide cues. Background requests SHALL be limited to those needs.

#### Scenario: New game and checkpoint entry
- **WHEN** a player starts Research Wing or restores directly into a decontamination sequence
- **THEN** each available scripted recording, including the radio, lock and spray when applicable, starts on its authored cue even if the player takes the fastest valid path
- **AND** unrelated encounter banks are absent from the opening queue

#### Scenario: Nearby encounters and backtracking
- **WHEN** the player approaches an encounter, reverses direction, or triggers a remote scene
- **THEN** immediate actions and their valid variations remain playable and the upcoming cues are prepared for the reachable path or active scene

### Requirement: Requests for one recording share decode work
Within one audio engine and gameplay buffer lifetime, concurrent and subsequent requests for the same resolved URL SHALL share one successful fetch and decode. Each sound SHALL retain its variant ordering and playback settings.

#### Scenario: Overlapping callers and aliases
- **WHEN** two overlapping banks request the same recording, including under different names
- **THEN** both use the same decoded buffer with a single fetch and decode

#### Scenario: Failure and teardown
- **WHEN** a load fails or completes after its gameplay buffers were released
- **THEN** failure preserves the existing fallback and permits a later retry, and a stale completion cannot populate a later session
