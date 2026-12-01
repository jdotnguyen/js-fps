# Spec Delta: creature-motion

## MODIFIED Requirements

### Requirement: Key-pose sequences play over the walk
A creature's pose data SHALL be able to hold named sequences of steps. Each step gives:
- a pose (or neutral);
- a blend time and a hold time;
- optional jaw and tongue amounts (applied when the creature has face poses);
- an optional hand-planting weight (`hands`, 0 to 1) and look weight (`look`, 0 to 1);
- a tremble: a small shaking of the available head, neck, and (when present) jaw joints, in degrees.

Playing a sequence SHALL take each step in turn, end when the last hold ends, and leave the walk's planted limbs where they are unless `hands` releases them. A sequence that names an unknown pose SHALL fail when the data loads, naming the sequence and the pose.

#### Scenario: A roar while walking
- **WHEN** the Juggernaut plays its walking roar during a walk
- **THEN** its jaw opens and its head lifts, while its hands and feet keep their gait

#### Scenario: Sequence timing
- **WHEN** a sequence with steps of 0.5 s blend plus 1 s hold and 0.3 s blend plus 0.2 s hold plays
- **THEN** it reports itself finished 2.0 s after it starts, within one frame

#### Scenario: Sequence on a jawless creature
- **WHEN** the Stalker plays a sequence with tremble enabled
- **THEN** its neck and head tremble within limits without failing on the absent jaw joint

## ADDED Requirements

### Requirement: A hybrid predator switches between bipedal prowl and fast bound
A hybrid predator gait SHALL support a slow bipedal prowl (hands free, feet planted on the ground with no slide) and a fast asymmetric tripod/quadruped bound (3.5 to 4.5 m/s) that plants the oversized right hand alongside the hind legs with a flight phase and banking lean on turns.

#### Scenario: Bipedal prowl keeps hands free and feet planted
- **WHEN** the Stalker prowls 4 m along a straight path at 0.9 m/s
- **THEN** it reaches within 5 cm of the end facing along the path within 5°
- **AND** its hands remain free (`weight === 0`) while each planted foot drifts less than 2 cm during stance
- **AND** touchdowns are reported once per foot landing

#### Scenario: Explosive bound uses the right arm and enters a flight phase
- **WHEN** the Stalker bounds 6 m along a path at 4.0 m/s
- **THEN** its right hand plants on the ground during each bound cycle and reports hand touchdowns alongside foot touchdowns
- **AND** at least part of each bound cycle has all planted limbs off the ground (a flight phase)
- **AND** planted limbs drift less than 3 cm while in contact and every joint stays inside its limits

#### Scenario: Banking into a turn while bounding
- **WHEN** the Stalker bounds around a 90° curved path at 4.0 m/s
- **THEN** its body rolls visibly inward toward the turn center during the corner and returns level on the straight

### Requirement: Freeze and coil brakes motion while inertia settles
When a hybrid predator enters `coil` (hearing a sound while prowling), it SHALL halt forward travel cleanly, plant its feet, lower its torso into a coiled stance facing the sound target, and plant its right hand onto the floor to brace for a bound while secondary spring chains settle from momentum.

#### Scenario: Halting from a prowl into a coiled brace
- **WHEN** the Stalker is prowling and transitions to `coil` aimed at a target 40° to its right
- **THEN** root forward speed drops to 0 within 0.25 s, the torso lowers at least 0.2 m, the right hand plants within 2 cm of the floor, and the head turns toward the target within its limits

### Requirement: Frantic sweep plays over a stationary predator
When a hybrid predator enters `sweep`, it SHALL keep its feet planted, release both hands from IK, rear upright, sweep both clawed arms wide within joint limits, pause to listen, and settle cleanly back into its standing prowl stance.

#### Scenario: Completing a frantic sweep
- **WHEN** the Stalker plays its `frantic_sweep` sequence from standing
- **THEN** both feet remain planted within 2 cm, both arms sweep clear of the torso inside every joint limit, and the sequence finishes cleanly back in its prowl stance
