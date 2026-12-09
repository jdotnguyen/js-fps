# Spec Delta

## ADDED Requirements

### Requirement: No reflection render without water in view
The water reflection SHALL be rendered only in frames where at least one visible standing-water surface lies at least
partly inside the camera's view. A surface coming into view SHALL show its reflection in the first frame it is seen.

#### Scenario: Looking away from the water
- **WHEN** Jay stands in a flooded room and looks up at the ceiling so no water is in view
- **THEN** the frame renders no reflection

#### Scenario: Turning back
- **WHEN** Jay then turns back to face the water
- **THEN** the reflection shows on the first frame the water is in view
