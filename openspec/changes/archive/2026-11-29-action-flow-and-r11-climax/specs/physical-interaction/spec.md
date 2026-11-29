# Spec Delta

## ADDED Requirements

### Requirement: Breakable vent grates and service panels fall under physics
A breakable ceiling vent grate or recessed wall service panel SHALL stay flush in its frame until torn loose (`fallen`). With physical interaction on, tearing it loose SHALL release it as a loose rigid body with an outward/downward blast impulse, metal collision sounds, and underfoot player pushing, without blocking movement or navmesh. With physics off it SHALL fall via ballistic fallback, and on `instant: true` it SHALL snap silently to rest on the floor.

#### Scenario: Grate blasted loose with physics on
- **WHEN** a `ventState` step sets a ceiling vent or wall service panel to `fallen` with physical interaction enabled
- **THEN** the grate or panel detaches as a loose rigid body, tumbles onto the floor or nearby geometry with metal impact clatter, and can be nudged underfoot without impeding player movement

#### Scenario: Grate blasted loose with physics off
- **WHEN** a `ventState` step sets a ceiling vent or wall service panel to `fallen` with every physics feature switched off
- **THEN** the grate or panel falls smoothly via its ballistic fallback to its resting spot on the floor

#### Scenario: Instant restore or skip
- **WHEN** a checkpoint restore or sequence skip sets a ceiling vent or wall service panel to `fallen` with `instant: true`
- **THEN** the grate or panel appears at rest on the floor with no physics impulse and no impact sound
