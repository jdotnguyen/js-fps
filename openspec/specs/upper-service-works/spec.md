# upper-service-works Specification

## Purpose

Give Jay readable routes through the Upper Deck service works while preserving Priya’s approaches, retreat paths and the quiet transition into Station Operations.

## Requirements

### Requirement: A visible choice of service lanes
The glazed service lanes SHALL remain walkable. Jay’s card SHALL allow Operations access, restricted supplies and a return via the Washroom from service.

#### Scenario: The shortcut opens
- **WHEN** Jay explores from ud_plant in the browser
- **THEN** he can navigate the machinery, avoid a visible industrial hazard, return through the Washroom and continue without a pursuit by Priya

#### Scenario: Cross the live floor
- **WHEN** Jay takes the direct route at the fork
- **THEN** he can see and fight ordinary infected or run past them to Operations without a forced kill count

#### Scenario: Isolate the steam
- **WHEN** Jay uses the full-access card at the north reader
- **THEN** the visible jet, hiss and damage stop together and he can bypass the crossing via the perimeter
- **AND** restoring this progress keeps the isolation and permits Mina’s call and the reunion

#### Scenario: A possible flank
- **WHEN** Jay checks the split at ud_ring in the browser
- **THEN** both lanes rejoin beyond the glazed divider

### Requirement: Machinery breaks up sightlines without trapping the player

U14 SHALL provide cover and more than one route around the separator drums. Jay SHALL be able to cross the machinery floor and regain sight of a door after moving past cover.

#### Scenario: Crossing the hall

- **WHEN** Jay enters from the west in the `ud_plant` browser playtest and moves across the grating
- **THEN** tall separators under an overhead hoist mask and reveal an exit as he moves, with distinct warm pools of light below the cooler upper machinery

### Requirement: The pursuit retains its working approaches

The west, north and east Plant Room doorways SHALL retain their encounter positions and usable approaches on both sides. The service routes SHALL connect their outside marks to the Washroom approach without requiring a path through the Plant Room. Campaign checkpoints and pickups SHALL remain accessible in the corresponding open-door states.

#### Scenario: Returning by a different door

- **WHEN** the three Plant Room doors are shut
- **THEN** Priya can reach every other exterior approach from each exterior mark without crossing the closed doors

#### Scenario: Crossing a single open door

- **WHEN** any one Plant Room door opens with the other two shut
- **THEN** the route through that doorway connects its exterior and interior marks to the machinery floor with clearance for the encounter

#### Scenario: Continuing from checkpoints

- **WHEN** the route ahead from each service checkpoint is open
- **THEN** Jay has a clear starting position, can reach the supplies along that route and can continue to the next room

#### Scenario: Standalone prototype

- **WHEN** the `ud_armfight` browser playtest runs through the final retreat
- **THEN** Priya can complete her circuit and leave through the Washroom while the lock remains outside the prototype route

### Requirement: The lock frames Station Operations

U15 SHALL give Jay a confined, quiet transfer space with a clear path between both pressure doors and a view into the actual dispatch room when its door opens.

#### Scenario: A pause before dispatch

- **WHEN** Jay faces east from the `ud_lock` browser playtest start
- **THEN** a cream pressure frame, intercom, gauges and warm lamp surround a clear opening onto the blue and walnut interior, and Jay can walk through without catching on the fittings

### Requirement: The machinery explains the crossing

Jay SHALL be able to distinguish the always-available high crossing from the optional drained route, hear the machinery before use and perceive the water, access and one-unit power cost changing together. The motor SHALL remain reachable when the lower route floods again.

#### Scenario: Drain and reflood
- **WHEN** playing the `ud_annex` browser check with the pump off, starting it, crossing below and later shedding its load from `ud_lock`
- **THEN** the pump starts with a physical switch, vibration, rushing water and drain sounds, the water drops, the gates release and the sustained pump is audible
- **AND** shutting it down reverses the water and passage state, stops the running sound and leaves a safe alternative

### Requirement: Motor alignment has physical feedback

Jay SHALL perceive each jog, failed start, alignment and successful start at the machine. The local indicator and shaft SHALL agree throughout. Restore SHALL resume the actual sustained sound without repeating one-time effects.

#### Scenario: Listen at the wheel
- **WHEN** trying Start early, turning left three marks and right two marks, then aligning and starting the motor during `ud_annex` in the browser
- **THEN** a refusal differs from counted mechanical detents, a positive clunk and indicator confirm alignment, and the motor rises into a steady running hum as the return releases
- **AND** the existing guide remains usable after mistakes or with the workshop link

#### Scenario: Reload a running system
- **WHEN** loading a saved running motor and pump or restoring an incomplete alignment
- **THEN** the saved index, running state, active loops and traversable routes agree, with no duplicate startup events

### Requirement: Cable Return is visually open

The unlocked route from Cable Return through the Operations Lock SHALL be free of decorative bars or apparent barriers across its walkable opening.

#### Scenario: Follow the cables
- **WHEN** entering and leaving the lock from Cable Return in the `ud_annex` browser check
- **THEN** the white vertical trim stays out of the doorway in both directions and the physical pressure door still communicates its locked or open state
