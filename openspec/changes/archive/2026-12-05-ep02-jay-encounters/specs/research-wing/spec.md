## ADDED Requirements

### Requirement: South berth routing terminal in the Docking Bay
In Jay's act, the south berth counter under `BERTH W-1` in `W8` SHALL have an `[E]` terminal screen that shows the Research Wing's exit status and transit route. Dismissing the map SHALL complete `obj_wing_jay_console` and, if Jay still needs the pass, direct him to it on the same counter.

#### Scenario: Using the berth routing terminal
- **WHEN** Jay walks up to the south berth counter in `W8` and presses `E` on its screen
- **THEN** a dark terminal map opens over the paused game and marks the Moon Pool empty, the Arrival Concourse sealed, and the route through Keeper's Service Hall, South Track Tunnel, and Track Maintenance to `R16a` as requiring the Track Maintenance Pass
- **AND** closing the map completes `obj_wing_jay_console` and points Jay to the pass beside the terminal if he needs it

#### Scenario: Taking the pass before reading the screen
- **WHEN** Jay takes the pass first and later dismisses the routing map
- **THEN** the pass stays in inventory, the completed counter steps stay complete, and the current onward objective is preserved

#### Scenario: Josh's act hides the terminal prompt
- **WHEN** Josh stands at the south berth counter in `W8` during Josh's act
- **THEN** no berth routing terminal `[E]` prompt is active on the counter

### Requirement: Kerrigan rises from Vault B on the return up the spine
When Jay returns north up the Research Spine with `track_maint_pass`, Kerrigan SHALL rise in Vault B and sprint after Jay through `D_W2_W5b` as an alerted `rusher`. The static corpse SHALL disappear as the ambush begins, and a horror music cue SHALL play. Risen Kerrigan SHALL wear his armored guard uniform, have 105 base HP before difficulty scaling, and appear with one arm missing and moderate blood spatter.

#### Scenario: Returning north up the spine with the pass
- **WHEN** Jay holds `track_maint_pass` and walks north up `W2` past the offices toward the Specimen Vault
- **THEN** Kerrigan's static corpse is gone from `W5b`, scary ambush music starts, and one-armed blood-spattered Kerrigan sprints out of `D_W2_W5b` to attack Jay

#### Scenario: First walk south to the dock
- **WHEN** Jay walks south down `W2` toward `W8` before taking `track_maint_pass`
- **THEN** Kerrigan's static corpse remains slumped inside `W5b` and the ambush does not fire

#### Scenario: The pass arms the return crossing
- **WHEN** Jay has crossed the trigger outbound and takes the pass at the berth
- **THEN** the dock stays quiet while he remains there
- **AND** his return crossing starts one sustained running approach through the vault doorway into melee range if Jay holds position

#### Scenario: Defeating Kerrigan
- **WHEN** Jay kills risen Kerrigan
- **THEN** the ambush music fades out, the encounter group is marked cleared, and reloading a later save does not respawn him

### Requirement: Risen workers guard Track Maintenance after power returns
When Jay completes the CRT switchboard in `W12`, two or three risen workers SHALL spawn in `W13` between `D_tunnel_maint` and `D_maint_R16a`. Each worker SHALL use a regular human crew body, soaked in blood, with milky-white eyes. The workers SHALL be absent in Josh's act and before the switchboard completes.

#### Scenario: Entering Track Maintenance after restoring traction power
- **WHEN** Jay completes the `W12` switchboard and walks through `D_tunnel_maint` into `W13`
- **THEN** 2–3 blood-soaked, white-eyed regular-crew workers confront him in `W13` on the way to `D_maint_R16a`

#### Scenario: Before the switchboard completes
- **WHEN** Jay enters `W13` before completing the `W12` switchboard
- **THEN** no risen workers have spawned in `W13`

### Requirement: The Track Maintenance workers are revealed with a hit and give chase
The first time `D_tunnel_maint` opens on the active workers, the `labB` score SHALL play its ambush cue with a stab stinger and the workers SHALL turn on Jay at once. While they are active, `D_keeper_tunnel` SHALL be held open so they can follow Jay through `W12` into the Keeper's Service Hall (`W10`).

