# render-quality Specification

## Purpose

Defines what the Low, Medium and High quality tiers control and how rendering changes are judged: High is tuned for maximum fidelity on the developer's desktop PC, and the frame-rate floor is the only hard performance gate.

## Requirements

### Requirement: Tiers set the rendering budget
Each quality tier SHALL set these values, and switching tier SHALL apply them without a reload:

| Setting | Low | Medium | High |
|---|---|---|---|
| Fill lights / shadow lights | 12 / 0 | 16 / 2 | 32, or the level's peak if higher / every opted-in visible light (2 native, the rest through the shadow atlas) |
| Shadow map size | 512 | 1024 | 2048 |
| Pixel ratio cap | 1 | 1.25 | none |

The tier's pixel ratio (the display's ratio, limited by the cap) is the most the game renders at. Dynamic resolution
MAY render below it, never above it.

#### Scenario: High on a high-DPI display
- **WHEN** quality is High on a display with a device pixel ratio of 2 and frames meet their target
- **THEN** the game renders at a pixel ratio of 2

#### Scenario: Live switch
- **WHEN** the player changes quality from High to Low during play
- **THEN** pixel ratio, light counts and shadow resolution change to Low's values without reloading the level

### Requirement: Anti-aliasing on Medium and High
Medium and High SHALL smooth geometry edges with an anti-aliasing pass at the end of the post-processing chain. Low SHALL render without it.

#### Scenario: Edges on High
- **WHEN** quality is High and the camera looks at a thin steel rail against a dark wall
- **THEN** the rail's edges are smoothed rather than stair-stepped

### Requirement: Texture filtering and character shadows by tier
High SHALL use the GPU's maximum texture anisotropy and let characters cast shadows up to 40 m from the camera. Low and Medium SHALL keep anisotropy at up to 8 and character shadows at up to 15 m.

#### Scenario: Floor at a grazing angle on High
- **WHEN** quality is High and the player looks along a long textured floor
- **THEN** the floor texture stays sharp into the distance at the GPU's maximum anisotropy

### Requirement: Frame-rate floor gates rendering changes
On the developer's desktop PC at High, the 1% low frame rate SHALL stay at or above 30 fps in the heaviest scene of the slice. Rendering and content changes SHALL be judged against this floor, not fixed draw-call or triangle counts.

#### Scenario: Measuring a lighting change
- **WHEN** a change adds lights or shadow casters to a room
- **THEN** it is measured in the heaviest scene at High on the target PC and is accepted only if the 1% lows stay at or above 30 fps

### Requirement: Draw calls and triangles are reported
The level tests SHALL report draw calls and triangles per room and the heaviest visible view, and SHALL NOT fail because a fixed count is exceeded.

#### Scenario: A dense room
- **WHEN** a room is furnished past 60 draw calls
- **THEN** the level tests pass and log the room's draw-call and triangle counts

### Requirement: Dynamic resolution holds the frame rate
With the Dynamic resolution setting on, the 3D scene SHALL render below the tier's pixel ratio only while frames miss
their target: the frame-rate cap's interval, or 60 fps when there is no cap. It SHALL step back up when frames have met
the target for a while, and SHALL wait longer before trying again each time a step up makes frames miss.

#### Scenario: A heavy room on a laptop
- **WHEN** the player walks into a room where frames take 22 ms against a 16.7 ms target
- **THEN** within about a second the render scale steps down, and keeps stepping down until frames meet the target or the floor is reached

#### Scenario: Headroom returns
- **WHEN** the player leaves that room and frames meet the target for several seconds
- **THEN** the scale steps back up toward the tier's pixel ratio

#### Scenario: Frames held up by the CPU
- **WHEN** the browser reports GPU time, frames miss their target, and the GPU's own frame time is well under the target
- **THEN** the render scale does not change

#### Scenario: A single hitch
- **WHEN** one frame takes 300 ms (a shader compile or a level stream) and the rest meet the target
- **THEN** the render scale does not change

### Requirement: Dynamic resolution keeps a floor
Dynamic resolution SHALL NOT render below 60% of the tier's pixel ratio, nor below a pixel ratio of 1 when the tier's
ratio is above 1. On a display where the tier's ratio is 1 or less it SHALL NOT go below 80% of it. It SHALL change the
scale at most once every half second.

#### Scenario: Floor on a Retina display at High
- **WHEN** quality is High on a display with a device pixel ratio of 2 and frames keep missing their target
- **THEN** the render pixel ratio stops at 1.2

#### Scenario: Floor on a Retina display at Medium
- **WHEN** quality is Medium (tier ratio 1.25) and frames keep missing their target
- **THEN** the render pixel ratio stops at 1

### Requirement: Sharpening while scaled
While the render pixel ratio is below the tier's, the final image SHALL be sharpened, more strongly the further it is
below, without bright or dark halos at edges. At the tier's ratio no sharpening SHALL run.

#### Scenario: Text on a wall sign at 75%
- **WHEN** the scene renders at 75% of the tier's pixel ratio and the player reads a wall sign
- **THEN** the sign's letters are crisp, with no white or black rims around them

### Requirement: The Dynamic resolution setting
The Graphics settings SHALL offer Dynamic resolution, on by default. Turned off, the game SHALL render at the tier's
pixel ratio at once. The HUD, subtitles and menus SHALL stay at the display's own resolution either way.

#### Scenario: Turning it off mid-level
- **WHEN** the scene is rendering at 70% and the player turns Dynamic resolution off in the pause menu
- **THEN** on resume the scene renders at the tier's pixel ratio

### Requirement: The frame-rate cap defaults to 60
A new player SHALL start with the frame-rate cap at 60 fps. No cap and 30 fps SHALL stay selectable. A saved setting
written before this default changed that holds no cap SHALL become 60 once on load; a player who then chooses no cap
SHALL keep it.

#### Scenario: A 120 Hz laptop
- **WHEN** a new player starts the game on a 120 Hz display
- **THEN** the game renders at most 60 frames a second

#### Scenario: Choosing no cap after the move
- **WHEN** a player whose old save held no cap loads the game, then sets the cap to none
- **THEN** the next load keeps no cap
