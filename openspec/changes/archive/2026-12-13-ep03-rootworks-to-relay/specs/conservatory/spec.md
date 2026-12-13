# conservatory

## ADDED Requirements

### Requirement: Okafor switches off his radio

After Giles signals silence, Okafor SHALL raise the existing station radio into view, let its green volume bars fall to one and then zero, switch off the display and lower it. No hand manipulation, spoken explanation, input prompt or separate screen overlay SHALL be required. His handheld SHALL stay silent through the solo route.

#### Scenario: The final click
- **WHEN** the player watches the shutter scene from `conservatory_lift`
- **THEN** the display reads at a steady height, the level drops, the last click leaves a blank screen before the radio lowers and the garden stays in view (browser check against plate 02)

#### Scenario: Interrupted prop shot
- **WHEN** the scene is skipped or interrupted by reset, death or load
- **THEN** the prop and camera hold clear, no delayed click or input lock survives, and only a completed or skipped separation starts the silent hunt

### Requirement: Giles stays beyond the shutter

From separation until the escape airlock Giles SHALL take the service gallery, remain unavailable as a follower or target, and make progress independently. Neither character SHALL speak during the solo hunt. It SHALL have no companion cues, radio chatter, directional threat indicator or continuous hunt score. Environmental sound and legible physical reactions SHALL convey danger.

#### Scenario: Alone after a warning
- **WHEN** the player triggers a warning, freezes, waits beyond the hint delay and changes objectives in `conservatory_stealth` or `rootworks`
- **THEN** no companion or hint appears or speaks, and footsteps, turns, breathing and nearby equipment remain distinguishable (browser check)

#### Scenario: Help from elsewhere
- **WHEN** Okafor reaches the lower service gate from `rootworks`
- **THEN** a dead panel comes alive and a latch releases without a call or a wait for Giles to navigate (browser check)

### Requirement: Short local routes keep crossings contested

A single hunter SHALL patrol short connected routes intersecting the ways forward in the nursery and below. It SHALL investigate actual disturbances, retain the existing warning and sound memory rules, and leave each necessary interaction accessible after passing. It SHALL NOT acquire a silent player, warp between zones or require a mistake to make progress.

#### Scenario: Waiting out the first pass
- **WHEN** the player waits at the bench for the first crossing to clear and crouches onward from `conservatory_stealth`
- **THEN** the route offers another observable close pass or listening decision before the tank and a careful player can proceed unheard (browser check)

#### Scenario: Losing the player
- **WHEN** a diversion ends away from the next crossing
- **THEN** the creature rejoins by a walkable route without preserving a target on the silent player

## MODIFIED Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
At Deck 9 (y = 32 m), `C01_conservatory` SHALL form a 60 m circular dome north of `S02_vestibule`. A raised,
railed perimeter walk SHALL frame a bench clearing and dense nursery. Planting bays and partitions SHALL break the perimeter into sections so it cannot bypass the nursery. The walls SHALL be glass between solid waist panels and the cap band. An off-centre grow light and three
caged lamps above the approach SHALL light the garden until the player cuts power.

#### Scenario: Stepping from the stairwell vestibule into the bright forest dome
- **WHEN** the lock opens `D_S02_C01` and the player walks from `S02_vestibule` into `C01_conservatory`
- **THEN** the player enters a brightly lit circular dome 60 m across with a perimeter walkway around a dense central forest, and the playable paths clear the canopy without snagging (browser check: `?jump=conservatory`)

#### Scenario: Looking into the garden from the lock
- **WHEN** the inner door opens onto the widened southern terrace in the `stairwell_top` browser check
- **THEN** a curving stone approach leads through the trees towards the benches and leaves a clear route for Giles and Okafor
- **AND** a blue work jacket rests on a bench without obstructing the walk-past, blocking a seat marker or adding an obstacle to the hunt

#### Scenario: The dome is a real circle of the stated size
- **WHEN** the dome's walkable floor and wall colliders are built
- **THEN** the walls lie on a circle of radius 30 m (within 0.5 m) around the dome centre, and no floor or wall collider extends outside that circle except at the doorways