#### Scenario: The door opens on them
- **WHEN** `D_tunnel_maint` opens for the first time with the workers active, whether Jay or a worker opens it
- **THEN** a stinger hits as the door opens, the ambush cue rises, and the workers turn and come for Jay
- **AND** restoring a checkpoint with the workers still active starts the ambush cue without the stinger

#### Scenario: Backing off into the hall
- **WHEN** Jay retreats from `W13` through `W12` into `W10` with workers still active
- **THEN** the workers follow him down and up the tunnel stairs and through the held-open `D_keeper_tunnel`, and none is removed as unreachable

### Requirement: Pistol ammunition in Jay's pass
Jay's act SHALL include a pistol ammunition pickup (`ammo_pistol`, hidden in Josh's act) at the south berth counter in `W8` so a player carrying low ammunition from Episode 1 has enough rounds to fight Kerrigan and the `W13` workers.

#### Scenario: Passing the berth as Josh
- **WHEN** Josh passes within collection range of the ammo, later becomes Jay, and returns to the berth
- **THEN** the supply is still available to Jay, and collecting it once persists across reload

#### Scenario: Ammunition is available only in Jay's act
- **WHEN** `research_wing` loads in Josh's act vs. Jay's act
- **THEN** the pistol ammunition pickup is hidden and inactive in Josh's act and available to collect in Jay's act

## MODIFIED Requirements

### Requirement: The guards' fates
In Jay's act, until Jay triggers Kerrigan's return-trip ambush from `W8`, Kerrigan's static body SHALL lie inside the Specimen Vault (`W5b`), against its wall beside the forced door, in a corpse pose with blood and his left arm already missing. Once Kerrigan rises for the Spine ambush (or on loading a save where the ambush has already fired or cleared), the static corpse SHALL NOT be present. In Jay's act Pruitt's blood SHALL pool at the W10 keeper's hatch with spatter and a smear into the vault. His trail SHALL end in `R16c` with his body missing. Josh SHALL see neither body nor the hatch blood.

#### Scenario: Into the vault
- **WHEN** Jay walks in through the Specimen Vault's forced door with his flashlight on before taking the pass in `W8`
- **THEN** a guard in Jay's own uniform lies dead against the wall beside the door

#### Scenario: At the keeper's hatch
- **WHEN** Jay investigates the keeper's hatch in W10
- **THEN** he finds Pruitt's blood and the smear leading through the hatch into the vault

#### Scenario: Into the vault after Kerrigan rises
- **WHEN** Jay looks inside `W5b` after Kerrigan's ambush has fired
- **THEN** Kerrigan's static corpse is no longer against the wall

### Requirement: The empty dock
In Jay's act the moon pool SHALL be empty. Entering the bay SHALL play Jay's line "Sub's gone. Course it is.", complete `obj_wing_jay_dock`, and take checkpoint `cp_wing_jay_dock`. The route SHALL continue from the dock. If Jay needs the pass, the objective SHALL point to the south berth terminal or directly to the pass if he already read the terminal.

#### Scenario: Reaching the dock
- **WHEN** Jay walks from the dock decontamination room into the bay
- **THEN** the pool is empty, Jay says the sub is gone, `obj_wing_jay_dock` completes, `obj_wing_jay_console` points directly to the south berth counter terminal, and `cp_wing_jay_dock` saves

### Requirement: Track Maintenance Pass at the empty dock
In Jay's act, `W8` Docking Bay SHALL hold a `track_maint_pass` key pickup on the south berth counter (`console_bank` under `BERTH W-1`, hidden and inactive in Josh's act). The pass objective (`obj_wing_jay_pass`) SHALL target the pass's counter location accurately (not `"room:W8"`). Taking `track_maint_pass` SHALL complete `obj_wing_jay_pass` (and `obj_wing_jay_console` if still open), add `track_maint_pass` to Jay's items, unlock `D_keeper_tunnel` when used (which otherwise stays red/locked), and set the objective to reach the transit tunnel via `D_keeper_tunnel`.

