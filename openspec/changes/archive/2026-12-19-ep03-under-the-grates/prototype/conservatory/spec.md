## ADDED Requirements

### Requirement: One short garden walk

The Conservatory SHALL give Okafor and Giles one continuous path from the inner lock to a bench clearing within sight of the lift and service shutter. The surrounding forest SHALL remain scenery.

#### Scenario: Walking into the sun
- **WHEN** the player walks with Giles from `stairwell_top` in the browser
- **THEN** warm light, a jacket on a bench, dense planting, overhead fish and black water beyond the glass frame the walk

#### Scenario: Staying on the path
- **WHEN** connectivity is checked after separation
- **THEN** a clear route connects the bench to the descent without a shortcut to Signals or Giles's gallery

### Requirement: The lift breach separates the pair in darkness

At Deck 9 the forced doors SHALL cut the grow lights and drive Giles behind the shutter. The arrival SHALL remain unseen and free of creature vocalisations. The descent SHALL open automatically.

#### Scenario: The last light
- **WHEN** the doors give way in the `conservatory_lift` browser check after both hails
- **THEN** foliage moves, the lights fail, Giles clears the closing shutter on foot and signals quiet through the lit pane before Okafor silences his radio
- **AND** emergency light picks out the way down without a manual switch

#### Scenario: Interrupting separation
- **WHEN** the player skips separation or loads a checkpoint mid-scene
- **THEN** a skip settles the dark separated state once and a load restores only the requested state
- **AND** no late cue, input lock or automatic catch survives

## MODIFIED Requirements

### Requirement: Equalise the Deck 9 pressure lock together
After the collapse, Okafor and Giles SHALL cross `S02_vestibule` using two interlocked doors. Giles SHALL take the
manifold and Okafor SHALL use the amber EQUALISE switch. Pressure equalisation belongs to this entry alone.
The lift breach cuts the grow lights and the tank has its own valve and breaker.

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

### Requirement: The lift stands shut until it is forced
`LIFT 01`'s doors SHALL stand shut in the dome wall, in view of the bench path, until the Stalker forces
them. The shaft behind them SHALL be dark.

#### Scenario: The lift is shut before the climb
- **WHEN** the player walks up to the lift during the breather
- **THEN** its doors are closed and block the way, and neither the sea nor a lit room shows past them

### Requirement: Conservatory jumps and checkpoints restore the encounter

The dome, descent and escape checkpoints SHALL restore the right objective, radio, Giles, doors, light, pumps, fire and passage on restart, old save, title load or jump. Existing jump names SHALL remain usable. Neither a stale player position nor a pending scene SHALL bypass progression or replay a completed separation.

#### Scenario: Restoring to before the climb
- **WHEN** `conservatory` or `cp_conservatory_entry` loads
- **THEN** the pressure cycle is complete, Giles is present, the lift closed, grow lights on, radio available and hunter hidden
- **AND** `conservatory_lift` starts at the climb and retries at entry

#### Scenario: Restoring to a stealth step
- **WHEN** `conservatory_stealth`, `conservatory_dark` or `conservatory_tank` or the corresponding checkpoint loads
- **THEN** the player starts at the dark shutter, stair head or lower tank with closed valve respectively, separated, radio off and clear of immediate contact
- **AND** the descent is available without grow control and no hunter or obsolete objective is active

#### Scenario: Restoring to after the blast
- **WHEN** `conservatory_clear` or `cp_conservatory_clear` loads
- **THEN** the player is at the lower escape route with the blast complete, garden dark, passage complete and reunion still ahead

### Requirement: The dome's light has depth
With the grow lights on, one lamp SHALL carry the dome's light from off its centre. Where the quality tier has shadow
lights, trees, plants, benches and people SHALL cast its shadows on the floor, and in the blackout the emergency spots'
shadows. On every tier the ground under trees and plants SHALL be shaded, with or without a shadow light.

#### Scenario: Switching the lamp circuits
- **WHEN** the lift fails or a checkpoint restores the room
- **THEN** the grow lamps, shafts and reflections follow the circuit together
- **AND** the lift fault beacon and the exterior survey lights remain visible in the blackout

#### Scenario: Shadows on Medium and High
- **WHEN** the player walks the centre path with the grow lights on
- **THEN** tree shadows fall across the paving, benches and ferns shadow the ground beside them, and trunks have a lit and a dark side (browser check: `?jump=conservatory`)

#### Scenario: Depth on Low
- **WHEN** the same walk is made on Low, which has no shadow lights
- **THEN** the ground is dappled under the crowns and dark round every plant's foot

### Requirement: The stealth gives the player one task at a time

