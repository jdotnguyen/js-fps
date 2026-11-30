# Spec Delta

## MODIFIED Requirements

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
