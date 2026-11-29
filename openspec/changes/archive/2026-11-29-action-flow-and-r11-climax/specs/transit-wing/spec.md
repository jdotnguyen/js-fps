# Spec Delta

## MODIFIED Requirements

### Requirement: Power Bay shell replaces the Control Room
`R11` SHALL be named "Power Bay" and occupy a `12 m x 12 m` (`3x3` cells) footprint with a `5.0 m` ceiling height. Its legacy control-room console banks and legacy `r11_climax` spawns SHALL be removed, leaving a walkable Power Bay with `D_R10_R11` south, `D_R13d_R11` north, a west-wall transit power-up terminal anchor (`final_console` / `r11_giles_task`), and recessed physical break-in points for the Power Bay generator holdout.

#### Scenario: Entering R11 from the Pump Room
- **WHEN** Jay walks north through `D_R10_R11` into `R11`
- **THEN** he enters a `5.0 m`-tall industrial bay named "Power Bay" with no legacy control-room console banks and no active enemies until the generator sequence starts

#### Scenario: Walking straight across R11 to R13d
- **WHEN** `D_R13d_R11` is open and a body walks from `D_R10_R11` to `D_R13d_R11`
- **THEN** it crosses `R11` along an unobstructed aisle (`>= 1.2 m` clear width) without colliding with machinery, legacy consoles, or combat obstructions

## ADDED Requirements

### Requirement: Power Bay three-phase generator holdout and bulkhead rusher breach
During `r11_power_bay`, Giles's three breaker stages SHALL each pair a light-bank spin-up with a wave-gated (`waitGroup`) combat beat backed by physical vent and wall-panel break-ins (`r11_wave_1`, `r11_wave_2`), capped in Phase 3 by a `rusher` (`r11_wave_3`) bursting through the opening `D_R13d_R11` bulkhead from `R13d`. The Power Bay checkpoint and train walk SHALL begin only once `r11_wave_3` is cleared, and post-power saves SHALL restore all grates fallen with no enemies active.

#### Scenario: Wave-gated generator phases
- **WHEN** `r11_power_bay` runs from `D_R10_R11` opening
- **THEN** Breaker 2 waits until `r11_wave_1` is cleared, Breaker 3 waits until `r11_wave_2` is cleared, and each break-in tears loose a physical grate or wall panel before its enemies enter the bay

#### Scenario: Phase 3 bulkhead rusher breach
- **WHEN** Bank 3 energizes and `D_R13d_R11` grinds open
- **THEN** a `rusher` bursts through the opening bulkhead from `R13d` into `R11`, and the Power Bay objective completes and `r11:walk_to_train` fires only after it is killed

#### Scenario: Post-power checkpoint restore
- **WHEN** the game loads `cp_r11_powered`
- **THEN** `R11` is energized, all Power Bay break-in grates lie silently on the floor, and no wave enemies are active
