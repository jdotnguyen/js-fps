## ADDED Requirements

### Requirement: Disturbances follow progress beneath the grates

A pipe burst and a loose fitting SHALL draw two separate, harmless responses in that order. Only a brief glimpse of fingers through the bars SHALL be visible. The player SHALL retain movement and look control throughout. The passage SHALL have no roaming hunt or creature vocalisations.

#### Scenario: Watching from the pipes
- **WHEN** the player approaches from `rootworks` in the browser and shelters under the pipes
- **THEN** machinery winds down, dust falls as weight passes overhead and a burst joint draws two blows to the empty bay ahead
- **AND** its grate lifts away, leaving a shaft of light and falling water visible from the crouched approach even with audio muted

#### Scenario: The clink
- **WHEN** the player continues under the next grating from `rootworks` in the browser
- **THEN** a fitting rings once, the light above disappears, the grate takes weight and a few fingers curl through a gap and withdraw before light returns
- **AND** looking back or using the flashlight never reveals a head or body

#### Scenario: Waiting, reversing or hurrying
- **WHEN** the player stops, crosses a trigger twice or traverses several trigger boundaries in one update
- **THEN** progress cannot repeat or reorder a disturbance, cause a catch before the escape, or require looking at an effect to advance

### Requirement: The last crossing is the only escape hazard

The final approach SHALL trigger a noisy remote unlock. The escape deadline SHALL start only with an open way out and player control. Reaching safety by the last impact SHALL win. A player still inside after the deadline SHALL be caught once and retry before the trigger.

#### Scenario: Reading the escape
- **WHEN** the player advances from `rootworks_filter` with audio muted and reduced effects in the browser
- **THEN** the lit exit opens and successive grates lift from behind
- **AND** normal crouching with time to react suffices on Story, Standard and Survival without jumping or sprinting
- **AND** the door closes after safe passage and dents under the last blow

#### Scenario: Pausing at the threshold
- **WHEN** the player pauses during escape and reaches safety on the same update as the last impact after resuming
- **THEN** paused time does not count, the escape succeeds and no subsequent catch can occur

#### Scenario: Missing the exit
- **WHEN** Tomas remains inside past the last impact
- **THEN** the catch cannot repeat, the tank checkpoint is not granted and retry starts with the escape unarmed

## MODIFIED Requirements

### Requirement: A continuous descent below the roots

The player SHALL descend on foot after the lift blackout, cross a walkable maintenance level beneath the nursery and ascend to the reunion airlock. The only through route SHALL require ordinary crouch beneath the grates. Neither service gallery nor upper perimeter SHALL bypass it.

#### Scenario: Taking either route
- **WHEN** Okafor attempts either the former standing bypass or the trench
- **THEN** the bypass is closed and only the trench connects to the oxygen room under fixed low cover without jumping, going prone or standing beneath a removed panel
- **AND** the escape stairs remain sealed until the blast

#### Scenario: Looking back from the stairs
- **WHEN** the player descends from `conservatory_dark` and turns back
- **THEN** emergency light catches the yellow rail, falling water and roots above the pipework, with movement audible overhead and the cold pump aisle below (browser check)

### Requirement: Opening the oxygen valve commits the player to a crossing

The valve SHALL draw the unseen creature to the vessel behind a frosted partition. The player SHALL be able to cross to the protected breaker. The first impact on the vessel SHALL give a persistent signal that the breaker is ready.

#### Scenario: Crossing too loudly
- **WHEN** the player runs across metal or waits in cover after opening the valve
- **THEN** footsteps cannot divert the attack, the purge proceeds once and the breaker remains usable after the impact until success

#### Scenario: Reaching cover
- **WHEN** the player opens the valve from `conservatory_tank` and looks towards the partition
- **THEN** a diffuse shadow moves behind the frost and the green vessel, crossing, protected lever and readiness light are identifiable even when muted (browser check)

### Requirement: The breaker opens the escape route once

Only a throw after the impact on the open vessel SHALL cause the blast. The player at the protected lever SHALL be safe from the blast. The apparent fall SHALL remain behind the partition. The fire SHALL remain local, the grow lights off and the escape stairs open.

#### Scenario: Early or repeated throw
- **WHEN** the lever is tried before opening the valve, before the impact, or again after success
- **THEN** no extra blast, unlock or save occurs and an early attempt does not prevent later success

#### Scenario: Apparent death
- **WHEN** the player finishes from `conservatory_tank` with physics on or off
- **THEN** the flash silhouettes a falling shape behind frost, with no clear creature or corpse visible on the walk to the airlock (browser check)
- **AND** no live hunter follows into Signals

### Requirement: Safe restarts below the garden

The `rootworks` and `rootworks_filter` starts SHALL restore a standing entrance before pump shutdown and a standing recess after the fingers withdraw but before the escape respectively. Death and load SHALL return to the latest reached checkpoint with the correct pump sound, panel positions, doors and task, Giles absent and the radio off.

#### Scenario: Second attempt
- **WHEN** the player dies after the valve opens or loads the tank checkpoint
- **THEN** the valve is shut, the fire cold, the service door closed behind the player, the pumps silent and the lever unable to finish the encounter

#### Scenario: Returning after the blast
- **WHEN** the player restores `cp_conservatory_clear`
- **THEN** the fire remains behind the screen, the stairs stay open and only the reunion lies ahead before Signals

#### Scenario: Interrupted escape
- **WHEN** a save, reset or jump interrupts a disturbance, escape or purge
- **THEN** only the requested checkpoint state remains, with no delayed catch, sound, hand, motion, blast or duplicate checkpoint

## REMOVED Requirements

### Requirement: One hunter follows through connected spaces
**Reason**: The passage has no simulated pursuer.

**Migration**: Use local disturbances and the final escape deadline.

### Requirement: The pumps mask movement only while running
**Reason**: No hearing radius is evaluated.

**Migration**: Retain pump shutdown as a cue before the pipe burst.

### Requirement: The low route provides concealment and a way out
**Reason**: The optional filter investigation allowed the player to bypass the scene.

**Migration**: Use the compulsory trench, with cover before the escape.
