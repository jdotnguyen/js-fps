# Spec Delta

## ADDED Requirements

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
lower than 85% of its standing height. Its arms pump or reach forward free of the floor. It keeps the flight phase and the
inward banking of the bound, and reports each foot landing.

#### Scenario: Charging down an aisle
- **WHEN** the Stalker charges 8 m along a straight path at 4.5 m/s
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

## MODIFIED Requirements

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
