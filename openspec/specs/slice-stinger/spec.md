# slice-stinger Specification

## Purpose
Defines the scene after the slice's title card: a fullscreen medical bay security feed showing that the bloom has turned
Priya's body, which ends the slice on a second shock.

## Requirements

### Requirement: The feed shows her corpse
After the title card, a fullscreen security feed labelled for the medical bay (CAM 04) SHALL show Priya's body slumped (`corpseSlumped`) at the base of the centre pane (`priya_rest`, `yaw: 180`, back against the glass and legs extending into R08), still, surrounded by her R08 blood pools and cracked/bloodied glass. No other figure SHALL be in the room.

#### Scenario: Opening frame
- **WHEN** the feed fades in (whether reached through play or restored via save/debug jump)
- **THEN** Priya's body sits slumped against the centre pane at `priya_rest` facing into R08 with her R08 blood pools and glass marks present, and no creature or other NPC in the medical bay

### Requirement: The bloom turns her on camera
After a held stillness of at least 3 s, Priya's body SHALL come back slowly: a few small movements with stillness between them, then one captured rise from her slump to standing. She SHALL NOT shake continuously or jump between held poses, and no part of her SHALL pass through the window. Once she stands still, only her head SHALL turn to the camera, and she SHALL hold the stare. The feed SHALL cut to static within 2 s of her facing it.

#### Scenario: She gets up
- **WHEN** the stinger plays without a skip (`?debug&slot=scratch&jump=stinger_priya`)
- **THEN** her body moves from slumped seated to a crooked standing posture in one get-up, with her feet taking her weight and without clipping into the window
- **AND** the last frame before the static has her face towards the camera

#### Scenario: Stillness between movements
- **WHEN** one of her first small movements ends (a hand, then her head)
- **THEN** her whole body is motionless until the next one starts

#### Scenario: Only her head turns
- **WHEN** she has stood up and stopped
- **THEN** her feet and hips stay where they are while her head turns to the lens

#### Scenario: The static waits for her
- **WHEN** the scene plays at its authored length
- **THEN** her turn to the camera starts before the feed's wait for it runs out, and the static comes after her turn has ended

### Requirement: She is large enough to read on the feed
The stinger's feed SHALL frame Priya so that she is at least 30% of the frame's height when she stands, and SHALL keep her whole body in frame from her slump to the static. The feed SHALL still be seen from CAM 04's own position.

#### Scenario: Slumped and standing
- **WHEN** the stinger plays (`?debug&slot=scratch&jump=stinger_priya`)
- **THEN** her first hand movement can be seen, and her head and feet are both in frame when she stands

### Requirement: The stinger plays its theme into the credits
When `stinger_priya` starts, it SHALL explicitly cue the `labB` score's `kill:still` cue (`drone` + `hold`) so the eerie surveillance theme plays over CAM 04 and carries into the credits even when an earlier climax sequence released the score. At the same moment the menu theme, playing since the cliffhanger cut to black, SHALL fade out.

#### Scenario: Theme plays after R16 blackout
- **WHEN** `stinger_priya` begins after `r16_arrival_finale`'s `r16Cut` or via `?debug&jump=stinger_priya`
- **THEN** `labB`'s `kill:still` cue plays under the surveillance footage and continues into the credits
- **AND** any menu theme still playing fades out as it comes in

### Requirement: Debug jump for the stinger
The debug launcher SHALL support `?debug&jump=stinger_priya` to restore R08 (Priya's slumped corpse, blood pools, and glass marks) and launch `stinger_priya` directly on `CAM 04 MEDBAY` from `R16a` for fast iteration.

#### Scenario: Launching the stinger directly
- **WHEN** the game launches with `?debug&jump=stinger_priya`
- **THEN** R08 is restored with Priya slumped at `priya_rest` and `stinger_priya` starts immediately on fullscreen `CAM 04 MEDBAY`

### Requirement: She does not speak
Priya SHALL say no words in the stinger. Her body SHALL make no more than one breath or rattle sound. The begging lines from the
earlier stinger SHALL NOT play.

#### Scenario: Silent turn
- **WHEN** the stinger plays from fade-in to static
- **THEN** no dialogue line with words plays for the nurse speaker

### Requirement: The stinger ends the slice
When the feed cuts to static, the stinger SHALL end Episode 1 (episode-progression spec): the feed closes, Episode 1's
credits open, and the episode is recorded as finished. After the credits the game reaches the title, or the next-episode
choice when the next episode is playable.

#### Scenario: Back to the title
- **WHEN** the static ends while Episode 2 is Coming soon
- **THEN** the feed closes, Episode 1's credits roll, Episode 1 is marked completed, and the game reaches the title screen

#### Scenario: Skipped
- **WHEN** the player skips the stinger at any point
- **THEN** the feed closes and Episode 1 ends as if the stinger had finished
