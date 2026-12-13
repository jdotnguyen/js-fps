## MODIFIED Requirements

### Requirement: The hunter shrieks when it charges
The R06 hunter SHALL shriek once, from where it is, as it rises from its drop and breaks into its first burst. It SHALL NOT shriek on any later burst or when it coils for a lunge. A restart or load SHALL let the next hunter shriek once again.

#### Scenario: Rising from the drop
- **WHEN** the hunter lands from the ceiling, gets up and starts its first burst
- **THEN** one shriek plays from its position

#### Scenario: Coiling to lunge
- **WHEN** the hunter coils for a lunge
- **THEN** no shriek plays

#### Scenario: Back-to-back bursts
- **WHEN** the hunter starts further bursts after its first
- **THEN** none of them plays a shriek

#### Scenario: After a restart
- **WHEN** Jay dies in the R06 fight and restarts from its checkpoint
- **THEN** the hunter shrieks once again as it rises

### Requirement: It shrieks while it lives
The creature SHALL shriek on its own only while a scene has turned its voice on. While the voice is on and the creature is alive and shown, it SHALL shriek loudly (playback gain 4.5, at full gain out to 6 m) from where it stands every 2.6 to 4.2 s, the first within 1 s of being shown. A hunt shriek SHALL count as its last shriek, and none SHALL play while its scripted scream plays or for a gap after it. A dead or hidden creature, or one more than 32 m from the player, SHALL be silent. With the voice off, which is the default, it SHALL make only the sounds its scene scripts and its hunt shriek. Episode 1 SHALL turn the voice on only for the R10 door-pry ambush (`r10_ambush`), and SHALL turn it off before that scene ends. A load or restart SHALL leave it off. The shriek recordings SHALL load with the gameplay sounds needed before play starts, not in the background queue, so the first shriek is never silent.

#### Scenario: Alive in a scene
- **WHEN** the elite pries at the R09–R10 door with its voice on for 10 s
- **THEN** at least two shrieks play from its position

#### Scenario: Silent in other scenes
- **WHEN** the creature is shown in the Lab B drop, the R08 attack on Priya or the valve cutscene
- **THEN** no shriek plays from it except the sounds those scenes script

#### Scenario: Killed
- **WHEN** the creature dies while its voice is on
- **THEN** no further shriek plays from it

#### Scenario: Off after a load
- **WHEN** a save or checkpoint is loaded at any point
- **THEN** the voice is off until a scene turns it on

#### Scenario: Reached by a jump
- **WHEN** play starts at `jump=r10_flood` and Jay walks into the ambush
- **THEN** the elite's first shriek plays the recording, not silence

## ADDED Requirements

### Requirement: The blade creature's footfalls are heard
A shown, living blade creature SHALL make a footfall for each stride of ground it covers, in play and in scripted
scenes. Standing still or being placed somewhere else SHALL make none.

#### Scenario: It walks to her
- **WHEN** the creature walks across the medbay
- **THEN** its steps are heard in time with the ground it covers
