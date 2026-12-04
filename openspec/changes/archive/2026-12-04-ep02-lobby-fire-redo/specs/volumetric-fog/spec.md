# Spec Delta

## ADDED Requirements

### Requirement: Smoke banked down from the ceiling
A room MAY author its volume as smoke instead of floor mist. Smoke SHALL be densest under the ceiling and bank down to
an authored depth, below which it thins to a light haze over the floor. It SHALL darken what lies behind it, as smoke
does, rather than glow pale like mist, and it SHALL stay inside its room's bounds like a mist volume.

#### Scenario: Looking into a smoke-filled room through glass
- **WHEN** the player looks through a glass partition into a room whose smoke volume is at full density
- **THEN** the upper part of the room is lost in dark smoke and the far wall cannot be made out above head height
- **AND** the lower part of the room shows through a thinner haze
- **AND** no smoke appears on the player's side of the glass

#### Scenario: A smoke room at density zero
- **WHEN** a room's smoke volume is at density `0`
- **THEN** the room looks exactly as it does with no volume

### Requirement: Fires light smoke from below
Each `fire` prop in a room with a smoke volume SHALL light that smoke from the height of its flames, flickering with
them, without adding a scene light. A fire with no flames SHALL light it only faintly. The room's lamps SHALL still
light the smoke as they light mist.

#### Scenario: Orange flicker through the smoke
- **WHEN** the player looks through glass at smoke above a burning `fire` prop
- **THEN** the smoke over the fire glows orange from below and flickers, brightest just above the flames and fading
  toward the ceiling and away from the fire

#### Scenario: Fires burnt down
- **WHEN** a smoke room's fires are all smouldering (`flames: false`)
- **THEN** the smoke shows only a faint warm glow over them

### Requirement: Smoke on Low quality
On Low quality, where the volumetric pass is off, a room with a smoke volume above density `0` SHALL show a cheap
stand-in: dark smoke layers drifting under its ceiling, fading in and out with the volume's density, so the room still
reads as smoke-filled. Switching quality SHALL swap between the volume and the stand-in without a reload.

#### Scenario: The lobby on Low
- **WHEN** quality is Low and the player looks into a room whose smoke volume is at full density
- **THEN** dark smoke layers hang under its ceiling and drift slowly

#### Scenario: Switching from Low to High while it burns
- **WHEN** the player switches quality from Low to High while looking into that room
- **THEN** the stand-in layers disappear and the volumetric smoke shows instead, without a reload
