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
episode). Episode 1's credits SHALL look and sound as they do now.

#### Scenario: Finishing Episode 1
- **WHEN** Episode 1 ends
- **THEN** Episode 1's headline cards, post-credits scene and roll play exactly as before episodes existed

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
