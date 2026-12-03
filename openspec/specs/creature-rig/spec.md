# creature-rig Specification

## Purpose
Gives non-human creatures a rig of their own, apart from the shared humanoid skeleton. A creature can be posed, aimed and planted on the ground by the game's code and data, and judged by eye in a sandbox. The Juggernaut is the first creature.

## Requirements

### Requirement: Creatures are posed through their own rig
A creature SHALL be posed only through its own creature rig. It SHALL NOT be listed among the humanoid body models, mapped onto the shared 21-joint skeleton, or driven by humanoid motion capture.

#### Scenario: The Juggernaut is not a humanoid body
- **WHEN** the body model library and the motion capture library load
- **THEN** neither lists the Juggernaut, and the Juggernaut's bones are posed only by its creature rig

#### Scenario: The Stalker is not a humanoid body
- **WHEN** the body model library and the motion capture library load
- **THEN** neither lists the Stalker or `rusher.glb`, and the Stalker's bones are posed only by its creature rig

### Requirement: Every part of a creature model is on its body
Every mesh of a creature model SHALL render on the body part its bones belong to. On the Juggernaut, the eyes, teeth and tongue SHALL sit inside the head and mouth and SHALL follow the head, jaw and tongue bones.

#### Scenario: Face parts in the neutral pose
- **WHEN** the Juggernaut is shown in its neutral pose
- **THEN** its eyes, teeth and tongue are visible, and each lies within the head's skinned bounds

#### Scenario: Face parts follow the head
- **WHEN** the Juggernaut's head turns 30° and its jaw opens fully
- **THEN** each eye keeps its place relative to the head within 1 cm, and the lower teeth move with the lower mouth

### Requirement: Hands and feet ride their limbs
Each of a creature's hands SHALL ride its forearm, and each foot SHALL ride the last segment of its leg. Moving an upper limb segment SHALL carry everything below it.

#### Scenario: Swinging an arm carries the hand
- **WHEN** the Juggernaut's upper arm rotates 45° in any direction
- **THEN** the distance from the forearm's end to the hand's root is unchanged within 1 mm, and the fingers move with the hand

#### Scenario: Bending a leg carries the foot
- **WHEN** the Juggernaut's thigh rotates 30°
- **THEN** the foot moves with the leg's last segment, and the distance between them is unchanged within 1 mm

### Requirement: A creature's neutral pose is the pose it was modelled in
A creature rig's neutral pose SHALL be the pose its mesh was bound in. In the neutral pose, every vertex SHALL sit where it was modelled. For symmetric creatures (such as the Juggernaut), mirrored left and right joints SHALL mirror each other across the body's midline. For asymmetric or mid-stride-bound creatures (such as the Stalker), neutral SHALL preserve the bound vertices without distortion and a named standing pose SHALL plant the creature symmetrically on the floor.

#### Scenario: Neutral Juggernaut
- **WHEN** the Juggernaut rig is set to neutral
- **THEN** every skinned vertex is within 1 mm of its modelled position, and every left joint mirrors its right joint within 1 cm

#### Scenario: Neutral Stalker preserves bind vertices
- **WHEN** the Stalker rig is set to neutral
- **THEN** every skinned vertex is within 1 mm of its modelled position, and its asymmetric right arm keeps its modelled length

### Requirement: Named poses are data
A creature's named poses SHALL be stored as data: per-joint rotations relative to the neutral pose, with an optional per-joint offset and scale. The rig SHALL apply a named pose, blend between two poses over a given time, and reject pose data that names a joint the rig does not have, naming that joint.

#### Scenario: Blending into a pose
- **WHEN** a named pose is requested with a 0.5 s blend
- **THEN** after 0.25 s every joint is part-way between its start and the pose, and at 0.5 s every joint matches the pose

#### Scenario: Pose data names an unknown joint
- **WHEN** pose data names a joint the rig does not have
- **THEN** loading the pose fails with a message naming the pose and the joint

#### Scenario: The imported resting pose is kept
- **WHEN** the Juggernaut rig loads
- **THEN** the posed frame its model file was exported in (head turned, jaw open) is available as a named pose

### Requirement: Joints stay inside their limits
Each joint of a creature rig SHALL have rotation limits. No named pose, blend, IK solve or look-at SHALL leave a joint outside its limits. A request beyond a limit SHALL stop at the limit.

