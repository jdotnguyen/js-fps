# Spec Delta: creature-motion

## ADDED Requirements

### Requirement: Hybrid gait emits movement and action audio cues
`HybridGait` SHALL report mode and action cues (`coil`, `bound`, `sweep`, and `armSwing` during `frantic_sweep`) with their world position alongside limb touchdowns, so gameplay and the sandbox trigger synced predator audio without polling internal timers.

#### Scenario: Action cues fire on coil, bound, and frantic sweep
- **WHEN** the Stalker enters `coil`, launches `bound`, and runs `sweep`
- **THEN** `onCue` reports `'coil'` on coil entry, `'bound'` on bound launch, and `'sweep'` plus two `'armSwing'` cues during `frantic_sweep`

#### Scenario: Auditioning Stalker audio live in the sandbox
- **WHEN** the viewer opens `/sandbox/creature-rig.html?creature=stalker`
- **THEN** the panel provides a Sound toggle, a floor surface selector (`Metal deck`, `Metal grate`, `Concrete`), an Idle bed toggle, and direct audition buttons for cover hits and vocalisations synced with `HybridGait`
