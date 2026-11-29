# Spec Delta

## MODIFIED Requirements

### Requirement: Dock guard
During arrivals the guard SHALL work on the station side facing the arch, use the unique `guard1` body, and carry the wand. His scripted duty SHALL continue at the booth desk after the queue clears. Ambient life SHALL never move him. While standing at post waiting or attending, he SHALL stand upright without collapsed knees or a hunched torso, with his arms resting naturally at his sides.

#### Scenario: Guard holds his post
- **WHEN** ambient life chooses NPCs to wander
- **THEN** the dock guard is never chosen

#### Scenario: No body twin
- **WHEN** slice01 loads
- **THEN** exactly one NPC uses the `guard1` body

#### Scenario: Waiting for the next arrival
- **WHEN** Jay watches the guard between arrivals
- **THEN** the guard stands upright with his planted leg straight (knee bend under 15°) and his trunk upright, the wand rests low by his thigh, his elbow relaxes, and his weight settles over one planted foot
- **WHEN** the next person approaches
- **THEN** the guard turns his head toward them before shifting his weight to attend to them

### Requirement: Wand scan
When the guard scans someone, the person SHALL stop past the arch with arms out. The guard SHALL track the pass with his gaze and sweep the wand in one fluid movement with a beep, keeping an upright or modestly bent athletic stance (never a deep hunch or deep knee squat) while extending the wand paddle toward the person being scanned. The person SHALL then lower their arms and walk on.

#### Scenario: Full scan
- **WHEN** the intro gives Ruiz a full scan
- **THEN** she stands arms out while the guard raises the wand, follows the sweep down with a modest upright bend and the wand paddle extending forward toward her rather than back by his knee, and the wand beeps during the scan
- **AND** he lowers the wand as he clears her and she walks on

#### Scenario: Skipped mid-scan
- **WHEN** the intro is skipped during a scan
- **THEN** the person ends at their destination with arms down, the guard is seated at his desk, the chair is pulled up and the wand rests on the desk
