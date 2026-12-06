## MODIFIED Requirements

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
