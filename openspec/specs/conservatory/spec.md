# conservatory Specification

## Purpose
Defines Episode 3's Conservatory (Beat 4): a circular ocean-glass deep-sea arboretum dome with a perimeter walkway and
wooded central forest, an open bright-light blindness-reveal cutscene, white-noise mist sprinkler stealth, and an
exploding pressurized O2 tank climax unlocking the Skybridge bulkhead.

## Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
Episode 3's Conservatory (`C01_conservatory`) SHALL connect north of `S02_vestibule` at Deck 9 (`y = 32 m`) as one
circular ocean-glass dome 60 m across (floor radius 30 m), lit brightly and warmly by one large overhead grow light until
the player cuts it. A raised perimeter walkway with handrails SHALL ring the room, and a dense forest of trees and
undergrowth with walkable gaps SHALL fill the floor inside it. Its wall SHALL be solid below the waist and in a band where
it meets the glass cap, and clear glass elsewhere. Benches SHALL stand on the paved circle at its centre, facing the
middle.

#### Scenario: Stepping from the stairwell vestibule into the bright forest dome
- **WHEN** the player opens `D_S02_C01` and walks from `S02_vestibule` into `C01_conservatory`
- **THEN** the player enters a brightly lit circular dome 60 m across with a perimeter walkway around a dense central forest, and every canopy tree can be walked under without snagging (browser check: `?jump=conservatory`)

#### Scenario: The dome is a real circle of the stated size
- **WHEN** the dome's walkable floor and wall colliders are built
- **THEN** the walls lie on a circle of radius 30 m (within 0.5 m) around the dome centre, and no floor or wall collider extends outside that circle except at the doorways

#### Scenario: The sea shows through the glass
- **WHEN** the player looks out through the dome glass from the walkway
- **THEN** the water is black, floodlight beams without drifting flakes light a rock shelf that fades into the dark, and no edge of the ground shows (browser check: `?jump=conservatory`)

#### Scenario: The trees keep off the ways through
- **WHEN** the forest is planted
- **THEN** no tree's roots reach a path, ramp or machinery pad, no low limb passes the walkway's rail, and no crown passes the glass

#### Scenario: Machinery stands on a floor of its own
- **WHEN** the player walks up to the console, the O2 tank, the breaker or the irrigation valve
- **THEN** each stands on a raised pad joined to a path, low enough to step onto

#### Scenario: Walking room between the trees
- **WHEN** the forest is built
- **THEN** every tree, bench and plant collider leaves a nav-connected route from the south entry to the clearing, the bench, the console, the O2 tank, the breaker and the north exit for a 0.4 m radius agent

### Requirement: Accidental bright-light walk-past blindness reveal
When the Stalker reaches the dome through the lift (see the lift-climb requirement), a scripted walk-past cutscene SHALL
play in full grow-light. Okafor and Giles freeze while the Stalker pauses close to them. A burst of static from Giles's
radio makes it snap toward the sound and stalk past without seeing them. Play then hands off into `stealth`.

#### Scenario: Stalker walks past in full light
- **WHEN** the lift doors in the dome are forced open at the end of the lift climb
- **THEN** the encounter enters `reveal_cutscene`, the camera frames the Stalker pausing near Okafor in full light, it turns toward the radio static, walks past, and play hands off into `stealth` (browser check: `?jump=conservatory_lift`)

#### Scenario: Walk-past restores cleanly
- **WHEN** the level resets or a checkpoint loads during `reveal_cutscene`
- **THEN** the player's controls are unlocked, the cutscene camera is released, and the encounter returns to the state of the loaded checkpoint

### Requirement: Exploding pressurized O2 tank clears the Skybridge exit
Throwing the breaker while the Stalker attacks the open O2 tank SHALL detonate the tank with fire and scorch VFX
(`fire:ignite`). That SHALL set the Stalker alight, unlock `D_C01_B01`, and persist the cleared
state across `cp_conservatory_clear` reloads. The Stalker SHALL run burning, fall, and lie charred where it fell until
the player has left the dome and cannot see the spot; after that it SHALL be gone. The tank fire SHALL stay dormant until then. The
grow lights SHALL stay off from then on: the two emergency spotlights stay lit, and the burning tank SHALL light the forest
around it, with shadows where the quality tier has shadow lights.

#### Scenario: Tank detonation unlocks the Skybridge bulkhead
- **WHEN** the player throws the breaker while the Stalker is at the open tank
- **THEN** the tank explodes with fire and scorch marks, the grow lights stay off, the fire lights the trees around it, the Stalker runs burning, `D_C01_B01` unlocks, and reloading `cp_conservatory_clear` preserves the burning tank, the dark dome and the unlocked bulkhead

