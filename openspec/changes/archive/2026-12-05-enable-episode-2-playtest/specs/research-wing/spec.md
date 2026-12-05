# Research Wing delta

## ADDED Requirements

### Requirement: Episode 2 is playable from the main menu

Episode 2 SHALL be playable from New Game, starting in the Research Wing after its cold open and Sub Descent cinematic. The authored route SHALL run continuously from Josh's dock arrival through the cut to Jay and on to the Train Car B reunion.

#### Scenario: New Game starts on the dock after the opening

- **WHEN** the player starts a new Episode 2 game from the main menu
- **THEN** its cold open plays before Sub Descent, and the cinematic hands off to Josh's arrival at the dock

#### Scenario: Playing through the Research Wing

- **WHEN** the player follows the story from the dock through synthesis, the vaults, Freight, and Arrival Dispatch
- **THEN** the game cuts to Jay and he can reach the Train Car B reunion by obtaining the maintenance pass and restoring traction power

#### Scenario: Continuing from Episode 1

- **WHEN** the player continues from Episode 1's credits or the corresponding end-of-episode save
- **THEN** Episode 2 begins at Josh's dock arrival in the same slot and at the same difficulty, with the carried loadout, health, and items, without replaying either opening scene

## MODIFIED Requirements

### Requirement: Track Maintenance Room and R16a reunion with Heins

West of `W12` (`D_tunnel_maint` at `22,11,w`), Track Maintenance (`W13`, `20..21,11` and `21,12`) SHALL have no enemy spawns and open north via `D_maint_R16a` (`21,10,s`, `-0.6 m` steps in `R16a`) onto `R16a`'s platform. Opening `D_maint_R16a` after the switchboard SHALL bring Katie Heins (`heins`, `chief`) down toward Train Car B, complete the objective, and save `cp_wing_jay_train`. The reunion SHALL leave play active without starting credits or recording Episode 2 as completed.

#### Scenario: Opening onto the R16a platform

- **WHEN** Jay opens `D_maint_R16a` from `W13` after completing the tunnel switchboard
- **THEN** no enemies spawn in `W13`, Heins meets him on the `R16a` platform heading for the lit train, and `cp_wing_jay_train` saves
- **AND** the player can resume from that checkpoint through the ordinary save flow
