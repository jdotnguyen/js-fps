# Spec Delta

## ADDED Requirements

### Requirement: Each supply has its own pickup sound
Collecting pistol rounds, shotgun shells or a medkit SHALL play a sound at the moment it is collected. Each of the three SHALL have its own sound, told apart by ear: a handful of brass cartridges for pistol rounds, chunkier plastic hulls for shotgun shells, and a soft case being grabbed for a medkit. A supply dropped by an enemy SHALL sound the same as a placed one.

#### Scenario: Pistol rounds
- **WHEN** Jay walks over a box of pistol rounds and collects it
- **THEN** the pistol-round pickup sound plays once

#### Scenario: Shotgun shells
- **WHEN** Jay collects shotgun shells while carrying the shotgun
- **THEN** the shell pickup sound plays once, and it is not the pistol-round sound

#### Scenario: Medkit
- **WHEN** Jay collects a medkit below full health
- **THEN** the medkit pickup sound plays once

#### Scenario: Enemy drop
- **WHEN** Jay collects pistol rounds an enemy dropped
- **THEN** the same pistol-round pickup sound plays

### Requirement: Only a collected supply makes a pickup sound
A pickup sound SHALL play only when a supply is actually collected. A supply that stays where it is SHALL make none, and loading or restarting SHALL NOT replay sounds for supplies taken earlier. The shotgun weapon pickup SHALL have no pickup sound beyond the sounds of drawing it, and key items SHALL stay silent.

#### Scenario: Medkit at full health
- **WHEN** Jay walks over a medkit at full health
- **THEN** the medkit stays and no sound plays

#### Scenario: Shells before the shotgun
- **WHEN** Jay walks over shotgun shells before he carries the shotgun
- **THEN** the shells stay and no sound plays

#### Scenario: Loading a save
- **WHEN** a save is loaded in which several supplies were already taken
- **THEN** no pickup sound plays

#### Scenario: Taking the shotgun
- **WHEN** Jay takes the shotgun from the armory rack
- **THEN** the shotgun is drawn with its pump sound and no pickup sound plays

### Requirement: Pickup sounds are heard as the player's own
A pickup sound SHALL be heard at the listener, without direction, distance falloff or occlusion, and SHALL follow the SFX volume setting. Repeated pickups of one kind SHALL vary in take or pitch. A pickup sound SHALL NOT count as a noise for infected hearing. If its recording is not available, the supply SHALL still be collected, silently.

#### Scenario: SFX volume
- **WHEN** the player sets SFX volume to 0% and collects a supply
- **THEN** no pickup sound is heard

#### Scenario: Two boxes in a row
- **WHEN** Jay collects two boxes of pistol rounds one after the other
- **THEN** the two sounds are not an identical repeat

#### Scenario: Collected during a fight
- **WHEN** Jay collects a drop while firing among infected
- **THEN** the pickup sound can be heard over the fight, and no infected reacts to it

#### Scenario: Recording not loaded
- **WHEN** a supply is collected before its recording has loaded, or the file is missing
- **THEN** the supply is collected with its message and HUD change, and the game carries on without an error
