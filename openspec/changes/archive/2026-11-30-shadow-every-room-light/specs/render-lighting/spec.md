# Spec Delta

## ADDED Requirements

### Requirement: Every episode room light casts shadows
In every episode's room data, each claimed light that takes a real light SHALL opt in to shadows. A glow-only light casts no light and so casts no shadow. The quality tier's shadow-light limits still decide which opted-in lights cast shadows at any moment.

#### Scenario: A furnished room on High
- **WHEN** quality is High and the camera looks into a room whose lights cast real light
- **THEN** every one of those lights casts shadows from the characters and furniture under it

#### Scenario: The same room on Medium and Low
- **WHEN** quality is Medium or Low in a room with more real lights than the tier's shadow limit
- **THEN** Medium shadows no more than 2 of them, Low shadows none, and the room is still lit

#### Scenario: Glow-only fixture
- **WHEN** a room claims a light with `pool: false`
- **THEN** its fixture glows and it casts neither light nor shadow

## MODIFIED Requirements

### Requirement: Shadow lights on High are not capped
On High, every opted-in light in the visible rooms SHALL cast shadows, whatever their number. Lights beyond the native spots SHALL draw their shadows into tiles of one shared shadow atlas and SHALL be shaded from one shared light-data texture, so their number costs no texture units and changing it recompiles no material. An atlas light SHALL light, fall off, follow its patterns and tints, fade its shadow in and out, and redraw its shadow exactly as a native shadow light does. The atlas SHALL start sized to the most opted-in lights any one room and its neighbours can show at once, and SHALL grow in play when more come into view. A side view (a camera feed, a room capture) SHALL be lit by no atlas light.

#### Scenario: Lab B through the gallery glass on High
- **WHEN** quality is High and the camera is in R03 looking into Lab B
- **THEN** R03's 9 opted-in lights and all 6 of Lab B's cast shadows, and Voss and the creature throw shadows from every Lab B fixture

#### Scenario: More lights come into view than the atlas holds
- **WHEN** quality is High and the camera turns to see more opted-in lights than the atlas has tiles
- **THEN** the atlas grows and every one of them casts shadows, with no material recompiled

#### Scenario: Camera feed on High
- **WHEN** a security camera feed renders a room with atlas lights
- **THEN** the feed is lit unshadowed by the fill pool, and the player's view shadows the same lights again on the next frame
