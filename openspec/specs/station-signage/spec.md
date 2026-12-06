# station-signage Specification

## Purpose
Defines the station's in-world door signs and slate signs, their lettering, and the one set of place names that signs, the map and objective titles share, so the player can tell from a hub which door leads where and match it to the map and the objective list.

## Requirements

### Requirement: Every door out of the Commons is signed
Each door that leads out of R02 Commons SHALL have a sign on the Commons side. The sign SHALL sit centred above the door frame where the wall leaves room for it, and otherwise beside the door at eye height on the side away from the door's slide. It SHALL face into the Commons. It SHALL be readable from anywhere in the Commons that has a clear view of that door.

#### Scenario: Standing in the middle of the Commons
- **WHEN** Jay stands in the middle of the Commons and turns toward each door in turn
- **THEN** every door shows a sign naming where it leads, and no two doors show the same sign

#### Scenario: Above the frame
- **WHEN** a Commons door has at least 0.5 m of wall between the top of its frame and the ceiling
- **THEN** its sign is centred above the frame and does not overlap the frame, trim or wall structure

### Requirement: Signs are clean and legible
A door sign SHALL be a flat, grime-free panel with crisp text. It SHALL be either a dark panel with text in Thalassa cyan, or a white panel with black text. The main text SHALL be at least 0.2 m tall and the panel SHALL glow faintly so it stays readable in low light. A sign SHALL NOT be worn, stencilled or partly hidden.

#### Scenario: Reading a sign under backup power
- **WHEN** the station is on backup lights and Jay looks at a Commons door sign from 8 m away
- **THEN** its text is still legible

#### Scenario: Close up
- **WHEN** Jay stands 1 m from a sign
- **THEN** the text edges are sharp, with no blur, smearing or grime

### Requirement: Signs use the logo's lettering
Every door sign and slate sign SHALL be lettered in the heavy chamfered capitals of the Thalassa logo, with no flicker, wobble or other fault effect. This covers dark, white and every accent colour alike. Letters SHALL keep their proportions at every size: a panel too narrow for its text SHALL be built wider, never the text squeezed or stretched. A door title with no second line that overruns the usual panel width SHALL break onto two lines. The tests SHALL fail on a sign with a character the lettering cannot draw.

#### Scenario: A long name
- **WHEN** Josh looks at a door sign into the Research Wing
- **THEN** it reads "RESEARCH WING" in the logo's capitals on a wider panel, its letters the same shape as on a short sign

#### Scenario: A long name with no second line
- **WHEN** Jay looks at the Commons door into the Observation Gallery
- **THEN** the sign reads "OBSERVATION" above "GALLERY"

### Requirement: No sign is hidden
A door sign or slate sign SHALL stand in front of any door panel, housing, ledge or fitting behind it, so its whole face is in view from its approach. A widened sign SHALL clear the wall structure and fittings beside it.

#### Scenario: Above a deep door frame
- **WHEN** the player looks at a sign over a door whose header stands out from the wall, at the research offices, the synthesis lab or Freight Storage's exit grille
- **THEN** the whole sign is in front of the header and readable

### Requirement: One official Thalassa cyan
The game SHALL define Thalassa cyan once, as `#2fd3ff`. Door signs that use cyan SHALL use that value. The station's cyan glow material SHALL use that value.

#### Scenario: Cyan sign text
- **WHEN** a dark door sign is built
- **THEN** its text colour is `#2fd3ff`

### Requirement: Signs name the wing and the room
A door sign SHALL show, as its main text, the display name of the wing the door leads into. When the room just beyond the door has a different name, the sign SHALL show that room's name beneath in smaller text. Both names SHALL come from the level's data, not be typed onto the sign.

#### Scenario: Door to the hydroponics wing
- **WHEN** Jay looks at the Commons door into the Hydroponics Vestibule
- **THEN** the sign reads the hydroponics wing's display name large, with "Hydroponics Vestibule" beneath

#### Scenario: Wing and room share a name
- **WHEN** Jay looks at the Commons door into the Observation Gallery, whose wing has the same display name
- **THEN** the sign shows "Observation Gallery" once, with no second line

#### Scenario: A room is renamed
- **WHEN** a level author changes a room's name in its room file
- **THEN** the sign on the door into it shows the new name with no other edit

### Requirement: The map shows the names the signs show
The map SHALL label each wing the player knows with that wing's display name. It SHALL keep labelling known rooms with their room names. A wing or room name on a sign SHALL be spelled exactly as the map spells it, ignoring capitals.

#### Scenario: From a sign to the map
- **WHEN** Jay reads the Dive Bay sign in the Commons and opens the map after visiting the dive bay
- **THEN** the map labels that wing with the same name, and the room behind the door with the room name on the sign

### Requirement: Objective titles spell places as the map does
An objective title that names a room or wing of its level SHALL spell it exactly as the map does, capitals included. A title that begins with a place followed by a colon SHALL begin with a room or wing display name of the level. The tests SHALL fail on any objective title, sign or wing label that breaks these rules, naming the objective or sign and the expected spelling.

#### Scenario: Wrong capitals in an objective
- **WHEN** an objective title reads "Return to the observation gallery" and the room is named "Observation Gallery"
- **THEN** the tests fail, naming the objective and "Observation Gallery"

#### Scenario: Place prefix that is not on the map
- **WHEN** an objective title begins "Departure Bay:" and no room or wing of the level is named "Departure Bay"
- **THEN** the tests fail, naming the objective

#### Scenario: All agree
- **WHEN** every sign, wing label and objective title uses the level's names
- **THEN** the place-name check passes
