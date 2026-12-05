## ADDED Requirements

### Requirement: A predator crouches under low headroom
A hybrid predator walking, bounding or charging under a solid whose underside is lower than its standing head height SHALL lower its body into a crouched gait that keeps every part of it below that underside, at no more than prowl speed. When the headroom clears, it SHALL rise back to its gait over a short blend. A scripted move SHALL be exempt.

#### Scenario: Running under a deck
- **WHEN** the Stalker charges along a path that passes under a deck whose underside is 1.94 m above the floor
- **THEN** it slows and lowers into a crouch before its head reaches the deck's edge, and no part of its body enters the deck
- **AND** once clear of the deck it rises and charges on at full height

#### Scenario: Open floor is unaffected
- **WHEN** the Stalker moves with no solid above it lower than its standing height
- **THEN** its gait, height and speed are those it would have without this requirement

### Requirement: A predator turns like a heavy creature
A hybrid predator's body SHALL turn no faster than about 2.2 rad/s while prowling, 3.5 rad/s while charging and 4.5 rad/s while bounding, so that a large creature swings round over a visible arc rather than pivoting in place. Its head SHALL still snap to a sound as fast as before.

#### Scenario: Turning round to a sound behind it
- **WHEN** the prowling Stalker hears a sound directly behind it
- **THEN** its head snaps toward the sound within 0.2 s
- **AND** its body takes at least 1.2 s to come round to face the sound

### Requirement: A predator flails into an object
A hybrid predator SHALL be able to flail at a point: with its feet planted, it rears up and sweeps both clawed arms wide toward the point in turn, each swing slow enough to read as heavy. The first claw to reach the point SHALL report a blow there, and each swing SHALL report an arm-swing cue.

#### Scenario: Flailing into a rack
- **WHEN** the Stalker flails at a point on a rack face 1 m in front of it
- **THEN** its feet stay planted within 2 cm, each arm swing takes at least 0.25 s across its arc, a blow is reported once at the rack face, and an arm-swing cue is reported for each swing
- **AND** it settles back into its standing stance when the flail ends

## MODIFIED Requirements

### Requirement: Frantic sweep plays over a stationary predator
When a hybrid predator enters `sweep`, it SHALL keep its feet planted, release both hands from IK, rear upright, sweep both clawed arms wide within joint limits, pause to listen, and settle cleanly back into its standing prowl stance. The wind-up and each arm's swing SHALL be slow enough to read as the weight of a large creature, with no fast twitching on top.

#### Scenario: Completing a frantic sweep
- **WHEN** the Stalker plays its `frantic_sweep` sequence from standing
- **THEN** both feet remain planted within 2 cm, both arms sweep clear of the torso inside every joint limit, and the sequence finishes cleanly back in its prowl stance

#### Scenario: The sweep reads as heavy
- **WHEN** the Stalker plays its `frantic_sweep` sequence
- **THEN** the wind-up and both arm swings together take at least 1.2 s, and each arm's swing across its arc takes at least 0.25 s

### Requirement: A predator charges at full height
A hybrid predator SHALL have an upright charge for fast runs: a bipedal sprint at 3.5 to 5 m/s along a path, its torso no
lower than 85% of its standing height wherever its headroom allows. Its arms pump or reach forward free of the floor. It keeps the flight phase and the
inward banking of the bound, and reports each foot landing.

#### Scenario: Charging down an aisle
- **WHEN** the Stalker charges 8 m along a straight path at 4.5 m/s with clear headroom
- **THEN** its head stays at 85% or more of its standing head height throughout
- **AND** no hand touches the floor, each foot landing is reported once, and planted feet drift less than 3 cm

#### Scenario: The bound is still available
- **WHEN** the Stalker is told to bound instead of charge
- **THEN** it bounds as before, low with its right hand planting
