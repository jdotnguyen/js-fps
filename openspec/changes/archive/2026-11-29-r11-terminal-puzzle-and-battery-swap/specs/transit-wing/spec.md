# Spec Delta

## MODIFIED Requirements

### Requirement: Power Bay shell replaces the Control Room
`R11` SHALL be named "Power Bay" and occupy a `12 m x 12 m` (`3x3` cells) footprint with a `5.0 m` ceiling height. Its legacy control-room console banks and combat spawns/break-in vents SHALL be absent, leaving a non-combat walkable Power Bay with `D_R10_R11` south, `D_R13d_R11` north, Giles's west-wall transit power-up terminal (`final_console` / `r11_giles_task`), a compact Phase 1 circuit terminal to the right of Giles's terminal, a Phase 2 lever-release battery dock to the left of Giles's terminal, and a spare charged power cell resting on the south `platform_trolley`.

#### Scenario: Entering R11 from the Pump Room
- **WHEN** Jay walks north through `D_R10_R11` into `R11`
- **THEN** he enters a `5.0 m`-tall non-combat industrial bay named "Power Bay" with no combat spawns or break-in vents, Giles's west-wall console flanked by the Phase 1 wall terminal and Phase 2 battery dock, and a spare glowing power cell on the south platform trolley

#### Scenario: Walking straight across R11 to R13d
- **WHEN** `D_R13d_R11` is open and a body walks from `D_R10_R11` to `D_R13d_R11`
- **THEN** it crosses `R11` along an unobstructed aisle (`>= 1.2 m` clear width) without colliding with machinery, legacy consoles, or puzzle props

### Requirement: Phased generator startup rumble and progression to R13d
During the `R11` power-up sequence, Phase 1 SHALL pause until Giles cues Jay via VO to the small terminal right of his console and Jay solves its circuit-routing puzzle, energizing Bank 1 (`r11_bank_1a`/`1b`) with `generatorPhase1`. Phase 2 SHALL pause until Giles calls out the dead battery via VO, turns around toward `platform_trolley`, and points at the spare cell while Jay pulls the dock lever to drop the dead battery and inserts the fresh cell (auto-locking the lever), energizing Bank 2 (`r11_bank_2a`/`2b`) with `generatorPhase2`. Phase 3 SHALL run automatically to energize Bank 3 (`r11_bank_3a`/`3b`) with `generatorPhase3`, set `r11_powered`, open `D_R13d_R11`, save `cp_r11_powered`, and guide the player east through `R13d` toward `R15a` Departure Boarding Bay with no combat spawns.

#### Scenario: Three-phase generator rumble synchronized with light banks
- **WHEN** `r11_power_bay` progresses through Phase 1 (terminal circuit solved), Phase 2 (battery swap locked), and Phase 3 (automatic energization)
- **THEN** phases 1, 2, and 3 each play their dedicated low-rumbling generator startup SFX alongside the west-to-east overhead light banks energizing and turbine rotors spinning up

#### Scenario: Phase 1 gated by the right-side circuit terminal
- **WHEN** Giles diagnoses the phase-relay lockout in `R11` and cues Jay to the small terminal to his right
- **THEN** the right-side terminal becomes interactable, solving its bottom-left to top-right circuit puzzle fades back to `R11`, and Bank 1 energizes alongside `generatorPhase1`

#### Scenario: Phase 2 gated by Giles pointing and the lever battery swap
- **WHEN** Phase 1 stabilizes and Phase 2 faults on the dead battery
- **THEN** Giles delivers his dead-battery VO, turns around to face the south platform trolley, and plays his `point` gesture toward the spare power cell
- **AND** once Jay pulls the dock lever to drop the dead cell and inserts the fresh cell (automatically locking the lever down), Bank 2 energizes alongside `generatorPhase2`

#### Scenario: Proceeding from energized Power Bay into Maintenance Corridor
- **WHEN** Phase 2 completes and Phase 3 automatically finishes energizing Bank 3
- **THEN** `r11_powered` is set, `D_R13d_R11` opens with no `rusher` or enemy spawns (never sealed behind the squad), a checkpoint (`cp_r11_powered`) saves, and the objective directs Jay through `R13d` to `R15a` Departure Boarding Bay

#### Scenario: Post-power checkpoint restore
- **WHEN** the game loads `cp_r11_powered`
- **THEN** `R11` is energized, the Phase 1 terminal is marked solved, the Phase 2 dock holds the live green cell with lever locked down and dead cell settled on the floor, and no combat enemies are active

## REMOVED Requirements

### Requirement: Power Bay three-phase generator holdout and bulkhead rusher breach
**Reason**: Reverts `R11 Power Bay` to a non-combat interactive pacing beat before the transit ride and `R16` arrival finale, replacing the three wave-gated combat phases and `R13d` rusher breach with the Phase 1 terminal circuit puzzle and Phase 2 physical battery swap.
**Migration**: Remove `R11` break-in vents (`r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se`), `R11` wave spawns (`r11_wave_1a/1b/2`), and `R13d`'s `r13d_bulkhead_rusher` spawn (`r11_wave_3`); retain the `rusher` enemy variant/model in the codebase for future encounters.
