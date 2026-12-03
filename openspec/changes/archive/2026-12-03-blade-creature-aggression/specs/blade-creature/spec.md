## MODIFIED Requirements

### Requirement: One creature in every appearance
The creature SHALL use the same body, stance and motion in the Lab B drop, the R06 fight, Priya's death in R08, the R10 charge and pry, and the R11 fight. Its size MAY differ between appearances. In the R06 fight it SHALL also hunt in the hunting style, over the same body, stance and gait; no other appearance SHALL use that style. Other characters and creatures SHALL look and move as before.

#### Scenario: Same creature, five rooms
- **WHEN** the creature appears in any of those five scenes
- **THEN** it stands, moves, screams and attacks as this capability describes

#### Scenario: Others are unchanged
- **WHEN** a crew member, a squadmate or a crowd infected is shown
- **THEN** their rig, poses and motion are the same as before

#### Scenario: Model fails to load
- **WHEN** the creature's model cannot be loaded
- **THEN** a stand-in body takes its place, one warning is logged, and every scene it is in still completes

#### Scenario: The flood creature is untouched
- **WHEN** the R09/R10 flood scene plays, from the scream down the hall through the charge and the pry
- **THEN** the creature's joints, feet and timing match the same inputs before this change, with no hunting style

### Requirement: Its strikes read as blade attacks
Windups, strikes, slams and grabs SHALL be made with the blade arms, with a windup the player can see before the blow lands. Attack timing, reach and damage SHALL stay as before, except for the R06 hunter. Its windup SHALL last at least 0.45 s, and its lunge SHALL give at least 0.35 s of warning before it leaves the ground.

#### Scenario: Swipe in the R06 fight
- **WHEN** the R06 hunter swipes at Jay
- **THEN** a blade draws back for at least 0.45 s before it swings through, and the blow lands only within the hunter's attack range

#### Scenario: Strikes elsewhere
- **WHEN** the creature attacks in any appearance other than the R06 fight
- **THEN** the blow lands at the same moment and range as before this change

## ADDED Requirements

### Requirement: The hunter is never still
While the R06 hunter is alive and on its feet, it SHALL twitch all the time: head jerks, shoulder hikes, blade-arm flexes and chest twists, standing or moving. Each twitch SHALL snap in and overshoot before it settles, not ease in. Its jaw SHALL chatter.

#### Scenario: Twitching on the move
- **WHEN** the hunter runs 4 m in a straight line at 4 m/s
- **THEN** at least two twitches of 10 degrees or more show in its head, shoulders or blade arms, and its planted feet still move less than 10 cm while planted

#### Scenario: Snaps stay within limits
- **WHEN** any twitch, head snap or hitch plays at 60 frames per second
- **THEN** no joint turns more than 30 degrees between two frames and both blades stay inside the arm envelope

### Requirement: A hit makes the hunter wilder
A hit on the R06 hunter SHALL make its twitches larger and more frequent for about 1.5 s, and jolt its belly arms.

#### Scenario: Shot while running
- **WHEN** the hunter is hit by a pistol round while it runs
- **THEN** for the next second it twitches more often and wider than before the hit, and its belly arms flare

### Requirement: The hunter keeps its blades up
While hunting, the R06 hunter SHALL hold its blades raised and forward of its body, higher than in the prowl the other appearances use.

#### Scenario: Stalking toward Jay
- **WHEN** the hunter moves toward Jay at its stalking speed
- **THEN** both blade tips stay above its hips and ahead of its chest

### Requirement: The hunter stutters and stops hard
The R06 hunter's steps SHALL sometimes hitch, a brief stall with a jolt through its trunk, and its stops from a run SHALL be sharp. It SHALL still take at least one settling step, with no foot left mid-stride.

#### Scenario: Hard stop into a windup
- **WHEN** the hunter stops from a 4 m/s burst to strike
- **THEN** it finishes settling within 0.35 s, with both feet planted, and no planted foot moves more than 10 cm across the floor

### Requirement: The hunter lands on its knees and runs
Out of the R06 vent, the hunter SHALL fall with its trunk upright and its legs drawn up, never flat as a corpse. It SHALL land on both knees, rise in its own motion, never a human get-up and never the unfold off the floor, and be on its feet within 1.0 s of landing. It SHALL then go straight into a run at its target. Every other appearance SHALL fall and get up as before.

#### Scenario: Landing from the vent
- **WHEN** the hunter lands from the R06 vent
- **THEN** both its knees touch the floor first, within 1.0 s of landing it is on its feet in its stance, and within 0.5 s after that it is running toward its target at burst speed

#### Scenario: Nothing sinks into the floor
- **WHEN** the hunter kneels and rises
- **THEN** no part of its skin goes more than 3 cm below the floor

#### Scenario: Other get-ups keep their pace
- **WHEN** the creature drops or gets up in any other appearance
- **THEN** it falls and unfolds as long as before this change

### Requirement: The hunter shrieks when it charges
The R06 hunter SHALL shriek from where it is when it starts a burst and when it coils for a lunge. The same enemy SHALL shriek on a burst at most once every 2.5 s after its last shriek; a coil SHALL always shriek, because it is the warning to sidestep.

#### Scenario: Coiling to lunge
- **WHEN** the hunter coils for a lunge
- **THEN** a lunge shriek plays from its position before it leaves the ground

#### Scenario: Back-to-back bursts
- **WHEN** the hunter starts two bursts 1.5 s apart
- **THEN** only the first plays a shriek
