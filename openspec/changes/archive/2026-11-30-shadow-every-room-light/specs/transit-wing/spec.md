# Spec Delta

## MODIFIED Requirements

### Requirement: Arrival Concourse massacre blood dressing and flickering overhead lighting
`R16b` SHALL layer dense, glossy photographic blood decals (`blood_decal`, including multi-quad clusters sharing cached materials from `public/assets/textures/blood/` across all five families: `pool`, `spatter`, `smear`, `leak`, and `drop`) heavily over its clean floor, all four faces of all six `concourse_pillar`s from floor to ceiling, the west focal wall, north and south perimeter walls, east corner walls, stair seam header, and check-in booth fronts, with zero blocking colliders and staggered depth offsets to prevent z-fighting. `R16b` SHALL omit rotating red emergency beacons and instead light the hall with flickering and failing overhead main lights (`flicker` / `failing`, each casting shadows) while preserving named-light blackout support (`tintRoomLights('R16b', 'black')`).

#### Scenario: Dense blood coverage across the clean concourse
- **WHEN** `R16b` is loaded in `slice01`
- **THEN** all five photographic blood texture families (`pool_*`, `spatter_*`, `smear_*`, `leak_*`, `drop_*`) are heavily plastered across the floor, walls, pillars, and booth fronts with no blocking colliders and merged by shared material

#### Scenario: Flickering overhead lighting without rotating red beacons
- **WHEN** `R16b` loads under default lighting
- **THEN** its six overhead main lights run `flicker` and `failing` patterns (each casting shadows, with pillar shadows across the blood-soaked floor on High), and no `transit_rotating_beacon` props or red beacon lights are present in `R16b`
