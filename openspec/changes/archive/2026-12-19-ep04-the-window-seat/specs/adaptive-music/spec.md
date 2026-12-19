## ADDED Requirements

### Requirement: The Upper Deck recalls Priya's theme
Episode 4 SHALL use the music bus for a staged Muster cue, an unfinished quotation of Priya's Medbay music at the seat, its disturbing return in the hall and a resolved railway reprise. The score SHALL leave room for dialogue and clear on teardown.

#### Scenario: Recognition and aftermath
- **WHEN** reviewing `ud_start`, `ud_quarters`, `ud_release`, `ud_plant`, `ud_lock` and `ud_rail`
- **THEN** the watch's rise has musical weight, the melody breaks off at the window, changes at the hallway reveal, darkens through Laundry, Plant and Operations and completes after Jay remembers the seat

#### Scenario: Reload
- **WHEN** a scene is disposed or a checkpoint restored
- **THEN** previous cues stop and completed reveals do not repeat
