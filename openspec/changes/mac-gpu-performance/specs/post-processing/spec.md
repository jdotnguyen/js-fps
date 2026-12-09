# Spec Delta

## ADDED Requirements

### Requirement: Ambient occlusion at half resolution on dense displays
When the tier's pixel ratio is 1.5 or more, ambient occlusion SHALL be computed at half resolution and upsampled with
depth awareness, so creases keep their contact shading and no halo crosses a depth edge. Below 1.5 it SHALL be computed
at full resolution. Dynamic resolution changing the render scale SHALL NOT switch it.

#### Scenario: High on a Retina display
- **WHEN** quality is High at a render pixel ratio of 2 and the player looks at a crate against a wall
- **THEN** the crease under the crate is darkened as at full resolution, with no light or dark fringe along the crate's silhouette