#### Scenario: Taking the pass at the dock
- **WHEN** Jay picks up `track_maint_pass` from the south berth counter in `W8`
- **THEN** `track_maint_pass` is added to his items, `obj_wing_jay_pass` completes, and the active objective points to `D_keeper_tunnel`

#### Scenario: Trying the tunnel door without the pass
- **WHEN** Jay approaches or uses `D_keeper_tunnel` before taking `track_maint_pass`
- **THEN** the door stays locked with its red indicator and refuses him

### Requirement: Track Maintenance Room and R16a reunion with Heins
West of `W12` (`D_tunnel_maint` at `22,11,w`), Track Maintenance (`W13`, `20..21,11` and `21,12`) SHALL open north via `D_maint_R16a` (`21,10,s`, `-0.6 m` steps in `R16a`) onto `R16a`'s platform. That door SHALL stay locked after the switchboard until the `W13` workers are cleared. Once it is unlocked, crossing into `R16a` through it SHALL bring Katie Heins (`heins`, `chief`) down toward Train Car B, complete the objective, and save `cp_wing_jay_train`. The reunion SHALL retire any remaining encounter enemies and lead into the Security Room ending after Heins's final line.

#### Scenario: Opening onto the R16a platform
- **WHEN** Jay opens the unlocked platform door and enters `R16a` from `W13`
- **THEN** Heins meets him on the `R16a` platform heading for the lit train and `cp_wing_jay_train` saves
- **AND** the player can resume from that checkpoint through the ordinary save flow

#### Scenario: Running past the workers
- **WHEN** Jay uses `D_maint_R16a` with workers still alive
- **THEN** the door refuses him, locked, and stays shut until the last worker is down (a worker removed as unreachable counts as down)

#### Scenario: Clearing Track Maintenance
- **WHEN** the last `W13` worker is killed
- **THEN** `D_maint_R16a` unlocks with an audible clunk and opens onto the platform as Jay approaches

#### Scenario: The reunion ends the episode
- **WHEN** Heins finishes `wing_heins_train_03` on the platform
- **THEN** she turns toward Car B, the episode cuts to the Security Room, and Episode 2 is recorded as completed

### Requirement: Jay's pass survives a load
Loading a save in Jay's act SHALL restore the burnt lobby and jammed fire door, the open dark Specimen Vault with cracked glass, the open observation room and `D_W5c_keeper`, the forced `D_W5b_keeper`, the empty moon pool, and Josh's body in `R16c`. Loading SHALL restore Kerrigan's corpse before the ambush, powered Car B and unlocked `D_maint_R16a` after the switchboard, and Heins by the train after the reunion. Cleared encounters and completed scenes SHALL stay cleared or completed.

#### Scenario: Reloading after the reveal
- **WHEN** `cp_wing_jay_case` is loaded from the title
- **THEN** Jay stands in the observation room with the case open, the vault door open and the dock objective active, without repeating the reveal dialogue

#### Scenario: Restoring an unresolved ambush
- **WHEN** Jay restores a save recording the start of the ambush with Kerrigan still active
- **THEN** exactly one live Kerrigan can still attack, the corpse stays absent, and the opening stinger does not repeat

#### Scenario: Reloading after the Kerrigan ambush
- **WHEN** a save taken after Kerrigan was defeated is loaded from the title
- **THEN** Kerrigan's static body is absent from `W5b`, Kerrigan does not respawn, and no ambush music plays

#### Scenario: Reloading after the tunnel switchboard
- **WHEN** `cp_wing_jay_switch` is loaded from the title
- **THEN** Train Car B is lit ahead in `R16a`, `wing_jay_w13` is active and `D_maint_R16a` locked if the workers are still pending, the door is unlocked if they were cleared, and entering the platform triggers the Heins meeting
