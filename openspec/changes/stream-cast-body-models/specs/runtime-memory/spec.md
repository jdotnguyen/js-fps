# Spec Delta

## MODIFIED Requirements

### Requirement: No memory growth over a session
A scripted play session SHALL return to its post-load level. After 10 minutes of repeated enemy spawns, kills and gore, then all enemies removed and gore settled, JS heap after a forced garbage collection SHALL be within 10% of the post-load value. Live GPU textures and buffers SHALL be within 5% of the post-load count. Each comparison SHALL be made with the player in the room the baseline was taken in, after the streamed body models have settled (body-model-streaming).

#### Scenario: Enemy churn
- **WHEN** waves of 8 shamblers are spawned and killed for 10 minutes, then every enemy is removed
- **THEN** the JS heap after garbage collection is within 10% of the value taken right after the level loaded
- **AND** the number of live GPU textures and buffers is within 5% of the post-load count

#### Scenario: Restart from checkpoint
- **WHEN** the player restarts from the same checkpoint five times
- **THEN** JS heap and live GPU resource counts after the fifth restart match the first within the same tolerances

#### Scenario: A walk away and back
- **WHEN** the player walks from R02 to R11 and back to R02, and the streamed models have settled
- **THEN** JS heap and live GPU resource counts match those taken in R02 before the walk within the same tolerances