#### Scenario: A knee asked to bend backwards
- **WHEN** a leg IK target would need a knee to bend against its hinge
- **THEN** the knee stays at its limit and the foot gets as close to the target as the limits allow

### Requirement: Arms reach targets
Each arm of a creature rig SHALL place its hand on a target given in world metres, with the elbow bending toward a given pole. A target out of reach SHALL straighten the arm toward it. No bone SHALL change length.

#### Scenario: Reachable hand target
- **WHEN** a Juggernaut hand target is within the arm's reach and limits
- **THEN** the hand reaches it within 1 cm, the elbow lies on the pole's side, and every arm bone keeps its length within 1 mm

#### Scenario: Hand target out of reach
- **WHEN** a Juggernaut hand target is beyond the arm's reach
- **THEN** the arm points straight at it and no bone stretches

### Requirement: Three-segment legs plant their feet
Each three-segment leg SHALL place its foot on a target in world metres, sharing the bend between its segments in a fixed proportion so the ankle stays behind the knee. It SHALL lay the sole along a given ground normal. No bone SHALL change length.

#### Scenario: Planting a foot on level ground
- **WHEN** a Juggernaut foot target is within reach on level ground
- **THEN** the foot reaches it within 1 cm, its sole lies within 5° of the ground, the ankle lies behind the knee, and every leg bone keeps its length within 1 mm

#### Scenario: Planting a foot on a slope
- **WHEN** the ground normal tilts 15°
- **THEN** the sole follows the tilt within 5°, within the ankle's limits

### Requirement: Head and eyes look at targets
A creature rig SHALL turn its neck and head toward a world target, splitting the turn between them. When the creature has an `eyes` chain, it SHALL also aim each eye at the target, and past the neck and head limits the head SHALL stop at its limit while the eyes keep turning up to theirs. When a creature has no `eyes` chain (a blind creature), look-at SHALL turn only the neck and head up to their limits.

#### Scenario: Target in front
- **WHEN** a look target is 20° to the Juggernaut's side
- **THEN** the head faces it within 2°, both neck and head share the turn, and both eyes aim at it within 2°

#### Scenario: Target behind its shoulder
- **WHEN** a look target lies beyond the head's limit
- **THEN** the head stops at its limit and the eyes turn further, stopping at their own limits

#### Scenario: Blind creature turns neck and head toward a sound target
- **WHEN** a target is placed 25° to the Stalker's side
- **THEN** the Stalker's neck and head share the turn to face it within 2°, staying inside their limits without requiring eye bones

### Requirement: Jaw and tongue are posable
When a creature defines `jaw` and `tongue` chains and `face` partial poses, the rig SHALL open its jaw and move its tongue by amounts from 0 to 1. On the Juggernaut, opening the jaw SHALL open the lower mouth and both side-jaw chains together, with the teeth following, and the tongue chain SHALL extend and curl. When a creature omits `jaw`, `tongue`, or `face` (a blind, jawless creature), the rig SHALL load without them and face-amount calls SHALL leave all joints unchanged.

#### Scenario: Jaw fully open
- **WHEN** the Juggernaut's jaw is set to 1
- **THEN** the lower mouth and both side jaws reach their open limits symmetrically, and no tooth passes through the upper teeth

#### Scenario: Tongue extended
- **WHEN** the tongue is fully extended with the jaw open
- **THEN** the tongue reaches past the front teeth, and each tongue joint stays within its limits

#### Scenario: Jawless creature ignores face inputs cleanly
- **WHEN** the Stalker rig loads with no `jaw`, `tongue`, or `face` entries and `setFace({ jaw: 1 })` is called
- **THEN** the rig validates without error and updates cleanly with no joint error

### Requirement: The aim point follows the head
A creature's aim point, which the squad's weapons and flashlights track, SHALL ride its head and move with every head turn and nod.

#### Scenario: Head turns
- **WHEN** the Juggernaut's head turns 30°
- **THEN** its aim point moves with the head, keeping its offset from the head within 1 cm

### Requirement: Repaired creature models stay ready for clips
A repaired creature model SHALL keep every original joint name, the order of its joints and its skin weights, so that clips keyed on those names can play on it later.

#### Scenario: Joint names after repair
- **WHEN** the repaired Juggernaut model is compared with the original
- **THEN** both list the same joints in the same order, with the same weights on every body vertex

