# end-credits Specification

## Purpose
Defines the presentation and audio handoff of the in-game end credits overlay, including how music carries from the ending surveillance stinger into the credits and transitions back to the title menu.

## Requirements

### Requirement: Surveillance stinger music continues into the end credits
When the slice finishes and opens the end credits directly (`instant`), the active surveillance score (`labB` `kill:still` from `stinger_priya`) SHALL continue playing seamlessly underneath the headline cards rather than cutting to silence or starting the menu theme. It SHALL fade out under the last headline card, before the post-credits scene (post-credits-scene spec). The menu theme SHALL stay held silent until the post-credits scene ends; it SHALL then fade in under the scrolling credits.

#### Scenario: Seamless carry from CAM 04 stinger to credits
- **WHEN** `stinger_priya` finishes and triggers `endSlice` -> `showCredits({ instant: true })` while `labB` `kill:still` is playing
- **THEN** the `labB` `kill:still` score continues playing without interruption underneath the headline cards
- **AND** the menu theme does not start while the headline cards or the post-credits scene are showing

#### Scenario: The score gives way to the scene
- **WHEN** the last JUSTIN NGUYEN card fades out
- **THEN** the surveillance score has faded to silence before "TAG HEADQUARTERS" appears

#### Scenario: The main theme carries the scroll
- **WHEN** the post-credits scene cuts to black on its bass hit, or is skipped because it failed to load
- **THEN** the title menu theme fades in under the scrolling credits

#### Scenario: Returning to the title when credits close
- **WHEN** the end credits finish or are closed by the player
- **THEN** any surveillance score still playing fades out over ~3 s (`fadeOutAll`) and the title menu theme plays on the title, fading in over the same duration if it was not already playing

### Requirement: End credits fade in over the stinger blackout
After `stinger_priya` holds on green static for 2.8 s and cuts to black (`s: 0`), it SHALL hold on black for 3 s while the surveillance score continues before calling `endSlice`. When triggered by `endSlice`, the end credits SHALL fade in smoothly over the black frame (`fromSlice: true`, starting on the director credit) and only then return the underlying session to the title screen once opaque, without playing the title menu open sting while the credits are visible.

#### Scenario: Clean fade from blackout to credits
- **WHEN** `stinger_priya` holds on static for 2.8 s, cuts to black, holds for 3 s, and calls `endSlice`
- **THEN** the end credits fade in smoothly over the black frame with no frame of the game world or title menu visible in between and no menu open sting

### Requirement: Escape on the closing credits goes to the main menu
Pressing Escape on the credits that end an episode SHALL end the session and show the main menu, at any point after
they open, including while they are still fading in, while the post-credits scene plays and while the next-episode
choice shows. The game world SHALL NOT be shown again. The episode stays recorded as finished.

#### Scenario: Skipping while they fade in
- **WHEN** the player presses Escape before the end credits are fully opaque
- **THEN** the session is gone and the main menu is shown, with no frame of the game world

#### Scenario: Skipping during the roll
- **WHEN** the player presses Escape during the credit roll after the slice
- **THEN** the main menu is shown

#### Scenario: Skipping during the post-credits scene
- **WHEN** the player presses Escape while the post-credits scene plays
- **THEN** the scene stops with its sound, and the main menu is shown

#### Scenario: Escape on the next-episode choice
- **WHEN** the player presses Escape while Continue and Main menu show
- **THEN** the main menu is shown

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

### Requirement: Credits on the title menu cover finished episodes
**Credits** on the title menu SHALL offer the credits of finished episodes only. With one finished episode, or none, it
SHALL play Episode 1's credits directly, as now. With more than one, it SHALL show a list of the finished episodes and
play the chosen one's credits, without its post-credits scene.

#### Scenario: Only Episode 1 exists
- **WHEN** the player chooses Credits on the title menu
- **THEN** Episode 1's credits roll with no list first

#### Scenario: Two finished episodes
- **WHEN** the player has finished Episodes 1 and 2 and chooses Credits
- **THEN** a list offers Episode 1 and Episode 2, and an unfinished Episode 3 is not listed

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

### Requirement: Episode 3's credits play over pure ambient noise with its own scene
At the end of Episode 3, no score SHALL carry under the credits and the title menu theme SHALL stay silent until the credits close. Episode 3's `credits.json` SHALL name its own unique `postCredits` scene (`relay_buoy`) registered in the shell, carrying pure deep-sea and Relay Dome ambient audio (no music) under the headline cards, buoy-ascent stillness shot, and roll while crediting exactly the attributed models and animations Episode 3 loads.

#### Scenario: Episode 3 credits satisfy episode uniqueness and asset attribution rules
- **WHEN** `creditsEpisodes.test.ts` and `creditsUsage.test.ts` validate all playable episodes including `ep03`
- **THEN** `ep03` names its own unique `relay_buoy` scene, shares no scene with Episodes 1 or 2, and credits every attributed 3D model and animation dataset it loads with zero missing or unused rows

#### Scenario: Ambient-only audio treatment during Episode 3 credits
- **WHEN** Episode 3 finishes and opens its credits via browser playtest jump `?jump=relay_climax`
- **THEN** deep-sea hull/dome ambience carries seamlessly underneath the headline cards, buoy-ascent scene, and credit roll with zero music and the title menu theme silent until the credits close (at which point ambience fades out and the menu theme returns cleanly)
