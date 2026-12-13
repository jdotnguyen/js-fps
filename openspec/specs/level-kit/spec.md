# level-kit Specification

## Purpose

Defines behaviour of the modular level-kit pieces that authored rooms depend on: how wall-mounted props sit against wall structure and how floor pieces can combine surfaces.

## Requirements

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

### Requirement: Carpet floor with a bare metal edge
`floor_carpet` SHALL accept an optional bare edge: a named cell edge and a width. Within that band the floor SHALL show the area palette's floor-trim metal instead of carpet, with the carpet border trim along the seam. Walking on the band SHALL sound like metal.

#### Scenario: Strip along the glass
- **WHEN** a carpet cell sets a 1 m bare edge on the side facing a glass partition
- **THEN** the 1 m nearest the glass is bare metal with a carpet border at the seam, and footsteps change from soft to hard when the player steps onto it

#### Scenario: No bare edge
- **WHEN** a carpet cell sets no bare edge
- **THEN** it looks and sounds exactly as before

### Requirement: Seamless decontamination flooring
A `floor` cell finished in `deconFloor` SHALL have a continuous epoxy surface at deck level and a concrete footstep
surface.

#### Scenario: Crossing a decontamination room
- **WHEN** the player walks across the centre of a cell finished in `deconFloor`
- **THEN** the epoxy covers the cell without plate joints and footsteps sound like concrete

### Requirement: Wall-mounted PA speaker

The level kit SHALL provide a reusable 3D loudspeaker with a shallow metal box, recessed front grille and wall bracket. A placed speaker SHALL expose its grille position as the announcement origin. It SHALL sit high on a wall, face into the occupied space and clear wall structure.

#### Scenario: Look toward the docking announcement

- **WHEN** the player looks toward the Halcyon announcement from the security post
- **THEN** the speaker is identifiable by its box and grille on solid wall beside the dock window

#### Scenario: Move a speaker to another wall

- **WHEN** a level author moves and rotates a speaker to face into a corridor
- **THEN** the sound origin follows the front grille to its new world position using that placement alone

### Requirement: Sunken room floors
A room SHALL be able to set a floor height below its deck level. Its floor, walls and wall finishes SHALL reach down to
that height with no gaps, and doors SHALL stay at deck level. Stairs SHALL be able to join the sunken floor to a landing
at deck level.

#### Scenario: Walls reach the sunken floor
- **WHEN** a room's floor is set 1.2 m below deck level
- **THEN** its walls continue down to the floor without a gap or a visible seam at deck level

#### Scenario: Everything stands on the sunken floor
- **WHEN** a spawn, anchor, pickup or prop is placed on a sunken floor
- **THEN** it stands on that floor, not at deck level

### Requirement: Pressure door with a porthole
The pressure door SHALL be able to have a round glass porthole that can be seen through from both sides, including when
the door is closed and the far side is flooded.

#### Scenario: Looking through a sealed porthole
- **WHEN** the R09–R10 door is sealed with R09 flooded
- **THEN** looking through the porthole from R10 shows murky water pressing against the glass

### Requirement: A sliding door can be forced partly open
A sequence SHALL be able to force a sliding door's leaves to a part-open position over a given time without changing the
door's state, so a sealed door stays sealed while something pries it. The door's next state change SHALL close or open it
from that position.

#### Scenario: Prying a sealed door
- **WHEN** a sequence forces the sealed R09–R10 door 30% open over a second, then seals it
- **THEN** the leaves part from the middle over that second while the door's screen stays red, then slam shut from the part-open position

### Requirement: Props shown by a flag
A room prop MAY name a flag in `shownWhen` (drawn only while the flag is set) and one in `hiddenWhen` (not drawn while
it is set). With `swapUnseen`, a change SHALL wait until the prop is out of the player's view (its room not drawn, or
the prop outside the camera's view). A hidden prop's sounds SHALL be silent and its collision off. Because the flags
are saved, a load SHALL show the props as they were with no scene to restore them.

#### Scenario: Blood on cue
- **WHEN** a scene sets the flag a `blood_decal` names in `shownWhen` while the player looks away from it
- **THEN** the blood is there when he looks back, and still there after a load

#### Scenario: Watched while the flag is set
- **WHEN** the flag of a `swapUnseen` prop is set while the prop is in view
- **THEN** it does not appear until the player has looked away