#### Scenario: The body lies there, then does not
- **WHEN** the player stays in the dome after the blast, however long
- **THEN** the charred Stalker lies by the centre path, fallen limp as a ragdoll face down with its arms reaching ahead, resting on the floor; without physics, or restored from `cp_conservatory_clear`, it lies the way a recorded ragdoll fall came to rest (browser check: `?jump=conservatory_tank` with and without `&physics=off`, and `?jump=conservatory_clear`)
- **WHEN** the player goes through the airlock onto the Skybridge and comes back
- **THEN** it is gone

#### Scenario: The tank fire is out before ignition
- **WHEN** the level loads, resets, or restores a checkpoint earlier than `cp_conservatory_clear`
- **THEN** the tank fire is not visible and gives no light until `fire:ignite` names it

#### Scenario: The breaker is thrown too early
- **WHEN** the player throws the breaker after opening the valve but before the Stalker has reached the tank
- **THEN** the breaker trips and resets, nothing explodes, and it can be thrown again

#### Scenario: The player takes their time
- **WHEN** the Stalker has reached the tank and the player does not throw the breaker
- **THEN** the Stalker stays at the tank attacking it until the breaker is thrown

### Requirement: Foliage within reach of the camera dissolves
Leaves and fronds of the scattered foliage SHALL dissolve with a fine screen pattern between about 0.8 m and 0.3 m from
the camera, and SHALL NOT be drawn nearer than that, so a plant the player brushes past never fills the view. Their
shadows SHALL be unchanged.

#### Scenario: Pushing through ferns
- **WHEN** the player walks a forest path in the conservatory with fern fronds overhanging it
- **THEN** fronds thin out as they pass the camera instead of filling the screen, and the fern's shadow on the path stays whole

### Requirement: The Stalker reaches the dome by climbing the lift shaft
After the sanctuary breather, the Stalker SHALL climb the hung `LIFT 01` shaft to the dome. A lift floor indicator in
the dome SHALL light deck by deck with a bang at each deck. The gaps SHALL shorten as it climbs. Between decks, Giles
SHALL hail the others on his radio and get only static. At Deck 9, the lift doors that open onto the dome SHALL be forced
open from inside.

#### Scenario: The indicator counts up to the dome
- **WHEN** the breather ends
- **THEN** the dome's lift indicator lights decks 1 through 9 in order, each with a bang from the shaft, the interval between decks is non-increasing, and the doors open after Deck 9 (browser check: `?jump=conservatory_lift`)

#### Scenario: The radio call sounds from Giles's radio
- **WHEN** Giles hails the others during the climb
- **THEN** his call and the static reply play from his radio's position in the room, not in the player's ear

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

### Requirement: Giles splits off and shadows the Stalker during stealth
During `stealth`, Giles SHALL move on his own, crouched, between hiding places set for each step near the player's next
machine, and whisper short status lines and hints from where he is. He SHALL change place only when the step changes or
the Stalker comes close to him. The Stalker SHALL never detect, target or kill Giles.

#### Scenario: Giles stays put within a step
- **WHEN** the Stalker walks its loop during one step without coming within 6 m of Giles
- **THEN** Giles reaches the step's hiding place and stays there until the step changes

#### Scenario: Giles is never the target
- **WHEN** Giles is within any hearing or catch radius of the Stalker
- **THEN** the Stalker is not alerted by him and does not catch him

#### Scenario: Giles whispers hints
- **WHEN** the Stalker turns toward the player, or the player stands on the loud walkway near the Stalker
- **THEN** Giles whispers a matching status or hint line, no more often than a minimum interval

### Requirement: Footstep loudness depends on the floor surface
During `stealth`, the Stalker SHALL hear the player's footsteps at a radius set by the floor surface and the gait. Metal
or grate walkway SHALL be loudest and forest soil quietest. Sprinting SHALL be louder than walking, and crouching
quieter than both.

#### Scenario: Walkway is louder than soil
- **WHEN** the player walks at the same distance from the Stalker once on the walkway and once on the forest soil
- **THEN** the hearing radius on the walkway is larger than on the soil

#### Scenario: Gait ordering
- **WHEN** the player crouches, walks and sprints on the same surface
- **THEN** the hearing radius for crouching is smaller than walking, and walking is smaller than sprinting

### Requirement: The Stalker moves around obstacles in the dome
During patrol, alert and the tank lure, the Stalker SHALL follow walkable paths around trees, rocks, benches and
machinery rather than passing through them.

