## MODIFIED Requirements

### Requirement: Local channel
Lines on the `local` channel SHALL be positioned at the speaker's head using equal-power spatial panning (`equalpower`) and follow the room reverb, and SHALL follow the speaker's head while it moves. They SHALL keep a generous full-loudness proximity radius (`~4 m`) and a gentle distance rolloff (`~0.6`) so nearby speakers — including someone standing `1 m` behind the player or speaking from across the same room — remain clearly audible without losing left/right spatial placement. They SHALL be heard through the station as the voice propagation requirement describes. A local line SHALL play centred only when its speaker is deliberately disembodied; every other local speaker SHALL have a body in the level.

#### Scenario: Squadmate behind the player
- **WHEN** Okafor or Giles speaks on the local channel while standing `1 m` behind the player in the same room
- **THEN** his voice comes from his head height at full conversational loudness with no behind-the-head high-frequency muffling, carrying the room's reverb and updating left/right as the player turns

#### Scenario: Giles across the security office
- **WHEN** Giles speaks from the security console (`~6 m` away) or the armory panel (`~7 m` away) in `R07` while the player faces the glass
- **THEN** his lines (`sec_giles_10`, `sec_giles_12`) remain clearly intelligible at conversational loudness without requiring a per-line gain hack or voice projection

#### Scenario: Director in his office
- **WHEN** Hale says his office lines while the player stands in the doorway
- **THEN** his voice comes from Hale's head in the office, not from the centre of the player's head

### Requirement: Voices carry through the station
A local voice SHALL travel from its speaker to the player through rooms and doorways. In the same room, or through an open doorway, it SHALL keep full loudness within its `~4 m` proximity radius and fade gently with distance beyond that (`rolloff ~0.6`). Each room boundary on the way SHALL make it duller and quieter, and a closed door much more so. Three or more boundaries away, or more than about 30 m along the way, it SHALL be silent. Glass between adjacent rooms SHALL dull it only slightly, except sealed observation glass, which SHALL muffle it at least as much as a closed door.

#### Scenario: Next room, door open
- **WHEN** Giles talks in the next room with the door between them open
- **THEN** the player hears him slightly muffled and quieter than in the same room, still clearly from Giles's side

#### Scenario: Behind a closed door
- **WHEN** a speaker talks in the next room with the door closed
- **THEN** the voice is strongly muffled and quiet, and becomes clear when the door opens

#### Scenario: Across the station
- **WHEN** Hale speaks in his office while the player is in the dive bay
- **THEN** nothing of his voice is heard

#### Scenario: Walking away mid-line
- **WHEN** the player walks out of a room while a line is playing in it
- **THEN** the voice dulls and fades as boundaries are crossed, during the line, not only at its next line

#### Scenario: Voss behind the sealed glass
- **WHEN** Voss speaks or screams in Lab B while the player stands in the gallery with the Lab B intercom live
- **THEN** her voice comes mainly from the intercom speaker, her direct voice through the glass is faint and dull, and her subtitle shows