### Requirement: A fire prop
A `fire` prop SHALL show flames as tongues of fire that rise, lick, sway and break apart, hot white-yellow at their roots
cooling through orange to deep red at their tips, with embers rising from them, dark smoke rising to the ceiling and a
glow on the floor, animated without per-frame work while its room is not drawn, and MAY play a low-passed fire roar from
where it stands. Its flames SHALL look solid from every side and never as round dots. It SHALL have no collision. A
`scorch_mark` prop SHALL mark a floor or wall with soot.

#### Scenario: Fire behind a door's glass
- **WHEN** the player looks at a lobby on fire through a door's window
- **THEN** flames rise and flicker behind the glass, smoke gathers under the ceiling, and the fire is heard, muffled

#### Scenario: Flames seen from any side
- **WHEN** the player walks round a burning `fire` prop, looking at it from the front, the side, or down at it from
  standing height beside it
- **THEN** it shows tongues of flame with ragged, moving edges, and no flat card edge-on and no round sprite shows

#### Scenario: Embers
- **WHEN** a `fire` prop burns with flames
- **THEN** small bright embers rise from it, drift and go out before they reach the ceiling

### Requirement: Bulkhead with a wire-glass window
A bulkhead door SHALL be able to have a wire-glass window in its leaf (`params.window: "wire"`), seen through from both
sides when the door is shut, so the far room is drawn through it; it SHALL block sound like any door.

#### Scenario: A fire door dropped shut
- **WHEN** the research wing's lobby fire door has dropped and sealed
- **THEN** the lobby can be seen through the wired glass of its window

### Requirement: A prop shown by a flag is used only while shown
A prop with `shownWhen` or `hiddenWhen` that the player can use (an `[E]` prompt) SHALL offer its prompt only while it is
drawn.

#### Scenario: A paper that is not there yet
- **WHEN** a `document` prop is `shownWhen` a flag that is not set, and the player aims at where it would lie
- **THEN** no prompt shows, and once the flag is set and the prop drawn the prompt shows

### Requirement: The TAG case prop
A `tag_case` prop SHALL be a small hard case with a TAG plate on its lid, closed or open (`open`), its foam with or
without an object in its cut-out (`empty`), and its tamper seal across the latch intact or cut (`seal`). It SHALL offer
no prompt.

#### Scenario: Open, empty, its seal cut
- **WHEN** a level places `tag_case` with `open`, `empty` and `seal: cut`
- **THEN** its lid stands back, the foam's cut-out is bare, and the seal's two ends hang apart

### Requirement: A smouldering fire
A `fire` prop with `flames: false` SHALL draw no flames, only thin smoke rising from the floor to the ceiling and a dim
ember glow.

#### Scenario: After the fire
- **WHEN** a burnt-out room has smouldering `fire` props
- **THEN** smoke rises from them with no flame showing

### Requirement: A tipped chair
A `chair` with `tipped: true` SHALL lie on its back on the floor, with a low collider.

#### Scenario: A wrecked desk
- **WHEN** a desk's chairs are placed `tipped`
- **THEN** they lie on the floor and the player can step around them