### Requirement: A sandbox shows each creature rig
A sandbox page SHALL show any registered creature rig (including the Juggernaut and the Stalker, selectable via URL parameter or panel control). It SHALL let the viewer:
- rotate each chain;
- drag the hand, foot, head and (when present) eye targets;
- choose and blend the named poses;
- show the joint limits;
- toggle each mesh part;
- switch between studio lighting and a dark raking-shadow preset to audit silhouettes;
- trigger the creature's gait modes and sequences;
- pause, step a frame, and play at 0.25x to 1x speed;
- for a creature that can be a kill attacker, play each of its kills on a stand-in crew body.

#### Scenario: Judging an IK solve
- **WHEN** the viewer drags a Juggernaut foot target across the floor
- **THEN** the leg follows within its limits, and the page shows the remaining distance to the target and any joint resting at a limit

#### Scenario: Auditing the Stalker in the sandbox
- **WHEN** the viewer opens `/sandbox/creature-rig.html?creature=stalker`
- **THEN** the Stalker loads beside the 1.78 m reference figure, face controls are hidden, and the panel exposes Prowl, Freeze & Coil, Bound, Frantic Sweep, and Dark Storage lighting controls
- **AND** it also exposes Stand (living idle), Search, Head Snap, Charge, Lunge & Strike, Drag, Haul, and Shoulder-Charge controls, each runnable on the floor beside the reference figure

#### Scenario: Previewing a Stalker kill
- **WHEN** the viewer picks one of the Stalker's kills in the sandbox
- **THEN** it plays in full on a stand-in crew body, with play, pause, frame-step and 0.25x to 1x speed, and shows the distance between the attacker's holding joint and the victim's held part at every frame

### Requirement: Two-segment legs plant their feet
Each two-segment leg (thigh, calf, ankle — three joints) SHALL place its foot on a target in world metres with the knee bending toward its pole, and SHALL lay the sole along a given ground normal. No leg bone SHALL change length.

#### Scenario: Planting a Stalker foot on level ground
- **WHEN** a Stalker foot target is placed within reach on level ground
- **THEN** the sole reaches the target within 1 cm, lies within 5° of level, the knee bends toward its forward pole, and every leg bone keeps its length within 1 mm

#### Scenario: Planting a Stalker foot on a slope
- **WHEN** the ground normal under a Stalker foot tilts 15°
- **THEN** the sole follows the tilt within 5° while staying inside the ankle's limits

### Requirement: Limb roll bones distribute twist
When a creature definition declares roll bones (`rolls`), each roll bone SHALL absorb its configured share of its driver joint's axial twist relative to neutral, clamped to the roll bone's limits, so twisted limbs deform smoothly without pinching.

#### Scenario: Forearm roll follows a planted arm twist
- **WHEN** the Stalker's right forearm twists 40° about its bone axis during a floor plant
- **THEN** `Bone_SM_ForeArmRoll_R_55` rotates by approximately its configured share of that twist and stays inside its joint limits

### Requirement: Secondary chains react with damped spring inertia
When a creature definition declares secondary spring chains (`springs`, such as hanging guts), each joint SHALL swing smoothly in response to the root's linear acceleration and turning, and SHALL oscillate and settle back toward its posed angle when motion stops, always staying inside its joint limits.

#### Scenario: Hanging guts lag during acceleration and settle on a hard stop
- **WHEN** the Stalker accelerates rapidly and then halts immediately
- **THEN** the gut joints (`Bone_SM_Guts1_60`, `Bone_SM_Guts2_62`, `Bone_SM_Guts3_61`) deflect away from rest during motion, overshoot slightly on the sudden stop, and settle within 2° of rest within 1.5 s while staying inside their joint limits

### Requirement: A creature names the joints a kill uses
A creature that can be a kill attacker SHALL map, in its data, each humanoid joint name a kill may name for its attacker
(at least `hand_L`, `hand_R`, `head`, `chest`) to one of its own joints, with an optional offset to the contact point.
Loading SHALL fail, naming the creature and the entry, if an entry names a joint its rig does not have.

#### Scenario: The Stalker's claw
- **WHEN** a kill asks for the Stalker's `hand_R`
- **THEN** it gets the world position of the contact point mapped onto the Stalker's right hand, which moves with that hand in every pose

#### Scenario: Unknown joint in the map
- **WHEN** the Stalker's kill joint map names a joint its rig does not have
- **THEN** loading fails with a message naming the Stalker and the entry
