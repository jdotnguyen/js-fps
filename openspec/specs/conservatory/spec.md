# conservatory Specification

## Purpose
Defines Episode 3's Conservatory (Beat 4): a circular ocean-glass deep-sea arboretum dome with a perimeter walkway and
wooded central forest, an open bright-light blindness-reveal cutscene, stealth in the dark against a blind Stalker that
hunts by sound, and an exploding pressurized O2 tank climax unlocking the Skybridge bulkhead.

## Requirements

### Requirement: Equalise the Deck 9 pressure lock together
After the collapse, Okafor and Giles SHALL cross `S02_vestibule` using two interlocked doors. Giles SHALL take the
manifold and Okafor SHALL use the amber EQUALISE switch. Pressure equalisation belongs to this entry alone.
The dome console controls grow lights and the tank has its own valve and breaker.

#### Scenario: Waiting for the seal
- **WHEN** Okafor enters through `D_S01_S02` and Giles follows
- **THEN** `D_S02_C01` stays locked, Giles takes his place at the gauges, and the switch becomes usable only once the outer door shuts
- **AND** if Okafor backs out before the seal, the outer door stays open or reopens so the pair can enter together

#### Scenario: Operating the switch
- **WHEN** Okafor uses EQUALISE with the outer door sealed
- **THEN** his hand presses the switch, Giles works the manifold, the pressure cycle sounds and the inner door opens once the cycle completes
- **AND** control returns after the press and the outer door stays locked

#### Scenario: Restoring either side of the lock
- **WHEN** a restart, load or debug jump interrupts entry
- **THEN** the press releases, hand targets clear and no pending cycle opens the wrong door
- **AND** `cp_stairwell_top` restores the outer door open, the inner door locked and Giles waiting to join
- **AND** entering the dome saves `cp_conservatory_entry`, which, like every later checkpoint, restores the outer door locked and the inner door open without replaying the cycle or moving Giles back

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

### Requirement: Episode 3 gallery records the Conservatory approach
The Episode 3 concept gallery SHALL include The Pressure Lock, Welcome to the Conservatory and A Garden in the Deep
with local artwork, an accessible description and a caption for each.

#### Scenario: Inspecting the dome painting
- **WHEN** the player selects A Garden in the Deep
- **THEN** the gallery displays `assets/episodes/ep03/concept-art/conservatory-deep-ocean.png` with the suspended lamps, bench, overhead fish and ocean described in the gallery entry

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

### Requirement: Foliage within reach of the camera dissolves
Leaves and fronds of the scattered foliage SHALL dissolve with a fine screen pattern between about 0.8 m and 0.3 m from
the camera, and SHALL NOT be drawn nearer than that, so a plant the player brushes past never fills the view. Their
shadows SHALL be unchanged.

#### Scenario: Pushing through ferns
- **WHEN** the player walks a forest path in the conservatory with fern fronds overhanging it
- **THEN** fronds thin out as they pass the camera instead of filling the screen, and the fern's shadow on the path stays whole

### Requirement: The Stalker reaches the dome by climbing the lift shaft

The climb SHALL start when Giles finishes his final line at the bench, with the first impact before the radio call. The lift indicator SHALL count from 1 through 9 with accelerating impacts as the Stalker climbs the hung lift. Giles’s two unanswered calls heard in Episode 04 SHALL play intact during the climb. The doors SHALL give way only at Deck 9.

#### Scenario: The indicator counts up to the dome
- **WHEN** the player follows Giles from `conservatory`
- **THEN** Giles finishes “a mile of ocean on top of you” before the first impact, birdsong stops on that impact, the counter and tightening impacts accompany the call, and the doors open without a second wait for the tour to finish (browser check)

#### Scenario: The radio call sounds from Giles's radio
- **WHEN** Giles calls during `conservatory_lift`
- **THEN** both parts of the hail and the unanswered static sound from him, unobscured by explanatory dialogue (browser check)

### Requirement: The lift stands shut until it is forced
`LIFT 01`'s doors SHALL stand shut in the dome wall, in line with the ramp and path before them, until the Stalker forces
them. The shaft behind them SHALL be dark.

#### Scenario: The lift is shut before the climb
- **WHEN** the player walks up to the lift during the breather
- **THEN** its doors are closed and block the way, and neither the sea nor a lit room shows past them