The solo route SHALL give one concise required objective at a time, with a world landmark and a marker respecting the marker setting. The order SHALL be descent, passage under the grates, service escape, oxygen valve, breaker and escape. No timed speech or optional machine SHALL be needed.

#### Scenario: The steps run in order
- **WHEN** the player completes a step
- **THEN** only its successor becomes required, completed controls cease responding and its marker clears

#### Scenario: Out of order
- **WHEN** the player attempts the service exit before release or the breaker before the valve
- **THEN** the route does not advance

#### Scenario: A stuck player is helped
- **WHEN** the player lingers with markers off in `conservatory_dark` or `rootworks`
- **THEN** the objective remains available and the next landmark is identifiable by shape and lighting without a spoken reminder (browser check)

### Requirement: The dome's doors are clean

The south lock and service shutter SHALL have clean, fitted frames and leaves on the dome side. Their other faces SHALL match the adjoining spaces.

#### Scenario: Looking at the north door
- **WHEN** the player inspects the working thresholds from `conservatory_stealth`
- **THEN** clean surrounds mark the usable interfaces without stretched textures (browser check)

### Requirement: Okafor switches off his radio

After Giles signals silence, Okafor SHALL raise the existing station radio into view, let its green volume bars fall to one and then zero, switch off the display and lower it. No hand manipulation, spoken explanation, input prompt or separate screen overlay SHALL be required. His handheld SHALL stay silent through the solo route.

#### Scenario: The final click
- **WHEN** the player watches the shutter scene from `conservatory_lift`
- **THEN** the display reads at a steady height, the level drops, the last click leaves a blank screen before the radio lowers and the garden stays in view (browser check against plate 02)

#### Scenario: Interrupted prop shot
- **WHEN** the scene is skipped or interrupted by reset, death or load
- **THEN** the prop and camera hold clear, no delayed click or input lock survives, and only a completed or skipped separation opens the silent route

### Requirement: Giles stays beyond the shutter

From separation until the escape airlock Giles SHALL take the service gallery, remain unavailable as a follower or target, and make progress independently. Neither character SHALL speak during the solo crossing. It SHALL have no companion cues, radio chatter, directional threat indicator or continuous hunt score. Environmental sound and legible physical reactions SHALL convey danger.

#### Scenario: Alone after a warning
- **WHEN** the player waits after Giles's silent warning and changes objectives in `conservatory_stealth` or `rootworks`
- **THEN** no companion or hint appears or speaks, and overhead impacts, breathing and nearby equipment remain distinguishable (browser check)

#### Scenario: Help from elsewhere
- **WHEN** Okafor reaches the escape approach from `rootworks_filter`
- **THEN** a dead panel comes alive and a latch releases without a call or a wait for Giles to navigate (browser check)

## REMOVED Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
**Reason**: The open perimeter and nursery spread action across the dome.

**Migration**: Keep ocean scenery around the short garden path.

### Requirement: Accidental bright-light walk-past blindness reveal
**Reason**: The walk-past exposes the creature.

**Migration**: Use the blackout and shutter signal.

### Requirement: Footstep loudness depends on the floor surface
**Reason**: There is no roaming listener here.

**Migration**: Keep surface sounds as feedback only.

### Requirement: The Stalker moves around obstacles in the dome
**Reason**: No creature crosses the garden floor.

**Migration**: Stage its arrival at the lift.

### Requirement: Cutting the grow lights leaves two emergency spotlights
**Reason**: Manual switching conflicts with the breach.

**Migration**: Light the shutter and descent automatically.

### Requirement: The Stalker can be made out in the dark
**Reason**: The arrival stays out of view.

**Migration**: Show its weight on the surroundings.

### Requirement: The Stalker warns before it charges
**Reason**: Ordinary footsteps no longer cause charges.

**Migration**: Only the final panel run can catch Tomas.

### Requirement: The Stalker remembers where it heard the player
**Reason**: This crossing has no pursuit memory.

**Migration**: Play each disturbance once per traversal.

### Requirement: The blackout draws the Stalker to the console
**Reason**: The console lure is gone.

**Migration**: Use the scripted pipe burst below.

### Requirement: The Stalker's hearing follows the difficulty
**Reason**: The crossing does not simulate hearing.

**Migration**: Allow crouched escape on every difficulty.

### Requirement: The Stalker and Giles move on their feet
**Reason**: There is no visible patrol or charge.

**Migration**: Keep Giles on foot to the shutter and at reunion.

### Requirement: Short local routes keep crossings contested
**Reason**: The passage replaces patrol crossings.

**Migration**: Use the mandatory low route and single hazard.
