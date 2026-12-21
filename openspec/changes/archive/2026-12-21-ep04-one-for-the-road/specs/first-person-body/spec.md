## MODIFIED Requirements

### Requirement: The body's arms give way to the weapon's arms
While a gun is out in first person, the body's own arms SHALL be hidden, since the weapon viewmodel brings its own arms and hands. With no gun out and no explicit act restriction on first-person arms, the body's arms SHALL be drawn and swing with its gait.

#### Scenario: Armed
- **WHEN** a gun is out and the viewer looks down
- **THEN** only the viewmodel's arms are drawn, over the body's chest

#### Scenario: Unarmed
- **WHEN** no gun is out, arms are allowed and the viewer walks while looking down
- **THEN** the body's own arms and hands are drawn and swing with the walk

### Requirement: The body's arms give way to the viewmodel in play
In play, the body's own arms SHALL be hidden while the viewmodel shows a gun or a held prop, and drawn, swinging with the gait, while it shows neither unless the current act hides arms. A hidden-arms act SHALL suppress both body and substitute first-person arms and hands even while interacting.

#### Scenario: Before the pistol is drawn
- **WHEN** Episode 1's player walks before the pistol first comes up and looks down
- **THEN** Jay's own arms and gloves are drawn and swing with the walk

#### Scenario: Pistol out
- **WHEN** the pistol is out and the player looks down
- **THEN** only the viewmodel's arms are drawn over Jay's chest

### Requirement: An unarmed act
While the act in force is unarmed, no gun SHALL be drawn or shown, firing and reloading SHALL do nothing, and the HUD SHALL show no ammo. The body's own arms SHALL be drawn and swing with the gait except when explicitly hidden for that act, and the flashlight SHALL work as usual. The loadout SHALL still carry the pistol, so an armed act that follows has it.

#### Scenario: Josh looks down
- **WHEN** the player walks in Episode 2’s ordinary unarmed act and looks 70° down
- **THEN** the act's body is in view with its own arms swinging, and no gun is in view

#### Scenario: Pressing fire unarmed
- **WHEN** the player presses fire in an unarmed act, away from anything to throw
- **THEN** nothing is fired and no ammo count appears

#### Scenario: Throwing in freight unarmed
- **WHEN** the player picks up a throwable in freight storage in an unarmed act and presses fire
- **THEN** it is thrown as before

## ADDED Requirements

### Requirement: Josh’s evening keeps hands out of every interaction
Episode 4’s evening SHALL keep Josh’s existing body with chest, legs and feet visible when looking down. His arms and hands SHALL never appear during play, including transitions, reflections, preview, captured images and their reuse. No generated hands, duplicate limbs, reaching gestures or hand-driven interaction animations SHALL be added. Nick SHALL keep his own complete body.

#### Scenario: First frame to last
- **WHEN** looking steeply down or sideways during `road_start`, `road_home`, `road_darts`, `road_pack`, `road_photo` and `road_street` browser checks, including interaction entry, cancel and restore
- **THEN** no Josh hand, wrist, arm or substitute flashes into view, the visible body remains coherent and object feedback makes each action legible

#### Scenario: Other views
- **WHEN** inspecting the mirror, phone at extreme angles, missed shots, both accepted photographs and the post-roll image in the `road_photo` and `ud_lift` browser checks
- **THEN** Josh’s face is present when framed, with no hands, severed surfaces or headless body visible

#### Scenario: Leave the act
- **WHEN** the player switches to Jay or loads Josh’s Episode 2 act
- **THEN** normal body and weapon visibility rules resume without inheriting the evening restriction
