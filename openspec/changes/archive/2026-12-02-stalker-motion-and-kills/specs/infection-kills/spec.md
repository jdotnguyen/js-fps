# Spec Delta

## ADDED Requirements

### Requirement: A mauled attacker may be a rigged creature
A `mauled` kill's attacker SHALL be either a humanoid creature body (as in R08) or a rigged creature such as the Stalker. A
rigged attacker SHALL walk, haul, drag, pose, perform, look and grip through its own gait and rig, with its kill joints
taken from its joint map. It SHALL meet the same rules as a humanoid attacker: it takes hold only in reach, is never placed
except by a skip or a restore, and keeps contact while it holds.

#### Scenario: The Stalker takes hold
- **WHEN** a `mauled` kill with the Stalker as attacker reaches a beat that starts `inReach`
- **THEN** the beat begins only once the Stalker stands within the beat's reach of the victim, having walked there, and its position never moves more than 0.3 m between two frames

#### Scenario: An ankle drag
- **WHEN** the Stalker grips a victim's ankle and drags her to a mark
- **THEN** the ankle stays within 0.1 m of the Stalker's mapped gripping hand at every frame of the drag, and the rest of her body trails along the floor behind it

#### Scenario: A grip on a part beyond the claw's reach
- **WHEN** a Stalker kill grips a part of the victim that its claw cannot reach from where it stands, within 2.5 m of travel, and no walk order holds it
- **THEN** the Stalker lunges so its claw lands on the part at arm's length in front of it, the victim is not drawn toward the claw while it lunges, and once it lands the claw holds within 0.25 m of the part

#### Scenario: Pinned on the floor
- **WHEN** the Stalker pins a victim lying on the floor
- **THEN** its mapped holding hand stays within 0.25 m of her chest for the whole hold, and no blood from the attack starts more than 0.4 m from her body

#### Scenario: R08 is unchanged
- **WHEN** the R08 kill runs with its humanoid creature attacker
- **THEN** every beat, grip, hold and blood placement happens as before this change

#### Scenario: Missing attacker model
- **WHEN** a Stalker kill starts before the Stalker's model has loaded, or with no Stalker in the level
- **THEN** a warning names the kill and the attacker, and the kill lays down its end state as a skip would

### Requirement: A mauled attacker can orient to a sound
A `mauled` style SHALL be able to name `orient` as its `noticed` reaction, for blind creatures. The attacker snaps its head
toward a mark (where a sound came from), holds for the authored time, and turns its body only if the reaction says so. Like
`stare`, it plays at most once and never moves a later beat.

#### Scenario: Glass falls behind the victim
- **WHEN** a sequence asks the Stalker to notice at a mark where a glass just broke
- **THEN** its head reaches the mark's direction within 0.2 s, it holds for the authored time, and the next beat begins at its authored time

## MODIFIED Requirements

### Requirement: A mauled attacker can notice someone behind the glass
A `mauled` style MAY name a `noticed` reaction that the attacker plays once while it approaches the victim. Two reactions are
defined. `stare`: the attacker stops, turns its head and body to a target (the player), holds still for an authored time,
and goes on. `orient`: see "A mauled attacker can orient to a sound". The reaction SHALL play at an authored point in the
approach unless a sequence brings it forward, SHALL play at most once per kill, and SHALL NOT change when any later beat
begins.

#### Scenario: Brought forward
- **WHEN** a sequence asks the attacker to notice before the authored point
- **THEN** the stare plays then, and does not play again at the authored point

#### Scenario: Fixed beat clock
- **WHEN** the same `mauled` kill runs once with the stare brought forward and once without
- **THEN** every beat after the approach begins at the same time in both runs

### Requirement: Mauled kill beats play in order
The R08 `mauled` kill SHALL play these beats in order: plead, impale, carry, slam, throw, still. During plead the victim
backs away and the attacker walks to her. The slam beat SHALL hit the victim's head on its target three times. Other
`mauled` styles (such as the Stalker's) SHALL play their own authored beats in the order their data lists them. As with
other kinds, a sequence step SHALL be able to start when each beat begins.

#### Scenario: Beat order
- **WHEN** the R08 kill runs from start to end
- **THEN** the beats begin in the order plead, impale, carry, slam, throw, still

#### Scenario: Three slams
- **WHEN** the slam beat plays
- **THEN** the victim's head strikes the slam target three separate times, each with its own impact sound and blood

#### Scenario: Script reacts to an impact
- **WHEN** a slam impact lands
- **THEN** a sequence step waiting on that impact runs within the same frame

#### Scenario: Another mauled style
- **WHEN** a Stalker `mauled` style lists the beats freeze, strike, pin, still
- **THEN** they begin in that order, each when the one before it ends