### Requirement: Nature speakers play until the first bang
PA speakers around the dome SHALL play recorded birdsong and a soft woodland background from where they stand during the
breather, and SHALL fall silent at the first bang from the lift shaft.

#### Scenario: The first bang silences the birds
- **WHEN** the lift climb starts
- **THEN** every nature speaker stops and its pilot lamp goes out, and none plays during `stealth` or after the blast

### Requirement: Footstep loudness depends on the floor surface
During `stealth`, the Stalker SHALL hear the player's footsteps at a radius set by the floor surface and the gait. Metal
or grate walkway SHALL be loudest and forest soil quietest. Sprinting SHALL be louder than walking, and crouching
quieter than both. No gait on the forest soil SHALL be silent, on any difficulty. A crouched step on soil SHALL be heard
only close by, no farther than 2 m on Standard.

#### Scenario: Walkway is louder than soil
- **WHEN** the player walks at the same distance from the Stalker once on the walkway and once on the forest soil
- **THEN** the hearing radius on the walkway is larger than on the soil

#### Scenario: Gait ordering
- **WHEN** the player crouches, walks and sprints on the same surface
- **THEN** the hearing radius for crouching is smaller than walking, and walking is smaller than sprinting

#### Scenario: Crouching across the soil
- **WHEN** the player crouch-walks over the forest soil past the Stalker
- **THEN** it hears the steps only within a short distance, no more than 2 m on Standard, and that distance is above zero on every difficulty

### Requirement: The Stalker moves around obstacles in the dome
During patrol, alert and the tank lure, the Stalker SHALL follow walkable paths around trees, rocks, benches and
machinery rather than passing through them.

#### Scenario: Pathing to a noise behind a tree
- **WHEN** the Stalker is alerted to a point with a tree trunk on the straight line to it
- **THEN** its path goes around the trunk, and no point on the path lies inside a solid collider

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

### Requirement: The dome's light has depth
With the grow lights on, one lamp SHALL carry the dome's light from off its centre. Where the quality tier has shadow
lights, trees, plants, benches and people SHALL cast its shadows on the floor, and in the blackout the emergency spots'
shadows. On every tier the ground under trees and plants SHALL be shaded, with or without a shadow light.

#### Scenario: Switching the lamp circuits
- **WHEN** the console cuts power or a checkpoint restores the room
- **THEN** the three lamps on the suspended gantry, their shafts and reflections follow their shared grow circuit, and the catwalk's amber indicators fade with the main lamp
- **AND** the lift fault beacon and the exterior survey lights remain visible in the blackout

#### Scenario: Shadows on Medium and High
- **WHEN** the player walks the centre path with the grow lights on
- **THEN** tree shadows fall across the paving, benches and ferns shadow the ground beside them, and trunks have a lit and a dark side (browser check: `?jump=conservatory`)

#### Scenario: Depth on Low
- **WHEN** the same walk is made on Low, which has no shadow lights
- **THEN** the ground is dappled under the crowns and dark round every plant's foot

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

### Requirement: Cutting the grow lights leaves two emergency spotlights
When the player cuts the grow lights, the dome's interior area lights SHALL go out, except for one spotlight above the north
door facing south and one above the south door facing north. The floodlights outside SHALL stay on. The grow lights
SHALL not come back on, unless the player restarts from before the cut.

#### Scenario: The lights go out
- **WHEN** the player presses the console's button
- **THEN** the grow lights go out around the dome, the two spotlights flicker on along the centre path, the rest of the dome is dark, and the sea outside looks as it did before (browser check: `?jump=conservatory_stealth` on High, Medium and Low)

#### Scenario: The dark costs no new lights
- **WHEN** the dome goes from lit to dark, and the tank blows
- **THEN** the number of real lights in the scene does not change

### Requirement: The Stalker can be made out in the dark
While the dome is dark, the Stalker SHALL stay visible against its surroundings wherever the player has a clear view of
it within 25 m, without the flashlight, on every quality tier.

#### Scenario: Watching it cross the dome
- **WHEN** the player watches the Stalker walk its loop from 25 m away with the flashlight off
- **THEN** its outline and movement can be followed both in and out of the spotlights (browser check: `?jump=conservatory_dark` on High and on Low)

