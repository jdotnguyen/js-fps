# Spec Delta

## MODIFIED Requirements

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

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
At Deck 9 (y = 32 m), `C01_conservatory` SHALL form a 60 m circular dome north of `S02_vestibule`. A raised,
railed perimeter walk SHALL surround dense forest with walkable gaps and inward-facing benches on a paved central
circle. The walls SHALL be glass between solid waist panels and the cap band. An off-centre grow light and three
caged lamps above the approach SHALL light the garden until the player cuts power.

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

#### Scenario: Looking into the garden from the lock
- **WHEN** the inner door opens onto the widened southern terrace
- **THEN** a curving stone approach leads through the trees towards the benches and leaves a clear route for Giles and Okafor
- **AND** a blue work jacket rests on a bench without obstructing the walk-past, blocking a seat marker or adding an obstacle to the hunt

#### Scenario: Looking above the canopy
- **WHEN** the player looks above the trees from the southern approach
- **THEN** steel trusses and a service catwalk frame dark blue water, with a school of fish swimming in the survey lights beyond the glass
- **AND** the fish and suspended marine particles stay outside the cap and the near shelf remains clear

### Requirement: Exploding pressurized O2 tank clears the Skybridge exit
Throwing the breaker while the Stalker attacks the open tank SHALL ignite the dormant fire (`fire:ignite`),
scorch the tank, set the Stalker alight and unlock `D_C01_B01`. It SHALL run, fall and lie charred until the player
has left the dome and can no longer see it. The cleared state SHALL persist at `cp_conservatory_clear`. The emergency
spots and tank fire SHALL light the forest, with shadows on supported tiers. Grow lights SHALL stay off.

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
- **THEN** the Stalker stays at the tank attacking it until the breaker is thrown, and goes back to the tank whenever a noise has drawn it off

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
Opening the valve SHALL draw the Stalker from anywhere in the dome with a roar and allow at least 8 seconds to get
clear. During the approach it SHALL ignore player noise. Approaching or attacking the tank, it SHALL be dangerous
only on the tank pad. At the tank it SHALL hear over a shorter distance, warn before breaking away, then return after
its charge and search.

#### Scenario: Time to get clear
- **WHEN** the player opens the valve with the Stalker at the nearest point of its loop
- **THEN** it reaches the tank no sooner than 8 seconds later

#### Scenario: Running for the breaker
- **WHEN** the player sprints from the tank to the breaker after opening the valve, before the Stalker reaches the tank
- **THEN** the Stalker does not turn from its way to the tank

#### Scenario: One slip at the tank
- **WHEN** the Stalker is tearing at the tank and hears the player once
- **THEN** it lifts its head and growls, catches only a player on the tank's pad, still counts as at the tank for the breaker, and goes back to tearing at the tank a few seconds later

#### Scenario: Two slips at the tank
- **WHEN** it hears the player again while its head is up
- **THEN** it charges to the noise and the breaker trips if thrown meanwhile, and once it has searched it walks back to the tank, after which the breaker blows it as before

#### Scenario: Breaking away and returning
- **WHEN** a second noise reaches the Stalker more than a second into its roughly three-second raised-head growl
- **THEN** it charges that sound and contact kills anywhere during the charge
- **AND** after searching, it walks back without hearing the player en route and resumes attacking the tank

### Requirement: The breaker is a safe place to finish it
The breaker SHALL stand 10-16 m from the tank, behind solid cover, with a clear view of the tank. The blast SHALL NOT hurt
a player who stands at it.

#### Scenario: Watching the blast from the breaker
- **WHEN** the player throws the breaker with the Stalker at the tank
- **THEN** the Stalker and the explosion are in view from where the player stands and the player takes no damage (browser check: `?jump=conservatory_tank`)

### Requirement: The Stalker warns before it charges
The Stalker SHALL stop, turn and growl for about 2.5 seconds on a first mistake. The first second of noise SHALL count
as one mistake. Silence sends it walking to search short of the source, outside reach, before resuming patrol.
Another noise after that first second, during the walk or in the search SHALL trigger a charge. Contact while
walking, searching or charging SHALL kill in one hit. Turning and warning SHALL never catch the player.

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

#### Scenario: Spending the warning allowance
- **WHEN** the Stalker gives a warning
- **THEN** it counts against an allowance of two for about 30 seconds on Story, one for about 50 seconds on Standard or one for about 75 seconds on Survival
- **AND** a sound heard with no warnings left triggers a turn of under a second followed by a charge

#### Scenario: Hearing more noise during a charge
- **WHEN** the player keeps making audible noise
- **THEN** the charge follows fresh sounds for about six seconds, runs to the last one and searches there

### Requirement: The Stalker remembers where it heard the player
The Stalker SHALL learn only from sound, with no knowledge of a silent player's location. It SHALL remember recent
noise positions for about a minute. Within about 6 m of a remembered position it SHALL search closer while staying
out of reach of the source. It SHALL revisit the latest eligible noise once. Hearing the player there again renews
eligibility. A checkpoint restart SHALL clear both locations and warnings.

#### Scenario: A second look
- **WHEN** the player is heard once and then waits silently where they were
- **THEN** after a later listening stop the Stalker comes back toward the place, stops short of it, listens, and returns to its loop without catching the player, and it does not come back to that place again unless it hears the player there again

#### Scenario: Heard in the same place again
- **WHEN** the player is heard near a place where the Stalker heard them before
- **THEN** it stops nearer the noise than it did for the first, and does not catch a player who stays still there

#### Scenario: A restart forgets
- **WHEN** the player dies and restarts from a checkpoint
- **THEN** the Stalker gives a full warning at the first noise it hears and goes to no remembered place

#### Scenario: Returning after a listening stop
- **WHEN** the latest heard position is at least about 18 seconds old, within about 22 m and due for a second look
- **THEN** at the end of a listening stop the Stalker revisits it, stops short outside reach, listens for a few seconds and rejoins its loop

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

### Requirement: The Stalker walks a set loop with listening stops
In each stealth step the Stalker SHALL walk one closed, authored loop with at least two set places where it stops to
listen. Each loop SHALL cross the lit centre path and SHALL keep at least 7 m from the machine the step needs. In the lights and
tank steps the loop SHALL pass once within 10 m of that machine, along the way the player takes to it, and any stop within
10 m of the machine SHALL listen for no more than 2 seconds. After a distraction it SHALL rejoin the loop.

#### Scenario: The way to the next machine is contested and stays open
- **WHEN** the loops are checked against the level data
- **THEN** every point of the route each step's loop walks is at least 7 m from that step's machine, the lights and tank loops pass within 10 m of theirs, no stop within 10 m of a step's machine listens longer than 2 seconds, and the route between its points is walkable for the Stalker's body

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