#### Scenario: The sea shows through the glass
- **WHEN** the player looks out through the dome glass from the walkway
- **THEN** the water is black, floodlight beams without drifting flakes light a rock shelf that fades into the dark, and no edge of the ground shows (browser check: `?jump=conservatory`)

#### Scenario: Looking above the canopy
- **WHEN** the player looks above the trees from the southern approach in the `conservatory` browser check
- **THEN** steel trusses and a service catwalk frame dark blue water, with a school of fish swimming in the survey lights beyond the glass
- **AND** the fish and suspended marine particles stay outside the cap and the near shelf remains clear

#### Scenario: The trees keep off the ways through
- **WHEN** the forest is planted
- **THEN** no tree's roots reach a path, ramp or machinery pad, no low limb passes the walkway's rail, and no crown passes the glass

#### Scenario: Machinery stands on a floor of its own
- **WHEN** the player walks up to the console from `conservatory_stealth` (browser check)
- **THEN** it stands on a raised pad joined to a path, low enough to step onto

#### Scenario: Walking room between the trees
- **WHEN** the forest is built
- **THEN** every tree, bench and plant collider leaves a nav-connected route from the south entry to the clearing, the bench, the shutter window, both nursery approaches, the console and the head of the descent for a 0.4 m radius agent

### Requirement: Accidental bright-light walk-past blindness reveal

In full grow light the Stalker SHALL react to static at Giles’s radio, drive him behind a security shutter and pass close to the motionless Okafor without seeing him. Giles SHALL silently signal through the adjacent window. The handoff after Okafor shuts down his radio SHALL leave the creature nearby and free to hear his first steps.

#### Scenario: Stalker walks past in full light
- **WHEN** the lift doors give way in `conservatory_lift`
- **THEN** the creature strikes the closed shutter, turns past Okafor, and Giles signals quiet through intact glass with the way into the nursery visible (browser check against plate 01)
- **AND** by the time the creature walks away the player can already choose to freeze or move

#### Scenario: Walk-past restores cleanly
- **WHEN** the level resets or a checkpoint loads during the reveal
- **THEN** camera and controls return to the restored state without a late shutter, gesture or hunt trigger

#### Scenario: No unavoidable catch
- **WHEN** control returns to a stationary player
- **THEN** no forced movement or input carried through the shot produces an automatic alert or contact death

### Requirement: The Stalker reaches the dome by climbing the lift shaft

The climb SHALL start when Giles finishes his final line at the bench, with the first impact before the radio call. The lift indicator SHALL count from 1 through 9 with accelerating impacts as the Stalker climbs the hung lift. Giles’s two unanswered calls heard in Episode 04 SHALL play intact during the climb. The doors SHALL give way only at Deck 9.

#### Scenario: The indicator counts up to the dome
- **WHEN** the player follows Giles from `conservatory`
- **THEN** Giles finishes “a mile of ocean on top of you” before the first impact, birdsong stops on that impact, the counter and tightening impacts accompany the call, and the doors open without a second wait for the tour to finish (browser check)

#### Scenario: The radio call sounds from Giles's radio
- **WHEN** Giles calls during `conservatory_lift`
- **THEN** both parts of the hail and the unanswered static sound from him, unobscured by explanatory dialogue (browser check)

### Requirement: Conservatory jumps and checkpoints restore the encounter

The dome, descent and escape checkpoints SHALL restore the right objective, radio, Giles, doors, light, pumps, fire and hunter on restart, old save, title load or jump. Existing jump names SHALL remain usable. Neither a stale player position nor a pending scene SHALL bypass progression or replay a completed separation.

#### Scenario: Restoring to before the climb
- **WHEN** `conservatory` or `cp_conservatory_entry` loads
- **THEN** the pressure cycle is complete, Giles is present, the lift closed, grow lights on, radio available and hunter hidden
- **AND** `conservatory_lift` starts at the climb and retries at entry

