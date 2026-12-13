# Spec Delta

## MODIFIED Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
At Deck 9 (y = 32 m), `C01_conservatory` SHALL form a 60 m circular dome north of `S02_vestibule`. A raised,
railed perimeter walk SHALL surround dense forest with walkable gaps and inward-facing benches on a paved central
circle. The walls SHALL be glass between solid waist panels and the cap band. An off-centre grow light and three
caged lamps above the approach SHALL light the garden until the player cuts power.

#### Scenario: Stepping from the stairwell vestibule into the bright forest dome
- **WHEN** the lock opens `D_S02_C01` and the player walks from `S02_vestibule` into `C01_conservatory`
- **THEN** the player enters a brightly lit circular dome 60 m across with a perimeter walkway around a dense central forest, and every canopy tree can be walked under without snagging (browser check: `?jump=conservatory`)

#### Scenario: Looking into the garden from the lock
- **WHEN** the inner door opens onto the widened southern terrace
- **THEN** a curving stone approach leads through the trees towards the benches and leaves a clear route for Giles and Okafor
- **AND** a blue work jacket rests on a bench without obstructing the walk-past, blocking a seat marker or adding an obstacle to the hunt

#### Scenario: The dome is a real circle of the stated size
- **WHEN** the dome's walkable floor and wall colliders are built
- **THEN** the walls lie on a circle of radius 30 m (within 0.5 m) around the dome centre, and no floor or wall collider extends outside that circle except at the doorways

#### Scenario: The sea shows through the glass
- **WHEN** the player looks out through the dome glass from the walkway
- **THEN** the water is black, floodlight beams without drifting flakes light a rock shelf that fades into the dark, and no edge of the ground shows (browser check: `?jump=conservatory`)

#### Scenario: Looking above the canopy
- **WHEN** the player looks above the trees from the southern approach
- **THEN** steel trusses and a service catwalk frame dark blue water, with a school of fish swimming in the survey lights beyond the glass
- **AND** the fish and suspended marine particles stay outside the cap and the near shelf remains clear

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
- **THEN** the encounter is `cleared`, two spotlights and the fire light the dark dome, the tank is scorched and burning down, the burned Stalker lies where it fell, and `D_C01_B01` is unlocked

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
When the player cuts the grow lights, the dome's interior area lights SHALL go out, except for one spotlight above the north
door facing south and one above the south door facing north. The floodlights outside SHALL stay on. The grow lights
SHALL not come back on, unless the player restarts from before the cut.

#### Scenario: The lights go out
- **WHEN** the player presses the console's button
- **THEN** the grow lights go out around the dome, the two spotlights flicker on along the centre path, the rest of the dome is dark, and the sea outside looks as it did before (browser check: `?jump=conservatory_stealth` on High, Medium and Low)

#### Scenario: The dark costs no new lights
- **WHEN** the dome goes from lit to dark, and the tank blows
- **THEN** the number of real lights in the scene does not change

### Requirement: The open tank valve draws the Stalker to the tank
Opening the valve SHALL draw the Stalker from anywhere in the dome with a roar and allow at least 8 seconds to get
clear. During the approach it SHALL ignore player noise. Approaching or attacking the tank, it SHALL be dangerous
only on the tank pad. At the tank it SHALL hear over a shorter distance, warn before breaking away, then return after
its charge and search.

#### Scenario: Breaking away and returning
- **WHEN** a second noise reaches the Stalker more than a second into its roughly three-second raised-head growl
- **THEN** it charges that sound and contact kills anywhere during the charge
- **AND** after searching, it walks back without hearing the player en route and resumes attacking the tank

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

### Requirement: The breaker is a safe place to finish it
The breaker SHALL stand 10-16 m from the tank, behind solid cover, with a clear view of the tank. The blast SHALL NOT hurt
a player who stands at it.

#### Scenario: Watching the blast from the breaker
- **WHEN** the player throws the breaker with the Stalker at the tank
- **THEN** the Stalker and the explosion are in view from where the player stands and the player takes no damage (browser check: `?jump=conservatory_tank`)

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

### Requirement: Episode 3 gallery records the Conservatory approach
The Episode 3 concept gallery SHALL include The Pressure Lock, Welcome to the Conservatory and A Garden in the Deep
with local artwork, an accessible description and a caption for each.

#### Scenario: Inspecting the dome painting
- **WHEN** the player selects A Garden in the Deep
- **THEN** the gallery displays `assets/episodes/ep03/concept-art/conservatory-deep-ocean.png` with the suspended lamps, bench, overhead fish and ocean described in the gallery entry
