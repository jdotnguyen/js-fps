# Spec Delta

## ADDED Requirements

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
A `fire` prop SHALL show flames rising, swaying and cooling from yellow to red, with dark smoke rising to the ceiling
and a glow on the floor, animated without per-frame work while its room is not drawn, and MAY play a low-passed fire
roar from where it stands. It SHALL have no collision. A `scorch_mark` prop SHALL mark a floor or wall with soot.

#### Scenario: Fire behind a door's glass
- **WHEN** the player looks at a lobby on fire through a door's window
- **THEN** flames rise and flicker behind the glass, smoke gathers under the ceiling, and the fire is heard, muffled

### Requirement: Bulkhead with a wire-glass window
A bulkhead door SHALL be able to have a wire-glass window in its leaf (`params.window: "wire"`), seen through from both
sides when the door is shut, so the far room is drawn through it; it SHALL block sound like any door.

#### Scenario: A fire door dropped shut
- **WHEN** the research wing's lobby fire door has dropped and sealed
- **THEN** the lobby can be seen through the wired glass of its window
