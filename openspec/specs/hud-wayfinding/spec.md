# hud-wayfinding Specification

## Purpose

Defines the always-available player wayfinding HUD and its post-intro onboarding: a persistent right-side objective list, an uncluttered cardinal compass with objective markers and distance, room-adjacency-gated in-world markers, and a non-fullscreen spotlight callout after the intro.

## Requirements

### Requirement: Persistent right-side objective list
Active objectives SHALL be listed persistently on the right side of the HUD while playing, tucked cleanly clear of top-right toasts, bottom-right ammo, and subtitles. The list SHALL hide on the title screen, when the map overlay is open, and while cutscene letterbox bars are active. Newly added objectives SHALL visually highlight briefly, completed objectives SHALL show a brief checkmark state before clearing, and pressing the objective key (`Tab`) SHALL pulse or emphasize the list.

#### Scenario: Post-intro objective appears immediately
- **WHEN** `intro_shift_change` ends and control returns in the Commons
- **THEN** the right-side objective list displays `obj_briefing` continuously without vanishing after 5 seconds

#### Scenario: Objective completes
- **WHEN** an active objective finishes
- **THEN** it shows a completed checkmark briefly on the right-side list and then clears while remaining active objectives stay visible

#### Scenario: Cutscene bars or map open
- **WHEN** letterbox bars are active or the map screen is open
- **THEN** the right-side objective list is hidden and returns when gameplay resumes

### Requirement: Minimal cardinal compass with objective markers and distance
The HUD SHALL display a top-center compass strip while playing (hidden on title, map, and cutscene bars). The compass SHALL show only the four cardinal directions (`N`, `E`, `S`, `W`) to stay uncluttered, plus a marker with distance in metres for each active objective bearing, clamped to the strip edges when behind the player.

#### Scenario: Cardinal labels stay uncluttered
- **WHEN** the player turns 360 degrees during gameplay
- **THEN** the compass scrolls smoothly with only `N`, `E`, `S`, and `W` cardinal labels and no intercardinal (`NE`/`NW`/`SE`/`SW`) labels

#### Scenario: Objective bearing and distance
- **WHEN** one or more objectives are active
- **THEN** the compass shows each active objective's directional pip and live distance in metres, clamping to the left or right edge when the target is behind Jay

### Requirement: In-world objective markers follow the door route
A screen-projected in-world objective marker (icon and distance) SHALL be shown for each active objective that resolves to a target and a target room. When Jay is in the objective's room, the marker SHALL point at the objective's target position. When Jay is in any other room, the marker SHALL point at the door or open passage that starts the shortest route to the target room, however many rooms away it is, choosing the nearest when routes tie. An open passage is a gap between two rooms with no door, such as an open layout edge or a gate opening; it counts as a link in the route like a door. When no route exists, no in-world marker SHALL be shown.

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

#### Scenario: The way on is an open passage
- **GIVEN** Josh is in Freight Storage and the escape objective targets the Port Transfer Vestibule, joined to the hall by the gate's opening with no door
- **WHEN** the HUD renders
- **THEN** the in-world marker sits on the gate opening, not on the door he entered the hall by

### Requirement: Quiet-half objectives resolve to concrete targets
`obj_briefing`, the three morning round objectives (`round_hydro`, `round_dive`, `round_admin`) and the return to the gallery (`round_return`) SHALL resolve to concrete target positions so compass distances and adjacent-room markers stay accurate throughout the quiet half. For `round_dive`, the target SHALL reflect the current sub-step (the sample case pickup before it is held, then the airlock locker once held). `round_return` SHALL point into the middle of the Observation Gallery, which Jay walks into to start the drop (see `gallery-drop`).

#### Scenario: Dive bay objective target updates after taking the case
- **GIVEN** `round_dive` is active
- **WHEN** Jay has not yet picked up `sample_case`
- **THEN** the target resolves to the sample case pickup in the dive bay; once Jay takes `sample_case`, the target updates to `anchor:dive_case_locker`

#### Scenario: The return marker leads to the drop
- **GIVEN** the rounds are done and `round_return` is active
- **WHEN** Jay walks through the Commons toward the Observation Gallery
- **THEN** the in-world marker shows in the middle of the gallery, and it disappears as he walks in and the drop begins

### Requirement: Post-intro wayfinding spotlight callout
When the intro finishes (played or skipped) and tutorials are enabled for a player who has not seen it, a non-fullscreen spotlight callout SHALL pause the simulation, dim the world behind the live top compass and right-side objective list so both HUD elements remain visibly highlighted, and display a brief callout explaining the compass, objective list, and nearby room markers. Pressing the dismiss input SHALL resume play and mark the callout as seen in the player profile.

