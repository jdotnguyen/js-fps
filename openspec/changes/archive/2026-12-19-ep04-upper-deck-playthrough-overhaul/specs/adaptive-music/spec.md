## MODIFIED Requirements

### Requirement: The Upper Deck recalls Priya's theme

Episode 4 SHALL use the music bus for the watch rising, Danny's scare, an unfinished memory at the seat, its distorted return in Laundry and a sparse, much softer recollection on the railway. The score SHALL make room for dialogue and physical sounds, respect music volume and pause, and clear on teardown.

#### Scenario: Recognition and aftermath
- **WHEN** reviewing `ud_start`, `ud_security`, `ud_quarters`, `ud_window`, `ud_release`, `ud_laundry`, `ud_plant` and `ud_lock` in the browser
- **THEN** the power failure and first convulsion are clear before the watch cue, Danny has a distinct scare accent, the seat phrase breaks off, and the twisted theme accompanies Laundry
- **AND** no retired hallway attack cue plays and later calls and machinery remain intelligible

#### Scenario: A late lunch
- **WHEN** listening from `ud_rail` in the browser
- **THEN** footsteps and voices open the conversation alone and quiet felt piano with a restrained cello enters when Katie remembers moving seats
- **AND** only a few slowly spaced notes recall Priya, free of music-box attack, percussion and horror drone, with an unresolved decay into silence after Jay admits he was late and before the repair intercom

#### Scenario: Reload
- **WHEN** a scene is disposed or a checkpoint restored
- **THEN** previous cues stop and completed reveals do not repeat
