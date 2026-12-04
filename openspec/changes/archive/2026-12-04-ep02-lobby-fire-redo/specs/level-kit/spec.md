# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