### Requirement: The Stalker warns before it charges
The Stalker SHALL stop, turn and growl for about 2.5 seconds on a first mistake. The first second of noise SHALL count
as one mistake. Silence sends it walking to search short of the source, outside reach, before resuming patrol.
Another noise after that first second, during the walk or in the search SHALL trigger a charge. Contact while
walking, searching or charging SHALL kill in one hit. Turning and warning SHALL never catch the player.

#### Scenario: Spending the warning allowance
- **WHEN** the Stalker gives a warning
- **THEN** it counts against an allowance of two for about 30 seconds on Story, one for about 50 seconds on Standard or one for about 75 seconds on Survival
- **AND** a sound heard with no warnings left triggers a turn of under a second followed by a charge

#### Scenario: Hearing more noise during a charge
- **WHEN** the player keeps making audible noise
- **THEN** the charge follows fresh sounds for about six seconds, runs to the last one and searches there

#### Scenario: Standing still after a mistake
- **WHEN** the player makes a noise the Stalker hears while it has a warning to give, and then stays still and silent
- **THEN** it warns, comes to look and searches without touching the player, and goes back to its loop without charging

#### Scenario: Making noise through the warning
- **WHEN** the player makes a second noise within its hearing more than a second into the warning
- **THEN** it charges to where that noise came from and kills the player on contact

#### Scenario: A second mistake soon after the first
- **WHEN** the player is heard on Standard, the Stalker goes back to its loop, and it hears the player again within about 50 seconds
- **THEN** it turns to the sound for under a second, never catching the player during that turn, and charges

#### Scenario: Story forgives one more mistake
- **WHEN** the player is heard on Story, the Stalker goes back to its loop, and it hears the player again within about 30 seconds
- **THEN** the second noise gets a full warning, and a third while both warnings are still held makes it charge

#### Scenario: A mistake is forgotten with time
- **WHEN** the player stays unheard for longer than the difficulty holds a warning
- **THEN** the next noise gets a full warning again

#### Scenario: Breaking away from a charge
- **WHEN** the player keeps moving while the Stalker charges
- **THEN** after about 6 seconds it stops following new noises, runs on to the last one it heard before then, and searches there

### Requirement: The Stalker remembers where it heard the player
The Stalker SHALL learn only from sound, with no knowledge of a silent player's location. It SHALL remember recent
noise positions for about a minute. Within about 6 m of a remembered position it SHALL search closer while staying
out of reach of the source. It SHALL revisit the latest eligible noise once. Hearing the player there again renews
eligibility. A checkpoint restart SHALL clear both locations and warnings.

#### Scenario: Returning after a listening stop
- **WHEN** the latest heard position is at least about 18 seconds old, within about 22 m and due for a second look
- **THEN** at the end of a listening stop the Stalker revisits it, stops short outside reach, listens for a few seconds and rejoins its loop

#### Scenario: A second look
- **WHEN** the player is heard once and then waits silently where they were
- **THEN** after a later listening stop the Stalker comes back toward the place, stops short of it, listens, and returns to its loop without catching the player, and it does not come back to that place again unless it hears the player there again

#### Scenario: Heard in the same place again
- **WHEN** the player is heard near a place where the Stalker heard them before
- **THEN** it stops nearer the noise than it did for the first, and does not catch a player who stays still there

#### Scenario: A restart forgets
- **WHEN** the player dies and restarts from a checkpoint
- **THEN** the Stalker gives a full warning at the first noise it hears and goes to no remembered place

### Requirement: The blackout draws the Stalker to the console
Cutting the grow lights SHALL draw the Stalker while it walks its loop, listens, searches or takes a second look. It
SHALL turn toward the console and growl, come to about 5 m from the console no sooner than about 6 seconds after the cut,
search there without coming within about 3 m of the console, and return to its loop. While it warns, walks up to a noise,
charges, or is drawn by another machine, the cut SHALL NOT draw it.

#### Scenario: Cutting the lights and keeping still
- **WHEN** the player cuts the grow lights and stays silent beside the console
- **THEN** the Stalker growls toward the console, arrives near it no sooner than about 6 seconds later, searches without touching the player, and goes back to its loop

### Requirement: The Stalker's hearing follows the difficulty
The distance at which the Stalker hears the player in the dome SHALL be shortest on Story and longest on Survival. The
order of surfaces and gaits by loudness SHALL be the same on every difficulty.

#### Scenario: The same step on Story and Standard
- **WHEN** the player walks on the same surface at the same distance from the Stalker
- **THEN** the hearing radius on Story is smaller than on Standard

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