#### Scenario: Pathing to a noise behind a tree
- **WHEN** the Stalker is alerted to a point with a tree trunk on the straight line to it
- **THEN** its path goes around the trunk, and no point on the path lies inside a solid collider

### Requirement: Conservatory jumps and checkpoints restore the encounter
Each Conservatory debug jump and checkpoint SHALL restore its encounter state and step, objectives, dome light, door
locks, fire state, Giles's mode and the Stalker's visibility. The jumps are `conservatory`, `conservatory_lift`,
`conservatory_stealth`, `conservatory_dark`, `conservatory_tank` and `conservatory_clear`.

#### Scenario: Restoring to before the climb
- **WHEN** the player lands at `cp_conservatory_entry` by checkpoint or jump
- **THEN** the encounter is in `breather`, the Stalker is hidden, the dome is fully lit, the tank fire is out, and `D_C01_B01` is locked

#### Scenario: Restoring to a stealth step
- **WHEN** the player dies during the stealth or lands at one of its checkpoints or jumps
- **THEN** play resumes at the start of that step (the valve and breaker step resumes at the tank with the valve shut), with that step's objective active, its light, Giles crouched in hiding, and the Stalker at least 12 m away

#### Scenario: Restoring to after the blast
- **WHEN** the player lands at `cp_conservatory_clear` by checkpoint or jump
- **THEN** the encounter is `cleared`, the dome is dark but for the two spotlights and the fire, the tank is scorched and burning down, the burned Stalker lies where it fell, and `D_C01_B01` is unlocked

### Requirement: The dome's light has depth
With the grow lights on, one lamp SHALL carry the dome's light from off its centre. Where the quality tier has shadow
lights, trees, plants, benches and people SHALL cast its shadows on the floor, and in the blackout the emergency spots'
shadows. On every tier the ground under trees and plants SHALL be shaded, with or without a shadow light.

#### Scenario: Shadows on Medium and High
- **WHEN** the player walks the centre path with the grow lights on
- **THEN** tree shadows fall across the paving, benches and ferns shadow the ground beside them, and trunks have a lit and a dark side (browser check: `?jump=conservatory`)

#### Scenario: Depth on Low
- **WHEN** the same walk is made on Low, which has no shadow lights
- **THEN** the ground is dappled under the crowns and dark round every plant's foot

### Requirement: The stealth gives the player one task at a time
During `stealth` the player SHALL have exactly one required objective at a time, in this order: cut the grow lights, reach
the oxygen tank, open its valve, throw the breaker. Each SHALL have a marker, a glow on its object and a spoken line. Only
the current step's machine SHALL work and show a lit screen or lamp.

#### Scenario: The steps run in order
- **WHEN** the player completes a step
- **THEN** its objective is done, the next one is active with its marker on the next machine, and the machine just used no longer responds

#### Scenario: Out of order
- **WHEN** the player tries the tank valve before cutting the grow lights, or the breaker before opening the valve
- **THEN** nothing happens to the encounter

#### Scenario: A stuck player is helped
- **WHEN** the player makes no progress on the current step for the difficulty's hint delay
- **THEN** Giles says what to do next, first loosely and then plainly

### Requirement: Cutting the grow lights leaves two emergency spotlights
When the player cuts the grow lights, the dome's interior lights SHALL go out, except for one spotlight above the north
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

### Requirement: The open tank valve draws the Stalker to the tank
Opening the tank valve SHALL make a roar that draws the Stalker to the tank from anywhere in the dome. The player SHALL
have at least 8 seconds before it arrives. While it is drawn to the tank or attacking it, the Stalker SHALL ignore the
player's noise, and SHALL only be dangerous to a player on the tank's own pad.

#### Scenario: Time to get clear
- **WHEN** the player opens the valve with the Stalker at the nearest point of its loop
- **THEN** it reaches the tank no sooner than 8 seconds later

#### Scenario: Running for the breaker
- **WHEN** the player sprints from the tank to the breaker after opening the valve
- **THEN** the Stalker does not turn from the tank

### Requirement: The breaker is a safe place to finish it
The breaker SHALL stand 10-16 m from the tank, behind solid cover, with a clear view of the tank. The blast SHALL NOT hurt
a player who stands at it.

#### Scenario: Watching the blast from the breaker
- **WHEN** the player throws the breaker with the Stalker at the tank
- **THEN** the Stalker and the explosion are in view from where the player stands and the player takes no damage (browser check: `?jump=conservatory_tank`)

