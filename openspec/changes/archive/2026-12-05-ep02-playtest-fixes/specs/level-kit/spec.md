# Spec Delta

## MODIFIED Requirements

### Requirement: Wall-mounted props stay clear of wall structure
A wall-mounted prop (screens, posters, notice boards, clocks, monitors, transit signs) SHALL NOT overlap protruding wall structure such as pilasters, ribs or trim rails. The level tests SHALL check every wall-mounted prop in every level and fail on an overlap, naming the room, prop and wall piece.

#### Scenario: Screen on a panelled wall
- **WHEN** a briefing screen is centred on a panelled wall tile whose mid-bay rib crosses the screen
- **THEN** the level tests fail and name the room, the screen's id and the wall tile

#### Scenario: Screen on a plain wall
- **WHEN** the same screen is centred on a plain wall tile, clear of the tile-end pilasters
- **THEN** the clearance check passes

#### Scenario: A transit sign across the trim rail
- **WHEN** a `transit_sign` hangs on a wall so that the wall's trim rail crosses its face
- **THEN** the level tests fail and name the room, the sign and the wall tile

## ADDED Requirements

### Requirement: Wall decals sit in front of the wall's relief
A decal stamped on a wall (blood, grime, stencils) SHALL stand in front of the frontmost relief of the wall finish at that point (panels, plates, trim, skirting), so that it stays visible from any distance and never sinks behind a panel as the player walks up to it.

#### Scenario: Blood on a panelled wall, seen up close
- **WHEN** blood is sprayed on a `wall_panel` wall and the player walks up until the blood fills the view
- **THEN** every stamp of it stays visible in front of the panels at every distance on the way

#### Scenario: Blood on a plain wall
- **WHEN** the same blood is placed on a `wall_plain` wall
- **THEN** it sits in front of that wall's plates and is visible up close

### Requirement: Monitors tilt back
A desk console's monitor and a power terminal's screen SHALL tilt with the top of the screen away from the user standing at its keyboard or controls, never toward them.

#### Scenario: Standing at a console
- **WHEN** the player stands at a `console`'s keyboard and looks at its monitor
- **THEN** the top of the monitor leans away from them, and the screen faces slightly upward toward their eyes

#### Scenario: A power terminal
- **WHEN** the player faces a `power_terminal`
- **THEN** its screen tilts back the same way

### Requirement: Office chair backs recline
A `chair`'s backrest SHALL lean back, away from the seat, whether the chair is a static prop, one that can be pushed, or one placed `tipped`.

#### Scenario: Chairs at a desk
- **WHEN** the player looks at a chair standing at a desk from the side
- **THEN** its back leans away from the seat, not over it

### Requirement: Cracked glass stays on its pane
A `glass_cracks` overlay SHALL look like the impact cracks left on glass by a kill (radiating fractures with depth and a glassy sheen). It SHALL lie on the pane it covers, and none of it SHALL extend past the pane onto the frame, sill, header or wall. It SHALL stay hidden until it is cracked by a sequence.

#### Scenario: The cracked observation glass
- **WHEN** the player looks at a cracked glass partition from either side
- **THEN** the cracks are on the glass and inside its frame, and the wall above and below the window is clean

#### Scenario: Close up
- **WHEN** the player walks up to the cracked pane
- **THEN** the cracks show depth and catch the light like the cracks on the medbay glass where Priya died
