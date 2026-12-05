# creature-motion Specification

## Purpose
How a rigged creature moves: it walks along a path with its hands and feet planted on the ground, reporting each touchdown, and it plays timed key-pose sequences (roars and other set pieces) over its walk.

## Requirements

### Requirement: A creature walks a path on planted limbs
A creature SHALL walk a given path at a given speed, facing along it, in a diagonal-sequence gait: a hind leg, then the opposite hand, then the other leg, then the other hand. A planted hand or foot SHALL stay where it landed until it lifts. A lifted one SHALL rise on an arc and land ahead.

#### Scenario: Walking a straight path
- **WHEN** the Juggernaut walks 3.4 m in a straight line at 0.7 m/s
- **THEN** it ends within 5 cm of the path's end, facing along the path within 5°
- **AND** every planted hand and foot moves less than 2 cm while planted
- **AND** the limbs land in the order left leg, right hand, right leg, left hand

#### Scenario: Limbs stay clear of the ground while swinging
- **WHEN** a hand or foot swings to its next plant
- **THEN** it rises at least 10 cm above the ground at mid-swing and lands on the ground within 2 cm

### Requirement: A walk starts and ends standing
A creature SHALL start a walk from standing and SHALL end it standing on all four limbs, each within 15 cm of its standing place relative to the body. After a stop, no limb SHALL move until the next walk.

#### Scenario: Stopping at the end of the path
- **WHEN** the path ends
- **THEN** the creature finishes the swings in flight, steps any limb more than 15 cm from its standing place back to it, and then stands still

### Requirement: The body moves with its steps
While walking, the creature's body SHALL rise and fall with its steps and roll toward the side bearing the load. Standing, it SHALL do neither.

#### Scenario: Bob while walking, still while standing
- **WHEN** the Juggernaut walks one full gait cycle
- **THEN** its body height varies by between 3 and 15 cm over the cycle
- **AND** standing after the walk, it varies by less than 5 mm over a second

### Requirement: Touchdowns are reported
Each time a hand or foot lands, the walk SHALL report which limb landed, where, and whether it is a hand or a foot, so the game can play a footfall there.

#### Scenario: One report per landing
- **WHEN** the Juggernaut walks a path
- **THEN** each landing is reported once, at the landing point, and no report comes while a limb is planted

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

### Requirement: The Juggernaut roars in full
The Juggernaut's long roar sequence SHALL, in order:
1. wind up, the head lowered and the shoulders raised;
2. rear back, the chest up and the head thrust forward, the jaw fully open;
3. hold, trembling, for as long as its roar sounds (at least 2.5 s);
4. settle.

It SHALL stay inside every joint limit throughout.

#### Scenario: The roar's peak
- **WHEN** the long roar reaches its hold
- **THEN** the jaw is at its open limit, the head is at least 15° higher than at the start of the roar, and every joint is inside its limits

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
When a hybrid predator enters `sweep`, it SHALL keep its feet planted, release both hands from IK, rear upright, sweep both clawed arms wide within joint limits, pause to listen, and settle cleanly back into its standing prowl stance. The wind-up and each arm's swing SHALL be slow enough to read as the weight of a large creature, with no fast twitching on top.

#### Scenario: Completing a frantic sweep
- **WHEN** the Stalker plays its `frantic_sweep` sequence from standing
- **THEN** both feet remain planted within 2 cm, both arms sweep clear of the torso inside every joint limit, and the sequence finishes cleanly back in its prowl stance

#### Scenario: The sweep reads as heavy
- **WHEN** the Stalker plays its `frantic_sweep` sequence
- **THEN** the wind-up and both arm swings together take at least 1.2 s, and each arm's swing across its arc takes at least 0.25 s

### Requirement: Hybrid gait emits movement and action audio cues
`HybridGait` SHALL report mode and action cues (`coil`, `bound`, `sweep`, and `armSwing` during `frantic_sweep`, plus `charge`, `lunge`, `strike`, `snap` and `search`) with their world position alongside limb touchdowns, so gameplay and the sandbox trigger synced predator audio without polling internal timers.

#### Scenario: Action cues fire on coil, bound, and frantic sweep
- **WHEN** the Stalker enters `coil`, launches `bound`, and runs `sweep`
- **THEN** `onCue` reports `'coil'` on coil entry, `'bound'` on bound launch, and `'sweep'` plus two `'armSwing'` cues during `frantic_sweep`

#### Scenario: Cues for the new modes
- **WHEN** the Stalker charges, lunges into a strike, snaps its head to a sound, and starts a search
- **THEN** `onCue` reports `'charge'` on charge launch, `'lunge'` as the lunge starts, `'strike'` once when the blow lands, `'snap'` on the head snap, and `'search'` when the search starts

