# Spec Delta

## ADDED Requirements

### Requirement: Fire light pattern
A light SHALL be able to take a `fire` pattern: an uneven, warm flicker that never cuts to dark, so a room lit by a fire
reads as firelight. With reduced flashing it SHALL change no more than three times a second and stay above 80% of its
strength.

#### Scenario: A lobby on fire
- **WHEN** a scene sets a room's lights to `fire` with an orange tint
- **THEN** the room's light wavers warmly up and down without ever going dark

#### Scenario: Reduced flashing
- **WHEN** reduced flashing is on and a room's lights are `fire`
- **THEN** the light still wavers, slowly and gently
