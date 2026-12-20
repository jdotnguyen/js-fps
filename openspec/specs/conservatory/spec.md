# conservatory Specification

## Purpose
Defines the safe garden crossing on Deck 9 in Episode 3. Okafor and Giles equalise the pressure lock together, can pause at the bench for two radio calls, and follow the north ramp directly to the Signals airlock.

## Requirements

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

### Requirement: Episode 3 gallery records the Conservatory approach
The Episode 3 concept gallery SHALL include The Pressure Lock, Welcome to the Conservatory and A Garden in the Deep
with local artwork, an accessible description and a caption for each.

#### Scenario: Inspecting the dome painting
- **WHEN** the player selects A Garden in the Deep
- **THEN** the gallery displays `assets/episodes/ep03/concept-art/conservatory-deep-ocean.png` with the suspended lamps, bench, overhead fish and ocean described in the gallery entry

### Requirement: Foliage within reach of the camera dissolves
Leaves and fronds of the scattered foliage SHALL dissolve with a fine screen pattern between about 0.8 m and 0.3 m from
the camera, and SHALL NOT be drawn nearer than that, so a plant the player brushes past never fills the view. Their
shadows SHALL be unchanged.

#### Scenario: Pushing through ferns
- **WHEN** the player walks a forest path in the conservatory with fern fronds overhanging it
- **THEN** fronds thin out as they pass the camera instead of filling the screen, and the fern's shadow on the path stays whole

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

#### Scenario: Loading without leaving the entrance
- **WHEN** the player loads the Conservatory entry autosave while still standing inside the entrance trigger in the `conservatory` browser check
- **THEN** Giles starts the walk once, the follow objective is active and the Skybridge Airlock is unlocked without first having to leave and return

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

### Requirement: Garden paths and furniture fit the clearing

The stone walks SHALL join the circular clearing continuously. The planting, seating, café and potting shed SHALL leave the paths usable and show contact with their supporting surfaces.

#### Scenario: Following the side walks
- **WHEN** Tomas walks into the circle from either side in the `conservatory` browser check
- **THEN** paving meets the circle without a strip of exposed soil
- **AND** light filters through spreading branches over the path while moss, exposed roots and flower beds stay clear of his route

#### Scenario: Visiting the café and shed
- **WHEN** Tomas inspects the terrace and workbench at walking height in the `conservatory` browser check
- **THEN** café chairs face their tables, benches open onto usable standing space and the trowel and watering can rest on the worktop
- **AND** furniture and tools cast shadows on the surfaces beneath them

#### Scenario: Viewing the garden studies
- **WHEN** the player opens The Window Bench, The Potting Shed or The Café Terrace in the Episode 3 title gallery browser check
- **THEN** each study has its own preview, full image, caption and accessible description, including earlier ideas that no longer appear in the playable garden

### Requirement: Giles makes both calls from the bench

Giles SHALL turn and sit on the bench before drawing his radio. He SHALL hold it at his mouth for both unanswered calls and put it away before rising. The player SHALL retain control throughout.

#### Scenario: Watching Giles sit and stand
- **WHEN** Tomas stays near the bench for the full exchange in the `stairwell_top` browser check
- **THEN** Giles faces out into the clearing, steps back, braces and settles on the seat with both soles on the paving
- **AND** he shifts his weight forward and stands before walking away

#### Scenario: Hearing the two hails
- **WHEN** Giles calls Heins and then tries Jay and Heins in the `conservatory` browser check
- **THEN** one handset follows his hand from his belt to his mouth and stays raised through the second hail
- **AND** static follows each unanswered hail through the handset
- **AND** Tomas and Giles speak locally after the radio comes down, with Giles using “she” for Heins in both audio and subtitles

#### Scenario: Following the HUD through the garden
- **WHEN** Tomas stays until the exchange ends
- **THEN** `obj_cons_follow` gives way to `obj_cons_exit` at the north door without a second active garden objective
- **AND** entering the airlock clears the garden target even if Tomas left before the first call

#### Scenario: Interrupting the exchange
- **WHEN** Tomas walks ahead during a hail or restores a checkpoint while Giles is seated in the `conservatory` browser check
- **THEN** no abandoned handset, seat shadow or delayed hail remains after departure or restore
- **AND** Giles can follow Tomas without completing the remaining lines

### Requirement: Both episodes share Giles's unanswered hails

Episodes 3 and 4 SHALL use the same words and voice recordings for both Conservatory hails. Giles speaks locally beside Tomas. The listener in the Upper Deck hears those same calls over the radio.

#### Scenario: Checking the two ends of the transmission
- **WHEN** the Episode 3 and Episode 4 dialogue entries are resolved
- **THEN** `cons_giles_hail_01` and `ud_giles_01` match in text and audio path, as do `cons_giles_hail_02` and `ud_giles_02`
- **AND** both Episode 3 entries use the local channel and both Episode 4 entries use the radio channel