#### Scenario: Auditioning Stalker audio live in the sandbox
- **WHEN** the viewer opens `/sandbox/creature-rig.html?creature=stalker`
- **THEN** the panel provides a Sound toggle, a floor surface selector (`Metal deck`, `Metal grate`, `Concrete`), an Idle bed toggle, and direct audition buttons for cover hits and vocalisations synced with `HybridGait`

### Requirement: A standing predator stays alive
While a hybrid predator stands, it SHALL breathe and drift its head. Every few seconds it SHALL make a slow listening turn of
its neck and head. Its feet SHALL stay planted, and its body height SHALL vary by less than 5 mm, so standing still never
reads as a frozen model. This applies after a walk, a sweep or a strike ends, and for as long as it stands.

#### Scenario: Standing after a sweep
- **WHEN** the Stalker finishes `frantic_sweep` and stands for 8 s with no new order
- **THEN** its chest and head joints keep moving throughout (no 1 s window in which every spine, neck and head joint changes by less than 0.5°)
- **AND** both feet stay within 2 cm of where they planted and its root height varies by less than 5 mm

#### Scenario: Listening turns
- **WHEN** the Stalker stands for 10 s
- **THEN** it makes at least one neck-and-head turn of 15° or more and returns, inside its joint limits

### Requirement: A predator searches around a noise
A hybrid predator SHALL be able to search a point: it prowls slowly in short legs around the point within a given radius.
At each stop it lowers its head toward the floor and probes left and right before moving on. It keeps going until told
otherwise or the search time ends, then stands.

#### Scenario: Searching a thrown object's landing point
- **WHEN** the Stalker is told to search a point for 6 s with a 2.5 m radius
- **THEN** it stays within 2.5 m of the point plus its body radius, makes at least two stops with a head-down probe, and is never motionless for more than 1.2 s
- **AND** its feet stay planted while in stance, as in its prowl

### Requirement: A predator snaps its head to a sound
A hybrid predator SHALL be able to snap its head toward a world point. The neck and head reach the point's direction
within 0.2 s, inside their limits. The body follows round only if told to turn.

#### Scenario: Glass breaks behind its shoulder
- **WHEN** a sound point lies 70° to the Stalker's right and it is told to snap to it
- **THEN** its neck and head reach their turn toward the point (or their limits) within 0.2 s, and its feet do not move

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

### Requirement: A predator lunges and strikes
A hybrid predator SHALL be able to lunge at a point: from standing or a charge, it covers up to 2.5 m in at most 0.5 s and
ends with a strike sequence whose blow lands at the point. The blow SHALL be reported with its time and world position.
Afterwards it stands, alive, as above.

#### Scenario: Lunge from a stand-off
- **WHEN** the Stalker stands 2 m from a point and is told to lunge at it
- **THEN** its striking hand reaches within 0.25 m of the point no later than 0.5 s after the lunge starts
- **AND** the blow is reported once, at the hand's position, at that moment

### Requirement: A predator follows a scripted move
A hybrid predator SHALL be able to follow a scripted move: its root travels an authored path of timed 3D marks while a named
sequence plays over it. Each mark sets a facing and, optionally, where its hands or feet hold or plant. The root SHALL reach
each mark at its time and SHALL never jump more than 0.3 m between frames. A move may leave the floor (a haul up into a
chute).

#### Scenario: Back-pedal drag
- **WHEN** the Stalker follows a 6 m drag move walking backward with its right hand held at a point on the floor behind it
- **THEN** it reaches each mark within 0.1 m at its time, facing as the mark says
- **AND** its right hand stays within 5 cm of its held point while held, and its feet plant without sliding more than 3 cm

#### Scenario: Haul up into a chute
- **WHEN** the Stalker follows a move whose last marks rise 2.5 m up a vertical opening
- **THEN** its root rises with the marks, hands and feet holding the marks' contact points, and no joint leaves its limits

#### Scenario: Shoulder-charge into an object
- **WHEN** a move ends at an object with a shoulder-charge sequence
- **THEN** the creature's shoulder reaches the object's face at the move's impact time, within 0.15 m, and the impact is reported then

### Requirement: Hard collisions are reported
When a hybrid predator moving faster than 2 m/s is pushed out of a solid by more than 5 cm in one frame, its controller
SHALL report one impact: the contact point, the surface normal, its speed and the solid's surface kind. Reports for the same
solid SHALL be at least 0.25 s apart.

#### Scenario: Clipping a rack while charging
- **WHEN** the Stalker charges at 4.5 m/s and its body is pushed 12 cm out of a steel rack
- **THEN** one impact is reported with a point on the rack's face, a normal pointing out of the rack, a speed near 4.5 m/s and the surface `metal`
- **AND** grazing the same rack again within 0.25 s reports nothing more

#### Scenario: A slow brush
- **WHEN** the Stalker prowls at 0.9 m/s along a rack and is pushed out by 4 cm
- **THEN** no impact is reported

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