### Requirement: The Stalker warns before it charges
The first noise the Stalker hears SHALL make it stop, turn to the sound and growl for about 2.5 seconds before anything
else. If it hears nothing more it SHALL search briefly and return to its loop. If it hears the player again it SHALL charge
to the noise. Touching the player while charging or walking SHALL kill in one hit; it SHALL NOT catch the player while it
warns.

#### Scenario: Standing still after a mistake
- **WHEN** the player makes a noise the Stalker hears, and then stays still and silent
- **THEN** it warns, searches and goes back to its loop without charging

#### Scenario: Making noise through the warning
- **WHEN** the player makes a second noise within its hearing during the warning
- **THEN** it charges to where that noise came from and kills the player on contact

### Requirement: The Stalker's hearing follows the difficulty
The distance at which the Stalker hears the player in the dome SHALL be shortest on Story and longest on Survival. The
order of surfaces and gaits by loudness SHALL be the same on every difficulty.

#### Scenario: The same step on Story and Standard
- **WHEN** the player walks on the same surface at the same distance from the Stalker
- **THEN** the hearing radius on Story is smaller than on Standard

### Requirement: The Stalker walks a set loop with listening stops
In each stealth step the Stalker SHALL walk one closed, authored loop, stopping at set places to listen. Each loop SHALL
cross the lit centre path and SHALL stay at least 10 m from the machine the step needs. After a distraction it SHALL rejoin
the loop.

#### Scenario: The way to the next machine is left open
- **WHEN** the loops are checked against the level data
- **THEN** every point of each step's loop is at least 10 m from that step's machine, and the route between its points is walkable for the Stalker's body

#### Scenario: Back to its loop
- **WHEN** the Stalker finishes searching a noise
- **THEN** it walks to the nearest point of the current step's loop and carries on

### Requirement: The Stalker and Giles move on their feet
In the dome the Stalker SHALL walk, listen, turn, search and charge with planted feet and a moving body, from its walk
out of the lift onward. Giles SHALL move between hiding places in a crouched walk, and only kneel when he has stopped.
Neither SHALL slide in a held pose.

#### Scenario: The Stalker walks its loop
- **WHEN** the player watches the Stalker for a full loop
- **THEN** its legs step, its planted feet hold the ground, and at each stop it breathes and turns its head to listen (browser check: `?jump=conservatory_stealth`)

#### Scenario: Giles changes place
- **WHEN** Giles moves to his next hiding place
- **THEN** he walks there low on his feet, without his knees dragging along the floor (browser check: `?jump=conservatory_stealth`)

### Requirement: Optional machines help against the Stalker
In the dark, the player SHALL be able to overload the electrical box, which draws the Stalker and shocks it so that it is
slower for the rest of the section, and to burst the irrigation valve, which draws it there and covers the player's noise
for a while without hiding the view. Both SHALL be optional objectives, and the section SHALL be finishable with neither.

#### Scenario: Shocking it
- **WHEN** the player overloads the electrical box and the Stalker reaches it
- **THEN** it is shocked and staggers, and from then on it walks and charges more slowly until the tank explodes or the checkpoint restarts

#### Scenario: Bursting the irrigation valve
- **WHEN** the player bursts the irrigation valve
- **THEN** the Stalker goes to it and searches there for about 20 seconds, hears the player at a shorter distance for that time, and the player's view of the dome stays clear

#### Scenario: Using neither
- **WHEN** the player ignores both and follows only the required objectives
- **THEN** the section can be finished, and the optional objectives close quietly after the blast

### Requirement: Dread music plays through the stealth
Scary music SHALL play from the start of `stealth` until the breaker is thrown, and SHALL grow more intense while the
Stalker warns, charges or attacks the tank. It SHALL stop for the blast, and on death, reset and leaving the encounter.

#### Scenario: Sneaking and being hunted
- **WHEN** the player sneaks, is heard, hides and is left alone again
- **THEN** the dread track plays throughout, the hunting layer comes in as the Stalker warns, and it fades once the Stalker is back on its loop (browser check: `?jump=conservatory_stealth`)

#### Scenario: No music is left behind
- **WHEN** the player dies, restarts or clears the encounter
- **THEN** both music loops stop, and a restart into the stealth plays one copy of each

### Requirement: The dome's doors are clean
The frames, surrounds and leaves of the dome's north and south doors SHALL show clean, unrusted surfaces on the dome's
side. Their far sides SHALL keep the look of the room they face.

#### Scenario: Looking at the north door
- **WHEN** the player walks up to `D_C01_B01` and `D_S02_C01` in the lit dome
- **THEN** neither shows rust, chips or stretched texture on its frame or surround (browser check: `?jump=conservatory_clear`)
