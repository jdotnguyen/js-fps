## MODIFIED Requirements

### Requirement: Recorded gameplay cues are ready for the chosen destination
The session SHALL prepare recordings for immediately available actions, audible rooms and active scenes before releasing player control. As play advances it SHALL prepare upcoming room and scene cues before their first possible use, including offscreen and station-wide cues. This SHALL include scripted enemies and interactable controls absent from room spawn tables. Background requests SHALL be limited to those needs.

#### Scenario: New game and checkpoint entry
- **WHEN** a player starts Research Wing or restores directly into a decontamination sequence
- **THEN** each available scripted recording, including the radio, lock and spray when applicable, starts on its authored cue even if the player takes the fastest valid path
- **AND** unrelated encounter banks are absent from the opening queue

#### Scenario: Nearby encounters and backtracking
- **WHEN** the player approaches an encounter, reverses direction, or triggers a remote scene
- **THEN** immediate actions and their valid variations remain playable and the upcoming cues are prepared for the reachable path or active scene

#### Scenario: A scripted squad volley with no enemies
- **WHEN** the player continues from the Arrival Terminal checkpoint, whose rooms spawn no enemy
- **THEN** the squad's gunshot is ready before the finale's first volley

#### Scenario: Upper Deck without a warm cache
- **WHEN** entering any Upper Deck section from New Game, a direct jump or a checkpoint without earlier splash or episode audio
- **THEN** all immediately usable recorded cues and their variants are prepared, including scripted infected, scare effects, bulkhead, motor controls, breaker throw and trip, radio connection and lift impacts
- **AND** Mina’s approaching threat and interruption are prepared before her call can run

#### Scenario: Fail one recording
- **WHEN** one such recording fails to decode
- **THEN** an available fallback plays or the cue ends safely with one warning, without holding up other sounds, controls or story progress
