## MODIFIED Requirements

### Requirement: Equalise the Deck 9 pressure lock together
After the collapse, Okafor and Giles SHALL cross `S02_vestibule` using two interlocked doors. Giles SHALL take the
manifold and Okafor SHALL use the amber EQUALISE switch. Pressure equalisation belongs to this entry alone.
The north exit requires no second cycle.

#### Scenario: Waiting for the seal
- **WHEN** Okafor enters through `D_S01_S02` and Giles follows
- **THEN** `D_S02_C01` stays locked, Giles takes his place at the gauges, and the switch becomes usable only once the outer door shuts
- **AND** if Okafor backs out before the seal, the outer door stays open or reopens so the pair can enter together

#### Scenario: Operating the switch
- **WHEN** Okafor uses EQUALISE with the outer door sealed in the stairwell_top browser check
- **THEN** his hand presses the switch, Giles works the manifold, the pressure cycle sounds and the inner door opens once the cycle completes
- **AND** control returns after the press and the outer door stays locked

#### Scenario: Restoring either side of the lock
- **WHEN** a restart, load or debug jump interrupts entry
- **THEN** the press releases, hand targets clear and no pending cycle opens the wrong door
- **AND** `cp_stairwell_top` restores the outer door open, the inner door locked and Giles waiting to join
- **AND** entering the dome saves `cp_conservatory_entry`, which, like every later checkpoint, restores the outer door locked and the inner door open without replaying the cycle or moving Giles back

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
At Deck 9 (y = 32 m), `C01_conservatory` SHALL form a 60 m circular dome north of `S02_vestibule`. A raised,
railed perimeter walk SHALL frame a bench clearing and dense nursery. The centre path SHALL rise by a north ramp to the Signals airlock and the rim SHALL remain walkable. The walls SHALL be glass between solid waist panels and the cap band. An off-centre grow light and three
caged lamps above the approach SHALL light the garden throughout the visit.

#### Scenario: Stepping from the stairwell vestibule into the bright forest dome
- **WHEN** the lock opens `D_S02_C01` and the player walks from `S02_vestibule` into `C01_conservatory`
- **THEN** the player enters a brightly lit circular dome 60 m across with a perimeter walkway around a dense central forest, and the playable paths clear the canopy without snagging (browser check: `?jump=conservatory`)

#### Scenario: Looking into the garden from the lock
- **WHEN** the inner door opens onto the widened southern terrace in the `stairwell_top` browser check
- **THEN** a curving stone approach leads through the trees towards the benches and leaves a clear route for Giles and Okafor
- **AND** a blue work jacket rests on a bench clear of seats and foot traffic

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
- **THEN** no tree's roots reach a path, ramp or landing, no low limb passes the walkway's rail, and no crown passes the glass

#### Scenario: Machinery stands on a floor of its own
- **WHEN** the player inspects the former machinery approaches on a fresh `conservatory` walk (browser check)
- **THEN** the retired console and tank leave no raised orphan pad, blocked spur or hole in the garden floor

#### Scenario: North approach
- **WHEN** the player follows the centre path and walks back from the north door at conservatory (browser check)
- **THEN** the ramp meets the landing without exposed soil, clipping, floor holes, service partitions or a sealed stair enclosure

#### Scenario: Walking room between the trees
- **WHEN** the forest is built
- **THEN** every tree, bench and plant collider leaves a nav-connected route from the south entry to the clearing, the bench, the café, the shed, both sides of the perimeter and the north doorway for a 0.4 m radius agent

### Requirement: The dome's light has depth
With the grow lights on, one lamp SHALL carry the dome's light from off its centre. Where the quality tier has shadow
lights, trees, plants, benches and people SHALL cast its shadows on the floor. On every tier the ground under trees and plants SHALL be shaded, with or without a shadow light.

#### Scenario: Switching the lamp circuits
- **WHEN** the player walks through the former console area and exits north from `conservatory` (browser check)
- **THEN** no switch or exit trigger cuts the garden lights or activates a blackout

#### Scenario: Restoring daylight
- **WHEN** the player restores the garden from conservatory (browser check)
- **THEN** the gantry lamps, shafts, reflections, catwalk indicators and survey lights remain lit