#### Scenario: Restoring to a stealth step
- **WHEN** `conservatory_stealth`, `conservatory_dark` or `conservatory_tank` or the corresponding checkpoint loads
- **THEN** the player starts at the lit nursery, dark descent or lower tank with closed valve respectively, separated, radio off and clear of immediate contact
- **AND** the hunter has no old warning or noise target

#### Scenario: Restoring to after the blast
- **WHEN** `conservatory_clear` or `cp_conservatory_clear` loads
- **THEN** the player is at the lower escape route with the blast complete, garden dark, hunt over and reunion still ahead

### Requirement: The stealth gives the player one task at a time

The solo route SHALL give one concise required objective at a time, with a world landmark and a marker respecting the marker setting. The order SHALL be grow control, descent, filtration passage, oxygen valve, breaker and escape. No timed speech or optional machine SHALL be needed.

#### Scenario: The steps run in order
- **WHEN** the player completes a step
- **THEN** only its successor becomes required, completed controls cease responding and its marker clears

#### Scenario: Out of order
- **WHEN** the player attempts the descent before cutting power or the breaker before the valve
- **THEN** the route does not advance

#### Scenario: A stuck player is helped
- **WHEN** the player lingers with markers off in `conservatory_dark` or `rootworks`
- **THEN** the objective remains available and the next landmark is identifiable by shape and lighting without a spoken reminder (browser check)

### Requirement: The Stalker and Giles move on their feet

The Stalker SHALL move with planted feet from the lift through the hunt, including turns, listening, low investigation and charges. Giles SHALL move naturally from the bench through the shutter and return on foot at reunion.

#### Scenario: The Stalker walks its loop
- **WHEN** the player watches the creature in `conservatory_stealth` or `rootworks_filter`
- **THEN** its feet plant under load and its head and shoulders move as it listens without sliding or clipping the shelter (browser check)

#### Scenario: Giles changes place
- **WHEN** the player watches `conservatory_lift` and `conservatory_clear`
- **THEN** Giles clears the shutter and later reaches the airlock without a visible warp or sliding crouch (browser check)

### Requirement: The dome's doors are clean

The south lock and service shutter SHALL have clean, fitted frames and leaves on the dome side. Their other faces SHALL match the adjoining spaces.

#### Scenario: Looking at the north door
- **WHEN** the player inspects the former north exit and the working thresholds from `conservatory_stealth`
- **THEN** the old shortcut is visibly sealed and clean surrounds mark the usable interfaces without stretched textures (browser check)

## REMOVED Requirements

### Requirement: Exploding pressurized O2 tank clears the Skybridge exit

**Reason**: The blast is below the dome.

**Migration**: Use the Rootworks breaker and escape stairs. Signals still gates the bridge.

### Requirement: Giles splits off and shadows the Stalker during stealth

**Reason**: A companion crossing the patrol silently contradicts the reveal.

**Migration**: Use the separated service route and silent reunion approach.

### Requirement: The open tank valve draws the Stalker to the tank

**Reason**: The old eight-second immunity and pad-only contact remove the danger of crossing.

**Migration**: Use the interruptible Rootworks lure.

### Requirement: The breaker is a safe place to finish it

**Reason**: The old dome placement no longer exists.

**Migration**: Use protected cover with a view of the lower vessel.

### Requirement: The Stalker walks a set loop with listening stops

**Reason**: Long loops and mandatory clearance around every machine leave consecutive crossings empty.

**Migration**: Use local intersecting routes and a way past each stop.

### Requirement: Optional machines help against the Stalker

**Reason**: The optional overload and irrigation detours pull the player out of the hunt.

**Migration**: Retire their objectives and hints. Use passive pump masking and physical distractions.

### Requirement: Dread music plays through the stealth

**Reason**: The score and chase layer announce the creature’s state.

**Migration**: Let localized movement and machinery carry the solo stretch. Clear both legacy loops on transition or restore.
