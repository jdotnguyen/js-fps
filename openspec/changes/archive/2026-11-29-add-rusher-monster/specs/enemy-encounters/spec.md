# Spec Delta

## ADDED Requirements

### Requirement: Rusher enemy variant pursues and slashes aggressively
The enemy roster SHALL include a `rusher` variant that uses the dedicated `rusher` body model, moves significantly faster than a standard shambler with frequent lurch bursts, carries medium-high health (higher than a shambler, lower than a hero), and executes fast, longer-reach close-quarters slashes rather than frequent slow grabs. Spawn points and `?enemies=rusher` debug spawns SHALL accept `rusher` as a valid variant.

#### Scenario: Spawning a rusher
- **WHEN** an encounter or debug command spawns a `rusher`
- **THEN** it spawns with the `rusher` body model, faster base speed and faster attack windup than `shambler`, and base health above `shambler` and below `hero`

#### Scenario: Rusher is validated in level spawn points
- **WHEN** a level spawn point specifies `"variant": "rusher"`
- **THEN** level loading and spawn resolution accept it without error and spawn a `rusher`
