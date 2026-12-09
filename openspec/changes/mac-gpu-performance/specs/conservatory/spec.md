# Spec Delta

## ADDED Requirements

### Requirement: Foliage within reach of the camera dissolves
Leaves and fronds of the scattered foliage SHALL dissolve with a fine screen pattern between about 0.8 m and 0.3 m from
the camera, and SHALL NOT be drawn nearer than that, so a plant the player brushes past never fills the view. Their
shadows SHALL be unchanged.

#### Scenario: Pushing through ferns
- **WHEN** the player walks a forest path in the conservatory with fern fronds overhanging it
- **THEN** fronds thin out as they pass the camera instead of filling the screen, and the fern's shadow on the path stays whole
