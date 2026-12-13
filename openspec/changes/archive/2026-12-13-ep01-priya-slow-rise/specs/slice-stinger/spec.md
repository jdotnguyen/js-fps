# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: She is large enough to read on the feed
The stinger's feed SHALL frame Priya so that she is at least 30% of the frame's height when she stands, and SHALL keep her whole body in frame from her slump to the static. The feed SHALL still be seen from CAM 04's own position.

#### Scenario: Slumped and standing
- **WHEN** the stinger plays (`?debug&slot=scratch&jump=stinger_priya`)
- **THEN** her first hand movement can be seen, and her head and feet are both in frame when she stands
