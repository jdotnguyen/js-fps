# Spec Delta

## MODIFIED Requirements

### Requirement: Out of freight into the service corridor
After the lobby fire, when Josh walks out of freight storage into the service corridor, the freight door SHALL lock
behind him, the service corridor and the decontamination room SHALL pulse red with sirens turning, the decontamination
room's door into the lobby SHALL be sealed, `D_W0_W6` SHALL stay locked until the `W7` comms post scene finishes, and `W0`'s door into `R16c` SHALL stand forced open wide enough to walk
through. The decontamination room SHALL NOT cycle. After a breath of recovery Josh SHALL say Batch 47 survived and that he is making for the
trains, the objective SHALL point into `W7` ("Sector Comms Post"), and checkpoint `cp_wing_service` SHALL be taken. Freight
jumps, which play freight without the breach, SHALL end at the vestibule as before.

#### Scenario: Out through the grille
- **WHEN** Josh walks from the freight exit vestibule into the service corridor after the fire
- **THEN** the door behind him locks, the corridor is red, `D_W0_W6` is locked, the objective points to `W7`, and `cp_wing_service` is taken

#### Scenario: The lobby door
- **WHEN** Josh tries the decontamination room's door into the lobby after `W7`
- **THEN** it stays sealed

#### Scenario: Staying to watch the gate in the connected josh_trails browser check
- **WHEN** Josh watches the grille close and the Stalker strike, then enters Service
- **THEN** he can hear the gate settle and his breath release before the alarm and the Batch 47 line. He remains free to move and look throughout

#### Scenario: Running straight to Service in the connected josh_trails browser check
- **WHEN** Josh reaches Service before the impact or his recovery finishes
- **THEN** the lock, checkpoint and W7 objective apply on entry. The alarm, his breathing, the Batch 47 line and Heins’s challenge are spaced or mixed so speech remains intelligible and no late Freight cue interrupts the exchange

#### Scenario: Returning to Service
- **WHEN** the player loads the Service checkpoint or starts at `josh_service`
- **THEN** a load preserves Service progression without replaying the escape and the jump retains its existing Service introduction without a simulated gate collision