#### Scenario: First playthrough after the intro
- **WHEN** `intro_shift_change` ends on a fresh profile with tutorials enabled
- **THEN** the spotlight callout dims the background behind the highlighted compass and right-side objective list while paused, explains how they work, and resumes gameplay cleanly on dismissal

#### Scenario: Subsequent run or tutorials off
- **WHEN** the player has already seen the wayfinding spotlight or has tutorial prompts turned off
- **THEN** the spotlight callout does not appear

### Requirement: An in-world marker disappears with its reason to be shown
An in-world objective marker SHALL be drawn at its point only while it is in the current frame's marker list and its point is in front of the camera and on screen; while listed but behind the camera or off screen, it SHALL show as an edge arrow. When an objective completes, its marker or arrow SHALL disappear that frame, and every other marker SHALL stay. A marker or arrow SHALL always show its current position and distance, never stale ones.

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

### Requirement: Several objects can glow for one objective
An objective MAY name several objects to glow together (`highlights`), alongside or instead of its single `highlight`. Each SHALL glow in the objective's marker colour while Jay is in that object's room, so an optional search glows orange. A readable document among them SHALL stop glowing once it has been read, while the others keep glowing. An object shown by a flag SHALL glow only while it is drawn. The marker's tether SHALL end on the first object that still glows.

#### Scenario: The research offices' archive files glow until each is read
- **GIVEN** Jay's act, `opt_wing_archives` is active, and Jay is in the research offices
- **WHEN** he looks over the spilled archive
- **THEN** the three TAG files glow in the optional-objective colour
- **AND WHEN** he reads one of them
- **THEN** that file stops glowing and the other two keep glowing, until the objective completes with the third

#### Scenario: A hidden object never glows
- **GIVEN** an object named by an active objective that is shown only by a flag
- **WHEN** the flag is unset
- **THEN** the object and its glow are both hidden

### Requirement: Wall map stations glow for their optional objectives
An objective MAY name a wall map station as its target and as its glowing object (`map:<stationId>`). The station SHALL glow in the objective's marker colour while Jay is in its room, and the objective's marker SHALL point at the station. Each Episode 1 wall-map optional objective (hydroponics, dive bay, TAG Admin) SHALL name its own area's station.

#### Scenario: Finding the Hydroponics map
- **GIVEN** `opt_map_hydro` is active
- **WHEN** Jay walks into the room that holds the Hydroponics wall map
- **THEN** the map panel glows in the optional-objective colour and the marker's tether ends on it

#### Scenario: Downloaded
- **WHEN** Jay downloads the map and the objective completes
- **THEN** the panel stops glowing in that frame

#### Scenario: Every map reference resolves
- **WHEN** the Episode 1 objectives load
- **THEN** every `map:` highlight and target names exactly one map station in the level, and the highlight's station is in the target's room

### Requirement: The spare power cell glows until it is carried
While the Power Bay's phase-two objective is active, the spare power cell on the trolley SHALL glow and the marker SHALL point at it until Jay picks it up. From then until the cell is in the dock, the battery dock SHALL glow and the marker SHALL point at the dock instead. If Jay drops back to a checkpoint or the level resets, nothing counts as carried.

#### Scenario: Before the pickup
- **GIVEN** `obj_r11_phase2` is active and Jay is in the Power Bay without the cell
- **WHEN** the HUD renders
- **THEN** the spare cell glows and the dock does not

#### Scenario: Carrying the cell
- **WHEN** Jay picks up the spare cell
- **THEN** the cell's glow ends and the battery dock glows, and the marker moves to the dock

#### Scenario: Restart while carrying
- **WHEN** Jay dies carrying the cell and restarts from a checkpoint
- **THEN** he is not treated as carrying it, and the objective again points at the spare cell once it is active

### Requirement: Objective markers can be switched off
The settings SHALL offer an objective markers option, on by default, that applies in every episode, takes effect at once
and persists with the other settings. When it is off, no in-world objective marker and no edge arrow SHALL show. The
objective list, the compass and the glow on the marked object SHALL stay.

#### Scenario: Turning markers off during play
- **GIVEN** an objective shows an in-world marker
- **WHEN** the player turns objective markers off in the settings and returns to the game
- **THEN** the marker and any edge arrow are gone, and the objective list, the compass marker and the object's glow remain

#### Scenario: Existing players
- **WHEN** a player with saved settings from before this option starts the game
- **THEN** objective markers are on
