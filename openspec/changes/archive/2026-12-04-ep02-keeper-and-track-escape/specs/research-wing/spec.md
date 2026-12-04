# research-wing Specification Delta

## ADDED Requirements

### Requirement: Keeper's Service Hall and Cold Feed Prep
The wing SHALL have a Keeper's Service Hall (`W10`, cells `23..25,12` and `25,13`) off `W5c`'s north wall (`D_W5c_keeper` at `23,13,n`, locked in Josh's act and unlocked in Jay's), keeping `z <= 10, x >= 23` clear of rooms and placing no room behind the back of `W5b`. `W10` SHALL join `W5b` through `D_W5b_keeper` (`25,14,n`, cut `tamper_seal`, forced open in Jay's act), Cold Feed Prep (`W11`, `26..27,12..13`), and `D_keeper_tunnel` (`23,12,w`, requiring `track_maint_pass`).

#### Scenario: Josh in the observation room
- **WHEN** Josh enters `W5c` during Josh's act and tries `D_W5c_keeper`
- **THEN** `D_W5c_keeper` stays locked and refuses him

#### Scenario: Jay explores the keeper perimeter
- **WHEN** Jay opens `D_W5c_keeper` from `W5c`
- **THEN** he can enter `W10`, see the cut seal on `D_W5b_keeper` into `W5b`, enter `W11` Cold Feed Prep, and is refused at `D_keeper_tunnel` until holding `track_maint_pass`

### Requirement: Track Maintenance Pass at the empty dock
In Jay's act, `W8` Docking Bay SHALL hold a `track_maint_pass` key pickup at the dock crew station (hidden and inactive in Josh's act). Taking `track_maint_pass` SHALL set the objective to unlock `D_keeper_tunnel` off the Keeper's Service Hall and reach the transit tunnel.

#### Scenario: Taking the pass at the dock
- **WHEN** Jay picks up `track_maint_pass` in `W8`
- **THEN** `track_maint_pass` is added to his items and the active objective points to `D_keeper_tunnel`

### Requirement: South Track Tunnel at track level
West of `D_keeper_tunnel`, the South Track Tunnel (`W12`, cells `22,11..12`) SHALL have its floor at track level (`-0.6 m`), with each of its doors (`D_keeper_tunnel` and `D_tunnel_maint`) in a deck-level alcove with steps down to the track bed, so Jay crosses the dead track between them. A full-height see-through grille SHALL close the tunnel's north mouth into `R16a`, keeping Train Car B in view while keeping Jay off the platform.

#### Scenario: Crossing the tunnel
- **WHEN** Jay steps down from the `D_keeper_tunnel` alcove into `W12`
- **THEN** he can cross the rails and climb into the `D_tunnel_maint` alcove, and the grille stops him walking north up the track into `R16a`

### Requirement: Tunnel CRT switchboard
Completing the `wall_terminal` switchboard in `W12` SHALL restore traction power, visibly turn on Train Car B's lights up the tunnel, unlock `D_maint_R16a`, set `wing_jay_switched`, point the objective to `R16a`, and save `cp_wing_jay_switch`.

#### Scenario: Flipping the tunnel switchboard
- **WHEN** Jay completes the CRT switchboard in `W12` and the view fades back from black
- **THEN** Train Car B's cabin and parking lamps are lit ahead in `R16a`, `D_maint_R16a` is unlocked, and `cp_wing_jay_switch` saves

### Requirement: Track Maintenance Room and R16a reunion with Heins
West of `W12` (`D_tunnel_maint` at `22,11,w`), Track Maintenance (`W13`, `20..21,11` and `21,12`) SHALL have no enemy spawns and open north via `D_maint_R16a` (`21,10,s`, `-0.6 m` steps in `R16a`) onto `R16a`'s platform. Opening `D_maint_R16a` after the switchboard SHALL bring Katie Heins (`heins`, `chief`) down toward Train Car B, complete the objective, and save `cp_wing_jay_train` (`episode.json` stays `comingSoon`).

#### Scenario: Opening onto the R16a platform
- **WHEN** Jay opens `D_maint_R16a` from `W13` after completing the tunnel switchboard
- **THEN** no enemies spawn in `W13`, Heins meets him on the `R16a` platform heading for the lit train, and `cp_wing_jay_train` saves

## MODIFIED Requirements

### Requirement: The empty dock
In Jay's act the docking bay SHALL be empty: no sub in the moon pool. Walking into the bay SHALL play Jay's line "Sub's
gone. Course it is.", complete `obj_wing_jay_dock`, set an objective to find transit access at the dock station (unless `track_maint_pass` is already held), and take checkpoint `cp_wing_jay_dock`. The episode SHALL NOT end here, and `episode.json` SHALL stay `comingSoon`.

#### Scenario: Reaching the dock
- **WHEN** Jay walks from the dock decontamination room into the bay
- **THEN** the pool is empty, Jay says the sub is gone, `obj_wing_jay_dock` completes, and a checkpoint is taken

### Requirement: Jay's pass survives a load
Loading any save in Jay's act SHALL restore his pass's state: the lobby burnt out and its fire door jammed, the
Specimen Vault open, dark, its glass cracked and Kerrigan's body in it, the observation room and `D_W5c_keeper` open, `D_W5b_keeper` forced open, the
sub gone, and Josh's body in `R16c`; once `wing_jay_switched` is set, Train Car B lit and `D_maint_R16a` unlocked; once `wing_jay_heins` is set, Heins on the `R16a` platform by the train. A scene already played SHALL NOT replay.

#### Scenario: Reloading after the reveal
- **WHEN** `cp_wing_jay_case` is loaded from the title
- **THEN** Jay stands in the observation room with the case open, the vault door open and the objective still the dock,
  and nothing is said

#### Scenario: Reloading after the tunnel switchboard
- **WHEN** `cp_wing_jay_switch` is loaded from the title
- **THEN** Train Car B is lit ahead in `R16a`, `D_maint_R16a` is unlocked, and opening it triggers the Heins platform meeting

### Requirement: Story jumps through Jay's pass
With `?debug`, `research_wing` SHALL offer `jay_lobby` (the burnt lobby, facing the jammed fire door), `jay_vaults`
(the spine outside the open Specimen Vault, the observation room in reach), `jay_dock` (the dock decontamination room
facing the bay, the directive read), `jay_keeper` (inside `W10` facing `W5b`'s cut-seal hatch and `W11`), `jay_tunnel` (in `W12` at the CRT switchboard holding `track_maint_pass`), and `jay_r16a` (in `W13` facing unlocked `D_maint_R16a` with `wing_jay_switched` set). Each SHALL set the flags of everything before it and put the wing in the state a
load would; walking into the bay from `jay_dock` SHALL play the dock.

#### Scenario: Jumping to the vaults
- **WHEN** the level is opened with `jump=jay_vaults`
- **THEN** Jay stands in the spine facing the open Specimen Vault with the goal set, and the observation room's door
  stands open across the spine's north end

#### Scenario: Jumping to the R16a threshold
- **WHEN** the level is opened with `jump=jay_r16a`
- **THEN** Jay stands in `W13` facing unlocked `D_maint_R16a` with Train Car B lit, and opening the door triggers the Heins platform meeting
