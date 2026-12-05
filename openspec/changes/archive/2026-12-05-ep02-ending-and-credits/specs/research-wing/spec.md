# Spec Delta

## MODIFIED Requirements

### Requirement: Track Maintenance Room and R16a reunion with Heins

West of `W12` (`D_tunnel_maint` at `22,11,w`), Track Maintenance (`W13`, `20..21,11` and `21,12`) SHALL have no enemy spawns and open north via `D_maint_R16a` (`21,10,s`, `-0.6 m` steps in `R16a`) onto `R16a`'s platform. Opening `D_maint_R16a` after the switchboard SHALL bring Katie Heins (`heins`, `chief`) down toward Train Car B, complete the objective, and save `cp_wing_jay_train`. The reunion SHALL end Episode 2 once Heins's last line has played (security-room-scene spec).

#### Scenario: Opening onto the R16a platform

- **WHEN** Jay opens `D_maint_R16a` from `W13` after completing the tunnel switchboard
- **THEN** no enemies spawn in `W13`, Heins meets him on the `R16a` platform heading for the lit train, and `cp_wing_jay_train` saves
- **AND** the player can resume from that checkpoint through the ordinary save flow

#### Scenario: The reunion ends the episode

- **WHEN** Heins finishes `wing_heins_train_03` on the platform
- **THEN** Episode 2 ends with Heins's turn toward Car B and the cut to the Security Room, and Episode 2 is recorded as completed

## ADDED Requirements

### Requirement: The train checkpoint leads to the ending
Loading `cp_wing_jay_train` SHALL put Jay on the `R16a` platform with Heins by the train, play none of the reunion's
lines or the radio call again, and then play Heins's turn and the cut that end Episode 2 (security-room-scene spec).
A load at any earlier checkpoint SHALL NOT end the episode before the reunion's last line.

#### Scenario: Loading at the train
- **WHEN** `cp_wing_jay_train` is loaded from the title
- **THEN** within a few seconds of the load, Heins turns toward Car B and the picture cuts to the Security Room, with no line repeated

#### Scenario: Loading at the switchboard
- **WHEN** `cp_wing_jay_switch` is loaded and the player has not yet opened `D_maint_R16a`
- **THEN** the episode does not end until the reunion has played through `wing_heins_train_03`

### Requirement: A debug jump to Episode 2's ending
With `?debug`, a story jump SHALL start Jay on the `R16a` platform with Heins by the train, as if the reunion's lines had
just played, so the ending can be watched without playing the episode.

#### Scenario: Watching the ending
- **WHEN** the debug jump to the ending is taken
- **THEN** Heins turns for Car B, the radio comes in, and the picture cuts to the Security Room and on into Episode 2's credits