### Requirement: A door painted per side
A door SHALL normally take each side's palette for its wall surround and inset strips, while a palette with its own
metal (the research wing's white) paints the frame trim and the leaves on both faces. A door with `split: true` SHALL
instead paint each face wholly from its own side's palette: the trim, the leaves and their hardware on one face never
show the other room's finish. A porthole leaf keeps one finish.

#### Scenario: The dock decontamination doors
- **WHEN** the player looks at a decontamination door from the dock or the spine, and then from inside the room
- **THEN** outside it reads as the dock's dark steel, and inside as the wing's white

### Requirement: Decontamination spray bars
A `decon_spray_bar` SHALL be a stainless spray manifold hung under the ceiling (`ceiling`, default 4 m), `length` m
long, with a nozzle every 0.45 m and a valve lamp. The `decon:spray` event with its `id` and `state` `on` SHALL open
it: a hard jet from every nozzle down to the floor and a mist that fills the room. `off` SHALL shut it, and the mist
SHALL hang a few seconds before it clears. A level reset SHALL shut it at once. The piece SHALL play no sound itself.

#### Scenario: A decontamination cycle
- **WHEN** a sequence emits `decon:spray` on for a room's bars and off 5 s later
- **THEN** every nozzle jets mist to the floor, the room fogs, and the mist clears a few seconds after the valves shut

### Requirement: One-way glass
A `wall_glass_partition` with `oneWay` SHALL show dark mirrored glass to the room that builds it and plain glass to the
room behind, which builds its own pane on the shared edge without it. Its sound and collision SHALL be the partition's
as before.

#### Scenario: The dock decontamination room's window
- **WHEN** the player stands in the spine and looks at the dock decontamination room's window, then stands inside that
  room and looks back at it
- **THEN** from the spine the room is seen clearly, and from inside the window is a dark mirror

### Requirement: Specimen screens
A `specimen_screen` SHALL be a wall-hung display, `width` m wide (default 1.5) and centred `y` m up (default 1.65),
showing one of the research wing's creatures (`specimen`: `juggernaut` or `stalker`) on one of two pages (`page`). On
`blueprint` a pen SHALL draw the creature side-on and head-on on a grid, traced from its own model, under its scientific
name, then hold the finished plate with its height and width before drawing it again. On `telemetry` its vitals and the
vault's readings SHALL tick over beside a slow heart trace, brain-wave bars and a scrolling log. The outlines come from
`src/data/creatures/<id>/blueprint.json`, written by `scripts/bake-creature-blueprints.ts` from the creature's model.

#### Scenario: Watching a blueprint
- **WHEN** the player watches a blueprint screen
- **THEN** the creature's outline is drawn stroke by stroke, side-on then head-on, and the finished plate shows its
  height and width before the pen starts again

### Requirement: A freight fan outside freight storage
The `freight_fan` SHALL take `speed` (rad/s, default 1.65), `color` and `glow` (its lamp, default #ffc278 at 4.4),
`shaft` (its light shaft's opacity, default 0.06) and `gain` (its loop, default 0.72), so another room can hang a
slower, dimmer or warmer one. With `mains: false` it SHALL keep turning through freight storage's power cuts.

#### Scenario: The Specimen Vault's fan
- **WHEN** freight storage's power goes out while the player watches the Specimen Vault's fan
- **THEN** the vault's fan keeps turning slowly and its lamp stays lit

### Requirement: An NPC the player can talk to
A room's NPC with `talk: { prompt, event }` SHALL carry an [E] prompt round its body that emits `event` each time it
is used, for a sequence to answer. The prompt SHALL follow the body and show only while the NPC is there, alive, standing
still and holding nothing out: never while a scene walks it, and never once it is despawned.

#### Scenario: A guard walked off
- **WHEN** a scene walks a talkable guard away from his post
- **THEN** no prompt shows on him until he stands still again

### Requirement: A bookshelf can lie fallen
A `bookshelf` SHALL take a `fallen` option that lays it on its back across the floor in front of where it would stand,
its open shelves facing up, some books still caught in it and more scattered on the floor around it. A fallen bookshelf
SHALL block movement only with a low collider no higher than its lying depth, and SHALL be built from the same seed as
an upright one, so the same shelf can be placed twice, one standing and one fallen, and swapped by a story flag.

#### Scenario: Upright and fallen
- **WHEN** a room places a standing `bookshelf` hidden by a flag and a `fallen` one shown by it at the same spot
- **THEN** before the flag the shelf stands against the wall, and after it the shelf lies on the floor in front of that
  wall with books spilled round it

#### Scenario: Walking past a fallen shelf
- **WHEN** the player walks into a fallen bookshelf
- **THEN** it stops them as a low obstacle no taller than the lying shelf, and they can walk round it

### Requirement: A glass door can carry blood
A door of kit `glass_slide` SHALL take a `blood` param naming a story flag (with an optional `bloodSeed`). While the
flag is set, both glass leaves SHALL show blood smears and spatter on the glass, built from the same blood art as a
bloodied glass partition, moving with the leaves as the door opens and shuts. The blood SHALL follow the same show and
hide rules as a flag-gated room prop, including only changing while unseen when the room asks for that.

#### Scenario: Flag set
- **WHEN** the door's `blood` flag is set and the player looks at the closed door
- **THEN** both leaves are smeared with blood across their glass

#### Scenario: Door opens
- **WHEN** the bloodied door slides open
- **THEN** the blood slides with each leaf into the wall, and the doorway is clear

#### Scenario: Flag not set
- **WHEN** the flag is not set
- **THEN** the door's glass is clean

### Requirement: Wall terminal switchboard mode
`wall_terminal` SHALL accept an optional `switchboardId` parameter. When `switchboardId` is set, its ready screen SHALL prompt `[E] OVERRIDE` instead of `[E] ROUTE CIRCUIT`, using `[E]` SHALL request opening that switchboard rather than a circuit puzzle, and completing or restoring that switchboard SHALL shift the prop's screen and indicator LED to its online state.

#### Scenario: Using a switchboard wall terminal
- **WHEN** a `wall_terminal` with `switchboardId` is in its ready state and the player presses `E` on it
- **THEN** it shows `[E] OVERRIDE` beforehand, requests opening that switchboard on use, and displays its online screen once completed

### Requirement: Tamper seal strip on a hatch or doorframe
A `tamper_seal` prop SHALL render a small red TAG security tape strip across a door or hatch seam, either unbroken (`seal: "intact"`) or severed with its two ends hanging apart (`seal: "cut"`), with no collision box and no interaction prompt.

#### Scenario: Cut security seal beside a forced hatch
- **WHEN** a room places `tamper_seal` with `seal: "cut"` on a keeper's hatch doorframe
- **THEN** the red TAG strip hangs parted in two pieces without blocking player movement

### Requirement: Track grille across a tunnel mouth
A `track_grille` prop SHALL close a track tunnel mouth with full-height vertical steel bars on a frame, open between the bars so the track beyond stays in view, with one collider over its whole span and no interaction prompt.

#### Scenario: Looking through a track grille
- **WHEN** a room places `track_grille` across a tunnel mouth
- **THEN** the player can see the track and train beyond through the bars but cannot walk through it

### Requirement: A jammed door forced open is walked through
A jammed door whose leaves a script has forced at least half open (`doorPry`) SHALL offer no interaction: it is a way
through, and SHALL NOT answer that it will not budge. Forced less than half open, or shut again by a script, it SHALL
offer its check again.

#### Scenario: The keeper's hatch, forced open
- **WHEN** the player walks up to `D_W5b_keeper`, jammed and forced 0.78 open in Jay's act
- **THEN** no `[E]` prompt shows and he walks through into the vault

### Requirement: A pickup shown by a story flag
A level pickup MAY name a `shownWhen` story flag. While that flag is unset the pickup SHALL be neither drawn nor
takeable; once it is set, the pickup SHALL appear and can be taken as any other.

#### Scenario: The track pass in Josh's act
- **WHEN** Josh walks past the dock crew station before `act_jay` is set
- **THEN** no track maintenance pass lies there and nothing can be taken

### Requirement: A charred prop
Any prop placed with `charred: true` SHALL be drawn burnt: its surfaces charred near-black and dull (a charcoal sheen at most), with no gloss,
no lit screen, lamp or glowing sign, and no animated display, while keeping its shape and collision. A prop without the
flag SHALL be unchanged.

#### Scenario: A burnt sofa
- **WHEN** a level places a `sofa` with `charred: true`
- **THEN** it has the sofa's shape and collider, and its fabric, frame and cushions are all charred black and dull

#### Scenario: A burnt console
- **WHEN** a level places a `console_bank` with `charred: true`
- **THEN** its screens are dead black glass, its lamps are dark, and it shows no text

#### Scenario: The same prop unburnt
- **WHEN** a level places a `sofa` without `charred`
- **THEN** it is drawn exactly as before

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
A `glass_cracks` overlay SHALL render pane-wide procedural laminated safety-glass fractures (impact hubs with jagged stress fractures, connecting craze webs, multi-layer depth parallax, and Fresnel internal-reflection edges). Every fracture SHALL lie strictly inside the pane rectangle without reaching the frame, sill, header, or wall. It SHALL stay hidden while `intact`, support progressive `glass:set` states (`intact`, `hairline`, `cracked`, `critical`, `shattered`, `breached`), and reset to `intact` on `level:reset`.

#### Scenario: The cracked observation glass
- **WHEN** the player looks at a cracked glass partition from either side
- **THEN** the cracks are on the glass and inside its frame, and the wall above and below the window is clean

#### Scenario: Close up
- **WHEN** the player walks up to the cracked pane
- **THEN** the cracks show depth and catch the light like the cracks on the medbay glass where Priya died

#### Scenario: Every fracture stays strictly inside the pane rectangle
- **WHEN** `glass_cracks` builds overlays across pane sizes and seeds for every non-intact state (`hairline`, `cracked`, `critical`, `shattered`)
- **THEN** every generated fracture mesh and mark corner lies wholly within the pane rectangle with zero overhang onto the surrounding frame, sill, header, or wall

#### Scenario: Progressive states and reset
- **WHEN** `glass:set` transitions a `glass_cracks` overlay through `hairline` -> `cracked` -> `critical` -> `shattered` -> `breached` and then `level:reset` fires
- **THEN** each state displays only its stage's geometry (with `breached` hiding the intact pane overlay cleanly) and `level:reset` restores the overlay to hidden `intact`

#### Scenario: Large ocean and vault panes look fractured up close
- **WHEN** the player inspects `H02_hale_booth`'s ocean window during `?jump=relay_climax` or `W5b`'s Juggernaut vault glass in the browser
- **THEN** connected stress fractures span the glass with Fresnel specular ridges and laminated depth, catching room and ocean lighting without repeating isolated circular stamps

### Requirement: An invisible wall can stop only the player
An `invisible_wall` SHALL be able to block the player only, letting NPCs and creatures pass through it. It SHALL have no
mesh in either mode, and a wall that is not player-only SHALL block everything as before.

#### Scenario: A guard and the player at a player-only wall
- **WHEN** an NPC walks through a player-only invisible wall and the player follows
- **THEN** the NPC passes and the player is stopped

#### Scenario: An ordinary invisible wall
- **WHEN** a wall without the player-only setting stands in a doorway
- **THEN** it stops the player and NPCs alike

### Requirement: A door a scene locks declares who may unlock it
Every door that any sequence sets to `locked` SHALL declare who may unlock it. A door the player is meant to unlock
SHALL say so explicitly; any other door SHALL be unlockable only by a scene and SHALL offer the player no unlock prompt.
The content tests SHALL fail on a door a sequence locks that declares neither, naming the door and the sequence.

#### Scenario: A hiding scene's door
- **WHEN** a scene locks a glass door behind the player and the player presses the interact key at it
- **THEN** the door offers no unlock and stays locked until the scene changes it

#### Scenario: An undeclared door
- **WHEN** a sequence locks a door whose data does not say who may unlock it
- **THEN** the content tests fail and name the door and the sequence

### Requirement: Room authors can compose corridor finishes independently

The level kit SHALL let a room author place steel ribs with angled shoulders, enamel trim, window surrounds with ventilation grilles, suspended department signs and painted lane markings independently. Each placement SHALL follow its own position, rotation and applicable dimensions in metres. The author SHALL be able to change the department label and accent finish without editing another room or relying on a particular episode, room ID or story flag.

#### Scenario: Reuse in a different bay
- **WHEN** an author places a rib and a shorter trim run in a rotated bay with a different ceiling height and omits the sign
- **THEN** the rib fits the authored span and height, the trim follows its local axis for the requested length, and no sign or other dressing appears automatically

#### Scenario: Independent signs
- **WHEN** two rooms use the same overhead sign with different department labels and finishes
- **THEN** each sign retains its own lettering and finish regardless of which room loads first

#### Scenario: Existing room without the additions
- **WHEN** a room uses the existing wall, floor, ceiling and lighting kit without opting into the new fittings
- **THEN** its original materials, geometry, light slots and collision remain unchanged

### Requirement: Corridor finishes preserve the function of their supporting surfaces

Decorative corridor finishes SHALL preserve the underlying walking surface, window visibility and acoustic treatment. Paint and applied trim SHALL add no walkable step, interaction target or additional glass pane. Projecting supports SHALL respect the room’s clear route and door openings.

#### Scenario: Line across a floor joint
- **WHEN** a player crosses a painted lane line at a join between two concrete floor cells
- **THEN** the player stays at deck height with concrete footsteps and no obstruction or prompt

#### Scenario: Sealed window with a surround
- **WHEN** a player looks and listens through the dressed office partition from `josh_spine`
- **THEN** the frame and lower grille leave the view into the office clear and the existing sealed pane still blocks passage and muffles sound
