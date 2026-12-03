# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Room-adjacency-gated in-world objective markers`
- TO: `### Requirement: In-world objective markers follow the door route`

## MODIFIED Requirements

### Requirement: In-world objective markers follow the door route
A screen-projected in-world objective marker (icon and distance) SHALL be shown for each active objective that resolves to a target and a target room. When Jay is in the objective's room, the marker SHALL point at the objective's target position. When Jay is in any other room, the marker SHALL point at the door that starts the shortest door route to the target room, however many rooms away it is, choosing the nearest door when routes tie. When no route exists, no in-world marker SHALL be shown.

#### Scenario: Objective is two or more rooms away
- **GIVEN** Jay is in R03 and `round_hydro` targets Hydroponics (2+ rooms away)
- **WHEN** the HUD renders
- **THEN** the compass shows the bearing and distance, and the in-world marker sits on `D_R02_R03`, the first door of the route

#### Scenario: Objective is in an adjacent room
- **GIVEN** Jay is in the Commons (R02) and `obj_briefing` targets the Observation Gallery (R03), connected by `D_R02_R03`
- **WHEN** the HUD renders
- **THEN** an in-world marker with distance appears on the connecting door `D_R02_R03`

#### Scenario: Objective is in the player's current room
- **GIVEN** Jay is in Hydroponics (R14) and `round_hydro` targets `anchor:hydro_log`
- **WHEN** the HUD renders
- **THEN** the in-world marker points directly at `anchor:hydro_log` with live distance

### Requirement: An in-world marker disappears with its reason to be shown
An in-world objective marker SHALL be drawn at its point only while it is in the current frame's marker list and its point is in front of the camera and inside the screen. While it is in the list but its point is behind the camera or off the screen edge, it SHALL show as an edge arrow instead. When an objective completes, its marker or edge arrow SHALL disappear in that same frame, and every other marker SHALL stay. A marker or edge arrow SHALL always show its current position and distance, never the last ones it showed.

#### Scenario: Taking the Level 2 card
- **GIVEN** Jay is in the Director's office and an in-world marker reads "2m" for the card objective
- **WHEN** he picks up the card and the objective completes
- **THEN** that marker is gone from the screen at once, no edge arrow takes its place, and it does not come back as Jay walks away

#### Scenario: Another objective stays
- **GIVEN** two objectives each show an in-world marker
- **WHEN** one completes
- **THEN** only its marker disappears and the other keeps updating its distance

#### Scenario: Turning away and back
- **GIVEN** a marker reads "8m" and Jay turns until its target is behind him
- **WHEN** he walks 4 m while looking away and then turns back
- **THEN** while the target was behind him only an edge arrow showed for it, and the marker that returns reads "4m"

## ADDED Requirements

### Requirement: Off-screen markers become edge arrows
While an in-world marker's point is off screen or behind the camera, an arrow SHALL show at the edge of the screen in the marker's colour. It SHALL point the way Jay must turn to bring that point into view and show the live distance. It SHALL stay clear of the compass, the objective list, the ammo panel and subtitles. It SHALL hide wherever in-world markers hide (map open, letterbox bars, the wayfinding spotlight).

#### Scenario: Target to the right
- **WHEN** an objective's target is 90 degrees to Jay's right
- **THEN** an arrow on the right edge of the screen points right and shows the distance

#### Scenario: Target behind
- **WHEN** the target is directly behind Jay
- **THEN** an arrow shows at the bottom edge on the side Jay would turn toward, never pointing into the middle of the screen

#### Scenario: Turning onto it
- **WHEN** Jay turns until the point comes on screen
- **THEN** the arrow is replaced by the marker in the same frame

### Requirement: The marked object glows
When an objective marks an object and Jay is in that object's room, the object SHALL glow with a slow pulse in its marker's colour. The glow SHALL stop in the frame the objective completes or its target moves elsewhere. It SHALL add no real light, SHALL be visible on every quality tier, and SHALL also apply to objects that the level merges into one mesh. Doors and whole rooms SHALL NOT glow.

