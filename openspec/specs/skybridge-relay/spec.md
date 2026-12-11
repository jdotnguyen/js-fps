# skybridge-relay Specification

## Purpose
Defines Episode 3's final stretch north of The Conservatory on Deck 9 (`y = 32 m`): the Ocean Glass Skybridge (`B01_skybridge`), the Surface Relay Gallery (`H01_relay_gallery`), Director Hale's sealed booth (`H02_hale_booth`), the charred Stalker ocean-window breach and booth flooding climax, Episode 3 readable documents, and the stranded Relay Dome ending handoff.

## Requirements

### Requirement: Continuous Deck 9 path from The Conservatory through the Skybridge to the Relay Dome
The Episode 3 `stairwell` level SHALL connect `C01_conservatory` straight north through `D_C01_B01`, `B01_entry`, `B01_skybridge`, and `D_B01_H01` into `H01_relay_gallery` on Deck 9 (`y = 32 m`) with clear walkable collision, nav connectivity, and exterior ocean glazing. `H02_hale_booth` SHALL sit directly adjacent to `H01_relay_gallery` across an intact observation glass wall with exterior ocean glazing behind Director Hale.

#### Scenario: Walking from the Conservatory exit to the Relay Gallery
- **WHEN** `D_C01_B01` is unlocked and the player walks north from `C01_conservatory` through `B01_entry` and `B01_skybridge` into `H01_relay_gallery`
- **THEN** every doorway and bridge span has clear walkable collision on Deck 9 (`y = 32 m`) with no invisible snags and the exterior abyssal ocean is visible outside the Skybridge and Relay glazing (verified by unit reachability/level contract checks and browser playtest jump `?jump=skybridge`)

#### Scenario: Observation booth stays sealed from the gallery
- **WHEN** the player approaches the observation glass between `H01_relay_gallery` and `H02_hale_booth`
- **THEN** Director Hale and the exterior ocean window behind him are clearly visible through the glass, while the player cannot cross into `H02_hale_booth` (verified by browser playtest jump `?jump=relay_climax`)

### Requirement: Director Hale confrontation and charred Stalker booth breach climax
Entering `H01_relay_gallery` SHALL trigger the confrontation with Director Hale inside sealed `H02_hale_booth`, keeping the Relay Console locked until the flood interlock trips. Once Hale's cold defense fractures over Topside's *Halcyon* abandonment, the charred, wounded Stalker SHALL breach `H02_hale_booth`, shatter its exterior ocean window, and flood `H02_hale_booth` behind the intact observation glass, killing both and unlocking the Relay Console.

#### Scenario: State machine gates the Relay Console until the breach completes
- **WHEN** the encounter enters the confrontation phase before `H02_hale_booth` floods
- **THEN** the Surface Relay Console interaction stays locked; once the breach floods `H02_hale_booth` and trips the flood interlock, the Relay Console unlocks and `H02_hale_booth`'s standing water rises to its flooded ceiling level while `H01_relay_gallery` stays dry

#### Scenario: Visual and audio climax behind the observation glass
- **WHEN** the player triggers the confrontation in `H01_relay_gallery` via browser playtest jump `?jump=relay_climax`
- **THEN** Hale delivers his lines behind the glass, the visibly charred, limping Stalker slams and shatters the exterior ocean pane, turbulent water fills `H02_hale_booth` against the intact observation glass, and the room settles into eerie post-flood stillness

#### Scenario: Checkpoint restore and reset cleanliness
- **WHEN** the player reloads a checkpoint at `cp_skybridge_entry`, `cp_relay_gallery`, or `cp_relay_post_flood`, or triggers a level reset
- **THEN** Hale, the charred Stalker, `H02_hale_booth`'s window crack state, `H02_hale_booth`'s water level, the flood interlock, and the distress buoy restore cleanly to the exact state for that checkpoint with no leaked listeners or orphaned meshes on dispose

### Requirement: Episode 3 readable terminals and logs
Episode 3 SHALL ship fresh readable documents in `src/data/episodes/ep03/documents.json` placed along `B01_skybridge` and `H01_relay_gallery`, including a `kind: "map"` Skybridge/Relay structural schematic screen and terminal/paper logs covering Hale's booth override and Okafor's `"approved, pending"` Lab B history. Every document prop SHALL reference a valid unique document id across all episodes and emit `document:read` on dismissal.

#### Scenario: Document contracts stay valid
- **WHEN** the content and document tests validate Episode 3's documents and level props
- **THEN** every `document` prop in `stairwell` resolves to an existing unique document id in `src/data/episodes/ep03/documents.json`

#### Scenario: Reading the Skybridge schematic terminal
- **WHEN** the player activates the mid-bridge CRT schematic screen during browser playtest jump `?jump=skybridge`
- **THEN** the game pauses and shows the dark terminal map view with aligned schematic lines, and pressing `E` or `Esc` resumes play cleanly

### Requirement: Surface Relay flush, buoy launch, and stranded Episode 3 ending
Solving the Surface Relay Signal Lock terminal in `H01_relay_gallery` SHALL drop Tokyo's `1.9 s` hold, flush all 7 queued distress packets, launch an ascending exterior distress buoy visible outside the Relay Dome glazing, play the closing surface static and Giles/Okafor dialogue, mark Episode 3 complete, and hand off directly into Episode 3's ambient-only credits without a vehicle transition.

#### Scenario: Completing the relay flush ends Episode 3 cleanly
- **WHEN** the player completes the Signal Lock terminal after `H02_hale_booth` floods
- **THEN** the 7 queued distress packets are marked transmitted, the exterior distress buoy ascends outside the dome glass, the closing dialogue plays, Episode 3 ends cleanly into its ambient-only credits, and `ep03/episode.json` is playable from the Episode Select screen (verified by state-machine unit test and browser playtest jump `?jump=relay_climax`)

### Requirement: The Skybridge airlock carries the player from the warm dome to the cold bridge
`B01_entry` SHALL be an airlock between the Conservatory and the Skybridge. Its dome side SHALL read warm and its bridge
side cold. Entering it after the tank blast SHALL save a checkpoint. Giles SHALL voice the doubt that the Stalker is
really dead.

#### Scenario: Walking through the airlock
- **WHEN** the player walks from the cleared Conservatory through `D_C01_B01` into `B01_entry`
- **THEN** the light and sound shift from the dome's warmth to the Skybridge's cold blue, a checkpoint is saved, and Giles questions whether the Stalker is dead (browser check: `?jump=conservatory_clear`, walking north)

#### Scenario: The rooms north of the dome stay connected
- **WHEN** the level is built with the 60 m dome
- **THEN** `D_C01_B01`, `B01_entry`, `B01_skybridge`, `D_B01_H01`, `H01_relay_gallery` and `H02_hale_booth` adjoin without gaps or overlaps, and the relay climax's staging positions lie inside their rooms