#### Scenario: Shadows on Medium and High
- **WHEN** the player walks the centre path with the grow lights on
- **THEN** tree shadows fall across the paving, benches and ferns shadow the ground beside them, and trunks have a lit and a dark side (browser check: `?jump=conservatory`)

#### Scenario: Depth on Low
- **WHEN** the same walk is made at conservatory on Low (browser check), which has no shadow lights
- **THEN** the ground is dappled under the crowns and dark round every plant's foot

### Requirement: The dome's doors are clean

The south lock and north exit SHALL have clean, fitted frames and leaves on the dome side. Their other faces SHALL match the adjoining spaces.

#### Scenario: Looking at the north door
- **WHEN** the player inspects the working north exit and south lock from `conservatory`
- **THEN** clean surrounds mark the usable interfaces without stretched textures (browser check)

### Requirement: Conservatory jumps and checkpoints restore the encounter

Entry and exit saves SHALL restore the correct goal, Giles, doors, light and radio on restart, title load or jump. Existing jumps SHALL remain usable. A load SHALL discard obsolete positions, objectives and gardener prompts without overwriting the save.

#### Scenario: Restoring to before the climb
- **WHEN** `conservatory` or `cp_conservatory_entry` loads
- **THEN** the pressure cycle is complete, Giles is present, the lift closed, grow lights on, radio available and garden safe
- **AND** `conservatory_lift` remains a calm garden jump with retry at entry

#### Scenario: Restoring to a stealth step
- **WHEN** a former conservatory_stealth, conservatory_dark, rootworks, rootworks_filter or conservatory_tank jump or its corresponding checkpoint loads
- **THEN** both men stand in the Signals airlock with the approach objective active and the phone scare ahead

#### Scenario: Restoring to after the blast
- **WHEN** conservatory_clear or cp_conservatory_clear loads
- **THEN** the same safe airlock state applies without a blast, reunion, stale goals or pending garden dialogue

## ADDED Requirements

### Requirement: A quiet walk with August

The Conservatory SHALL remain a safe, freely explorable garden with birdsong, calm music and a closed lift. August SHALL lead Tomas to his bench. The north door SHALL be usable immediately, independently of conversation or exploration.

#### Scenario: Listening at the bench
- **WHEN** Tomas follows August from stairwell_top and stays for the conversation (browser check)
- **THEN** August's welcome leads into Tomas's forest observation without the roots or pruning line or an empty pause
- **AND** August settles at the bench, both unanswered hails and replies play, and the next marker points north without directions underground

#### Scenario: Exploring the garden
- **WHEN** Tomas visits the café and potting shed from conservatory and lingers (browser check)
- **THEN** the shed and tools remain, with no gardener, seated figure, interaction prompt, conversation or pump warning
- **AND** garden sound and daylight persist without a pursuit, blackout or machinery task

#### Scenario: Leaving early
- **WHEN** Tomas crosses the north exit before or during any bench or radio beat
- **THEN** pending garden actions, radio presentation and follow objective end, Giles accompanies him and progression continues without a speech completion or extra switch

## REMOVED Requirements

### Requirement: Accidental bright-light walk-past blindness reveal
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker reaches the dome by climbing the lift shaft
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The lift stands shut until it is forced
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: Nature speakers play until the first bang
**Reason**: Birdsong now lasts throughout the visit.

**Migration**: Use A quiet walk with August.

### Requirement: Footstep loudness depends on the floor surface
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker moves around obstacles in the dome
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The stealth gives the player one task at a time
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: Cutting the grow lights leaves two emergency spotlights
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker can be made out in the dark
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker warns before it charges
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker remembers where it heard the player
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The blackout draws the Stalker to the console
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker's hearing follows the difficulty
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: The Stalker and Giles move on their feet
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Keep Giles on the open garden route to the north door.

### Requirement: Okafor switches off his radio
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Retire the garden encounter behavior and restore the safe walk or airlock according to checkpoint.

### Requirement: Giles stays beyond the shutter
**Reason**: The pair leave together.

**Migration**: Keep Giles on the open garden route to the north door.

### Requirement: Short local routes keep crossings contested
**Reason**: The pursuer dies in the stairwell and the garden stays safe.

**Migration**: Keep Giles on the open garden route to the north door.
