# volumetric-fog Specification

## Purpose
Defines room-bounded, dynamically lit volumetric floor mist: where it appears inside authored room bounds, how live room lights and the player's flashlight illuminate it, how moving actors and impacts part and swirl it, how scripted beats vary its density, and how it scales with quality tiers.

## Requirements

### Requirement: Fog stays inside its authored room volume
A room MAY author a volumetric floor-mist volume with world-space horizontal bounds, a floor base height, a soft upper height fade, and a base density. The mist SHALL appear strictly inside those bounds and SHALL NOT leak into neighbouring rooms, across glass partitions, or out into the exterior ocean.

#### Scenario: Bounded to the medical bay
- **WHEN** the player stands in the security office (`R07`) and looks through the glass into the medical bay (`R08`)
- **THEN** shin-level mist appears on the medical bay floor up to about `0.6 m` above the deck
- **AND** no mist appears on the security office side of the glass

#### Scenario: Clipped against solid objects in the room
- **WHEN** a bed, cart, character, or wall stands inside or behind the fog volume
- **THEN** only the mist in front of that solid surface contributes to its pixel, with no fog bleeding over foreground geometry

### Requirement: Live room lights and flashlight illuminate the mist
A volumetric floor-mist volume SHALL be lit dynamically by the active pooled and shadow lights affecting its room and by the player's flashlight, rather than using a fixed baked tint. Changes in fixture colour, flicker patterns, or lights switching on or off SHALL immediately change the mist's colour and brightness in lockstep. The player's flashlight SHALL scatter toward the camera no more strongly than a room light does (its forward lobe is no stronger than a room light's), and SHALL leave a clear zone of mist near the camera, so its beam reads as a cone in the mist rather than a glowing haze over the view.

#### Scenario: Cyan standby shifts to flickering white
- **WHEN** only the medical bay's cyan under-counter strips are on
- **THEN** the floor mist glows faint TAG cyan along the counters and fades darker toward the glass
- **AND** when the white ceiling overheads flicker on, the mist flickers and shifts to clinical white in sync with those lights

#### Scenario: A swinging light sweeps the mist
- **WHEN** a broken light bar swings above the medical bay floor
- **THEN** its pool of light moves across the mist in step with the swing

#### Scenario: Flashlight cuts through the mist
- **WHEN** the player aims an active flashlight through the glass into a room with volumetric floor mist
- **THEN** the beam visibly brightens the mist along its cone without blinding the player near the camera

#### Scenario: Looking down the beam in thick mist
- **WHEN** the flashlight is on and the player looks along the beam into volumetric mist or smoke: the medical bay mist through the security glass (playtest jump `r07`), or a room the mist fills
- **THEN** the mist in front of the camera does not wash the view out, and the cone is still visible further along the beam

#### Scenario: The flashlight's forward lobe is bounded
- **WHEN** the fog shader's lighting parameters are read
- **THEN** the flashlight's forward-scatter anisotropy and its scatter strength are each no greater than a room light's, and its near-camera clear zone starts at least 0.6 m out

### Requirement: Moving actors and impacts disturb the mist
A volumetric floor-mist volume SHALL react to characters walking or running through it and to heavy impacts landing in it, parting along a character's wake and billowing outward on impact before slowly curling back in.

#### Scenario: Walking and sprinting wake
- **WHEN** Priya runs through `R08` or the creature walks through `R08`
- **THEN** the shin-level mist parts and swirls behind their footsteps and gradually refills behind them

#### Scenario: Heavy impact puff
- **WHEN** the instrument cart is shoved or Priya lands on the floor in `R08`
- **THEN** the mist pushes outward around the impact point before slowly settling back

### Requirement: Scripted density transitions and state restore
A sequence SHALL be able to transition a room's volumetric mist density smoothly over time (for example thinning from full standby density to a translucent lingering floor veil), and checkpoint restores or debug jumps SHALL apply the target density at once without replaying the fade.

#### Scenario: Thinning after the room wakes up
- **WHEN** a sequence fades the medical bay mist from `1.0` to `0.52` over `22 s`
- **THEN** the mist gradually thins to a translucent veil that keeps floor details readable while remaining visibly present

#### Scenario: Checkpoint restore skips the fade
- **WHEN** the player restores a checkpoint or jumps past the lights-on beat
- **THEN** the mist starts immediately at its thinned density

### Requirement: Quality-tier scaling without reload
Volumetric floor mist SHALL run on Medium and High (High with full 3D drifting wisps and wake disturbance; Medium with reduced march steps) and SHALL turn off cleanly on Low, following quality-tier switches during play without reloading the level and keeping High at or above the `render-quality` 30 fps 1% low floor.

#### Scenario: Switching from High to Low in play
- **WHEN** the player switches quality from High to Low in the pause menu
- **THEN** the volumetric floor-mist pass turns off without reloading the level, and dynamic room lighting stays active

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
