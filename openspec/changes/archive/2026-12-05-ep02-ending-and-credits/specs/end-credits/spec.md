# Spec Delta

## MODIFIED Requirements

### Requirement: Each episode ends on its own credits
The credits that open at the end of an episode SHALL be that episode's own (content-layout spec: credits authored per
episode), with that episode's own scenes, if it has any. An episode's credits SHALL never play another episode's scene.
Episode 1's credits SHALL look and sound as they do now.

#### Scenario: Finishing Episode 1
- **WHEN** Episode 1 ends
- **THEN** Episode 1's headline cards, post-credits scene and roll play exactly as before episodes existed

#### Scenario: Finishing Episode 2
- **WHEN** Episode 2 ends
- **THEN** Episode 2's headline cards and roll play with its Security Room scenes (security-room-scene spec), and the Topside call does not play

## ADDED Requirements

### Requirement: Credits can open on a scene
An episode's ending credits SHALL be able to open on a scene that covers the screen before the first headline card,
entered and left by hard cuts. Escape during it SHALL behave as on the rest of the credits. While it plays, the credits'
visor and controls SHALL be hidden.

#### Scenario: Escape during the opening scene
- **WHEN** the player presses Escape during a scene that opens the credits
- **THEN** the scene stops with its sound and the main menu is shown

### Requirement: A scene can interrupt the roll
An episode's ending credits SHALL be able to cut away from the scrolling roll part way through to a scene. The roll SHALL
pause where it is, hidden, and SHALL resume from the same place when the scene ends. Both cuts SHALL be hard cuts.
Fast-forwarding the roll SHALL NOT skip the scene. The roll SHALL NOT be considered ended while the scene plays.

#### Scenario: The roll pauses
- **WHEN** the roll reaches a mid-roll scene and the scene ends
- **THEN** the roll reappears at the line it showed at the cut and scrolls on from there

#### Scenario: Fast-forward over the point
- **WHEN** the player holds fast-forward through the point where the scene is set
- **THEN** the scene still plays at that point

#### Scenario: The scene fails
- **WHEN** a mid-roll scene cannot play
- **THEN** the roll does not pause and scrolls on with no error on screen

### Requirement: Episode 2's credits carry the office radio
At the end of Episode 2, no score SHALL be carried under the credits, and the menu theme SHALL be held silent from the
cut until the credits close. The only music SHALL be the Security Room's tinny TAG FM 1 (security-room-scene spec).

#### Scenario: Under the headline cards
- **WHEN** Episode 2's headline cards play after its ending
- **THEN** the tinny TAG FM 1 is heard and neither the menu theme nor any score plays

### Requirement: No two episodes end on the same credits
Every playable episode's ending credits SHALL have a scene of its own and a music treatment of its own. No two episodes
SHALL share a credits scene, and no episode SHALL reuse an earlier episode's credits sequence or the music that carries
it. Episode 1's are the carried score into the menu theme around the Topside call. Episode 2's are the office radio
throughout, around the Security Room.

#### Scenario: A new episode reuses a scene
- **WHEN** a playable episode's credits name a scene another episode's credits already use, or name none
- **THEN** the checks fail and name both episodes, or the episode without a scene

#### Scenario: Episodes 1 and 2
- **WHEN** Episodes 1 and 2 are each finished
- **THEN** their ending credits differ in scene, in where the scene sits in the credits, and in the music under them

### Requirement: An episode credits exactly the third-party assets it uses
Each episode's credited 3D models and animations SHALL be exactly the attributed ones that the episode loads: its
levels' props and pieces, its cast and creature bodies, and its scenes. No attributed asset the episode loads SHALL be
missing, and no asset it does not load SHALL be listed.

#### Scenario: Episode 2's models
- **WHEN** Episode 2's credits are checked against what it loads
- **THEN** they list Josh's body and the Juggernaut, and do not list the Topside loft or the Oni Mask

#### Scenario: An uncredited prop
- **WHEN** an attributed prop is added to an Episode 2 room without adding it to Episode 2's credits
- **THEN** the checks fail and name the asset and the episode

#### Scenario: A credit for something unused
- **WHEN** an episode's credits list an attributed model the episode never loads
- **THEN** the checks fail and name the asset and the episode

### Requirement: Episode 2's credit roll
Episode 2's credits SHALL have headline cards of its own: the director cards, and a music card naming only Episode 2's
music. No episode card SHALL come between the ending and the director card. Its roll SHALL list the music it uses, a Likeness section in
Episode 1's format that names Josh Burrill as "Research Scientist Dr. Josh Burrill" alongside the cast likenesses the
episode shows, and the third-party assets it uses (see above).

#### Scenario: Its own cards
- **WHEN** Episode 2's headline cards play
- **THEN** the first card after the blackout is `DIRECTED & CREATED BY`, and its music card names no track Episode 2 does not play

#### Scenario: Josh's likeness
- **WHEN** Episode 2's roll shows its Likeness section
- **THEN** it lists "Research Scientist Dr. Josh Burrill — Josh Burrill" in the same layout as Episode 1's Katie Heins and August Giles rows

#### Scenario: Josh's body model
- **WHEN** Episode 2's roll shows its 3D models
- **THEN** it lists "Nathan Animated 003 - Walking 3D Man" by Renderpeople, and every other attributed model the episode loads