#### Scenario: Signing the irrigation log
- **GIVEN** `round_hydro` is active
- **WHEN** Jay walks into the Grow Hall
- **THEN** the irrigation log workstation glows and pulses in the required-objective colour, and nothing else in the room does

#### Scenario: Objective completes
- **WHEN** Jay signs the log and `round_hydro` completes
- **THEN** the workstation stops glowing in that frame

#### Scenario: Target changes while carried
- **GIVEN** `round_dive` is active and the sample case glows
- **WHEN** Jay picks up the case
- **THEN** the case stops glowing and the Sample Store locker glows once Jay is in its room

#### Scenario: Low quality
- **WHEN** quality is Low, which has no bloom
- **THEN** the object still shows a visible pulsing glow on its surface

#### Scenario: Light count unchanged
- **WHEN** an object starts or stops glowing
- **THEN** the scene's count of real lights does not change

### Requirement: A tether joins a target marker to its object
While a target marker and the point it marks are both on screen, a thin line in the marker's colour SHALL join the marker glyph to that point, so it is clear which object the marker means. Door markers SHALL NOT have a tether.

#### Scenario: Marker above clutter
- **WHEN** Jay looks at the Pressure Door Hall panel from across the room with clutter between them
- **THEN** a line runs from the marker down to the panel

#### Scenario: Object off screen
- **WHEN** the marker is on screen but the object it marks is below the screen edge
- **THEN** no tether is drawn

### Requirement: The way out of the lab wing leads to Security
From the drop until the Pressure Door Hall fight ends, `obj_survive_lab` ("Get out of Lab B alive") SHALL keep its id and title and SHALL resolve to the Security Office (R07). Its compass pip and in-world marker SHALL lead Jay along the door route from the Observation Gallery through the Lab Junction and the Pressure Door Hall. While `obj_hold_door` is also active, both objectives SHALL show their markers.

#### Scenario: Right after the ambush
- **GIVEN** the drop has ended and Jay has control in the Observation Gallery
- **WHEN** the HUD renders
- **THEN** the compass shows a pip for `obj_survive_lab`, and the in-world marker sits on `D_R03_R05`

#### Scenario: In the Lab Junction
- **WHEN** Jay is in R05 with `obj_survive_lab` active
- **THEN** the marker sits on the door into the Pressure Door Hall

#### Scenario: Covering Giles
- **GIVEN** Jay is in the Pressure Door Hall with `obj_hold_door` and `obj_survive_lab` both active
- **WHEN** the HUD renders
- **THEN** one marker points at the door panel and another at `D_R06_R07`

### Requirement: Reach Security after the Pressure Door Hall fight
When the Pressure Door Hall fight ends, a required objective titled "Reach Security" SHALL become active. It SHALL target the Security Office (R07). It SHALL complete when the Security Office scene starts on Jay entering R07, including when Jay entered R07 before the fight ended. Restarting from the checkpoint taken after the fight SHALL leave it active until he enters.

#### Scenario: After the fight
- **WHEN** the last creature in the Pressure Door Hall dies and `obj_survive_lab` completes
- **THEN** "Reach Security" appears in the objective list and its marker sits on `D_R06_R07`

#### Scenario: Walking in
- **WHEN** Jay walks into the Security Office with "Reach Security" active
- **THEN** it completes as the Security Office scene starts

#### Scenario: Already inside when the fight ends
- **GIVEN** Jay walked into R07 while the fight was still going
- **WHEN** the fight ends and the Security Office scene starts
- **THEN** "Reach Security" completes then and does not stay on the list

#### Scenario: Restart after the fight
- **WHEN** Jay dies after the fight and restarts from its checkpoint before reaching Security
- **THEN** "Reach Security" is active and its marker leads to `D_R06_R07`
