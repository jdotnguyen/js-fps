# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
