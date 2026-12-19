## MODIFIED Requirements

### Requirement: Continuous Deck 9 path from The Conservatory through the Skybridge to the Relay Dome

The Conservatory north ramp SHALL meet the existing Deck 9 door to `B01_entry`. A continuous walkable route at 32 m SHALL lead through Signals and the powered bridge to the gallery. Giles SHALL open the gallery door. The sealed booth SHALL have distinct observation and ocean panes.

#### Scenario: Walking from the Conservatory exit to the Relay Gallery
- **WHEN** the garden crossing, Signals transfer and gallery release have each completed
- **THEN** Okafor, Giles and Mina can reach the gallery from the powered wing through `B01_skybridge` and `D_B01_H01` without snagging
- **AND** ocean and relay glazing remain visible on the crossing (browser check from `skybridge`)

#### Scenario: The bridge before the power is back
- **WHEN** the player leaves the north airlock
- **THEN** the way ahead points through Signals and the bridge cannot be entered before completing the dark crossing

#### Scenario: Observation booth stays sealed from the gallery
- **WHEN** the player approaches the partition at `relay_climax`
- **THEN** both Hale and the separate ocean window remain legible and the partition blocks entry into the booth (browser check)

### Requirement: Episode 3 readable terminals and logs
Episode 3 SHALL ship fresh readable documents in `src/data/episodes/ep03/documents.json` placed along `B01_skybridge` and `H01_relay_gallery`, including a `kind: "map"` Skybridge/Relay structural schematic screen showing the direct Conservatory passage to Signals and terminal/paper logs covering Hale's booth override and Okafor's `"approved, pending"` Lab B history. Every document prop SHALL reference a valid unique document id across all episodes and emit `document:read` on dismissal.

#### Scenario: Document contracts stay valid
- **WHEN** the content and document tests validate Episode 3's documents and level props
- **THEN** every `document` prop in `stairwell` resolves to an existing unique document id in `src/data/episodes/ep03/documents.json`

#### Scenario: Reading the Skybridge schematic terminal
- **WHEN** the player activates the mid-bridge CRT schematic screen during browser playtest jump `?jump=skybridge`
- **THEN** the game pauses and shows the dark terminal map view with aligned schematic lines, without a Rootworks route, and pressing `E` or `Esc` resumes play cleanly

### Requirement: Story cues follow delivery

The confrontation and ending SHALL advance on completion of their respective dialogue beats, including the subtitle presentation when voice playback is unavailable.

#### Scenario: Halcyon revelation precedes the breach

- **WHEN** the opening exchange is underway
- **THEN** the unseen duct threat breaches the booth only after Okafor finishes the Halcyon line, and Hale's panic can be heard and read before the flood overtakes him. Review delivery at `?jump=relay_climax`.

#### Scenario: Restoring while speech is pending

- **WHEN** a checkpoint restore or level reset occurs during a dialogue beat
- **THEN** completion of the earlier beat cannot advance the restored scene or replay its breach or credits.

### Requirement: The player can distinguish the two pressure boundaries

The gallery SHALL give the player a continuous view of the failing ocean pane behind Hale and the intact observation pane that contains the water.

#### Scenario: Witnessing the pressure loss from the gallery

- **WHEN** the hidden threat strikes at `?jump=relay_climax`
- **THEN** the player can follow the impacts from the vent to the exterior pane without seeing the attacker, see water cross the occupied booth and rise past recognizable fixtures at the partition, and see the local interlock release on the dry gallery side.

#### Scenario: Fractures remain on the struck pane

- **WHEN** the strikes open the impact star behind Hale in the relay_climax browser check
- **THEN** the star grows only on that ocean pane, disappears on breach, and stays absent on both an intact reset and a flooded restore. The brass lamp goes dark as the rising water reaches it.

### Requirement: Something passes overhead towards Hale
Part way through the conversation the same unseen threat drawn to the Signals telephone SHALL be heard dragging through the duct over the bridge, from
the Signals end towards the gallery. The three SHALL fall silent until it has passed. A buckled, open vent without scorch marks SHALL be found by
the gallery door whether or not the conversation is skipped. The attacker SHALL stay concealed.

#### Scenario: Listening to it pass
- **WHEN** the dragging starts with the player in the middle of the bridge
- **THEN** the scrape heard at the telephone comes from behind, passes overhead and goes on towards the gallery, with dust falling under it (browser check: `?jump=skybridge`)

#### Scenario: A player who skips
- **WHEN** the conversation is skipped before the dragging starts from `skybridge` (browser check)
- **THEN** the bent, unburned vent is there to be found by the door

## ADDED Requirements

### Requirement: August accompanies Tomas into the Signals airlock

Crossing the north exit SHALL bring Giles and Okafor together into B01 without a separation, knock sequence, question about a kill or second pressure cycle. Live entry SHALL record the airlock checkpoint once and direct the player through Signals.

#### Scenario: Going straight to the door
- **WHEN** Tomas walks past the bench from `conservatory` to the north door (browser check)
- **THEN** August follows on foot without disappearing into a service passage or getting trapped behind a door

#### Scenario: Resuming at the airlock
- **WHEN** `cp_skybridge_airlock` loads
- **THEN** both men are clear of the door with one Signals objective and no pending garden action or duplicate save

### Requirement: The unseen duct threat breaches Hale's booth

Entering `H01_relay_gallery` SHALL trigger the confrontation with Hale in sealed `H02_hale_booth`. After the Halcyon denial, the unseen threat from Signals SHALL breach the vent and shatter the exterior ocean window. The flood SHALL kill Hale behind intact observation glass and release the console through the flood interlock. The stairwell Stalker SHALL remain dead on 4B.

#### Scenario: State machine gates the Relay Console until the breach completes
- **WHEN** the confrontation begins
- **THEN** the console stays locked until the flood trips the interlock, the booth fills to its ceiling and the gallery stays dry

#### Scenario: Visual and audio climax behind the observation glass
- **WHEN** the player triggers `relay_climax` (browser check)
- **THEN** the familiar overhead scrape and deformed vent lead into Hale's panic, Mina answers before the flood and the ocean window breaks without a visible creature, burned silhouette or return of the stairwell pursuer
- **AND** the water settles behind the intact partition

#### Scenario: Checkpoint restore and reset cleanliness
- **WHEN** the player reloads `cp_skybridge_entry`, `cp_relay_gallery` or `cp_relay_post_flood`, resets or leaves the level
- **THEN** Hale, the vent, cracks, flood, interlock and buoy match the requested stage and no abandoned cue, listener or mesh survives disposal

## REMOVED Requirements

### Requirement: Director Hale confrontation and charred Stalker booth breach climax
**Reason**: The stairwell Stalker dies in the fall.

**Migration**: Use The unseen duct threat breaches Hale's booth.

### Requirement: Reunion at the head of the Rootworks stairs
**Reason**: Both men cross the garden together.

**Migration**: Use August accompanies Tomas into the Signals airlock.
