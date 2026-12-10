# Spec Delta

## MODIFIED Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
Episode 3's Conservatory (`C01_conservatory`) SHALL connect north of `S02_vestibule` at Deck 9 (`y = 32 m`) as one
circular ocean-glass dome 60 m across (floor radius 30 m), lit brightly and warmly by one large overhead grow light. A
raised perimeter walkway with handrails SHALL ring the room, and a dense forest of trees and undergrowth with walkable
gaps SHALL fill the floor inside it. Its wall SHALL be solid below the waist and in a band where it meets the glass cap,
and clear glass elsewhere. Benches SHALL stand on the paved circle at its centre, facing the middle.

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
- **WHEN** the player walks up to the console, the O2 tank or the irrigation valve
- **THEN** each stands on a raised pad joined to a path, low enough to step onto

#### Scenario: Walking room between the trees
- **WHEN** the forest is built
- **THEN** every tree, bench and plant collider leaves a nav-connected route from the south entry to the clearing, the bench, the console, the O2 tank and the north exit for a 0.4 m radius agent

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

### Requirement: Climate Console 15-second white-noise mist masking and blind-Stalker stealth
An interactive Climate & Bulkhead Console SHALL run the overhead mist sprinklers for 15 seconds and cycle the Skybridge
bulkhead pressurization. Noise in quiet windows SHALL alert the blind Stalker, and its contact SHALL be a one-hit kill.
While mist runs, it SHALL mask walking and machinery noise. It SHALL NOT mask sprinting close to the Stalker, and it
SHALL limit the player's sight (see the blinding-mist requirement).

#### Scenario: Operating pressurization during active mist
- **WHEN** the player activates the 15-second mist sprinklers and starts bulkhead pressurization while mist is active
- **THEN** overhead mist sprays visibly and audibly, pressurization completes without drawing the Stalker, and the O2 tank purge interlock unlocks

#### Scenario: Loud noise in a quiet window alerts the Stalker
- **WHEN** the player triggers bulkhead pressurization or sprints near the Stalker while mist is inactive
- **THEN** the Stalker investigates the noise source immediately and kills the player in one hit on contact

#### Scenario: Sprinting beside it in the mist is still heard
- **WHEN** the player sprints within 2 m of the Stalker while mist is active
- **THEN** the Stalker is alerted to the player's position

### Requirement: Exploding pressurized O2 tank clears the Skybridge exit
Once bulkhead pressurization is primed, triggering the O2 tank purge and ignition SHALL draw the Stalker to the manifold
and detonate the tank with fire and scorch VFX (`fire:ignite`). That SHALL drive the Stalker off, unlock `D_C01_B01`,
and persist the cleared state across `cp_conservatory_clear` reloads. The tank fire SHALL stay dormant until ignition.

#### Scenario: Tank detonation unlocks the Skybridge bulkhead
- **WHEN** the player triggers O2 purge and ignition after pressurization is primed
- **THEN** the pressurized tank ignites with fire and scorch marks, the Stalker is blasted clear, `D_C01_B01` unlocks, and reloading `cp_conservatory_clear` preserves the scorched tank and unlocked bulkhead

#### Scenario: The tank fire is out before ignition
- **WHEN** the level loads, resets, or restores a checkpoint earlier than `cp_conservatory_clear`
- **THEN** the tank fire is not visible and gives no light until `fire:ignite` names it

## ADDED Requirements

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
During `stealth`, Giles SHALL move on his own, crouched. He SHALL keep between 8 m and 14 m from the Stalker, use cover
between them, and whisper short status lines and hints. The Stalker SHALL never detect, target or kill Giles.

#### Scenario: Giles keeps his distance
- **WHEN** the Stalker moves during `stealth`
- **THEN** Giles repositions so that his distance to the Stalker returns to the 8-14 m band within a few seconds, crouched, preferring positions with cover between them (browser check: `?jump=conservatory_stealth`)

#### Scenario: Giles is never the target
- **WHEN** Giles is within any hearing or catch radius of the Stalker
- **THEN** the Stalker is not alerted by him and does not catch him

#### Scenario: Giles whispers hints
- **WHEN** the Stalker turns toward the player, the mist is about to end, or the player stands on the loud walkway near the Stalker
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

### Requirement: The mist blinds the player while it masks sound
While the sprinklers run, mist SHALL fill the dome so that the player sees only about 3-4 m. It SHALL clear when the
sprinklers stop. Every quality tier SHALL show it, including tiers without volumetric fog.

#### Scenario: Whiteout during a mist burst
- **WHEN** the mist sprinklers run
- **THEN** the dome fills with mist within about two seconds, shapes beyond about 4 m are lost, and it clears within a few seconds after the 15 s burst ends (browser check: `?jump=conservatory_stealth` on High and on Low)

### Requirement: The Stalker moves around obstacles in the dome
During patrol, alert and the tank lure, the Stalker SHALL follow walkable paths around trees, rocks, benches and
machinery rather than passing through them.

#### Scenario: Pathing to a noise behind a tree
- **WHEN** the Stalker is alerted to a point with a tree trunk on the straight line to it
- **THEN** its path goes around the trunk, and no point on the path lies inside a solid collider

### Requirement: Conservatory jumps and checkpoints restore the encounter
Each Conservatory debug jump and checkpoint SHALL restore its encounter state, door locks, fire state and the Stalker's
visibility. The jumps are `conservatory`, `conservatory_lift`, `conservatory_stealth` and `conservatory_clear`.

#### Scenario: Restoring to before the climb
- **WHEN** the player lands at `cp_conservatory_entry` by checkpoint or jump
- **THEN** the encounter is in `breather`, the Stalker is hidden, the tank fire is out, and `D_C01_B01` is locked

#### Scenario: Restoring to after the blast
- **WHEN** the player lands at `cp_conservatory_clear` by checkpoint or jump
- **THEN** the encounter is `cleared`, the tank is scorched and burning down, the Stalker is hidden, and `D_C01_B01` is unlocked
