# Spec Delta

## MODIFIED Requirements

### Requirement: Continuous Deck 9 path from The Conservatory through the Skybridge to the Relay Dome
The Episode 3 `stairwell` level SHALL connect `C01_conservatory` straight north through `D_C01_B01`, `B01_entry`, `B01_skybridge`, and `D_B01_H01` into `H01_relay_gallery` on Deck 9 (`y = 32 m`) with clear walkable collision, nav connectivity, and exterior ocean glazing. A door between `B01_entry` and `B01_skybridge` SHALL stay locked until the Signals wing's power is restored, and `D_B01_H01` SHALL stay locked until Giles has opened it. `H02_hale_booth` SHALL sit directly adjacent to `H01_relay_gallery` across an intact observation glass wall with exterior ocean glazing behind Director Hale.

#### Scenario: Walking from the Conservatory exit to the Relay Gallery
- **WHEN** `D_C01_B01` is unlocked, the Signals wing's power is restored, Giles has opened `D_B01_H01`, and the player walks north from `C01_conservatory` through `B01_entry` and `B01_skybridge` into `H01_relay_gallery`
- **THEN** every doorway and bridge span has clear walkable collision on Deck 9 (`y = 32 m`) with no invisible snags and the exterior abyssal ocean is visible outside the Skybridge and Relay glazing (verified by unit reachability/level contract checks and browser playtest jump `?jump=skybridge`)

#### Scenario: The bridge before the power is back
- **WHEN** the player enters `B01_entry` from the cleared Conservatory and goes straight to the bridge door
- **THEN** the door is locked and the objective points into the Signals wing

#### Scenario: Observation booth stays sealed from the gallery
- **WHEN** the player approaches the observation glass between `H01_relay_gallery` and `H02_hale_booth`
- **THEN** Director Hale and the exterior ocean window behind him are clearly visible through the glass, while the player cannot cross into `H02_hale_booth` (verified by browser playtest jump `?jump=relay_climax`)

### Requirement: They talk while Giles opens Hale's door
At the far end of the bridge Giles SHALL work on the gallery door while he, Okafor and Mina talk for about 75 to 90
seconds. The player SHALL be free to walk and look around. Okafor SHALL tell of the welder he passed over on a rescue
flight, which no earlier scene in the game mentions.

#### Scenario: Walking about while they talk
- **WHEN** the player walks the length of the bridge during the conversation
- **THEN** they keep control, the conversation goes on, and the lines can be followed from either end (browser check: `?jump=skybridge`)

### Requirement: The conversation can be skipped to the door opening
The conversation SHALL be skippable with the hold-to-skip control. Skipping SHALL go to Giles opening the door, which
SHALL always be shown. Anything the player needs to know before meeting Hale SHALL also be given elsewhere.

#### Scenario: Skipping at once
- **WHEN** the player skips as the first line starts
- **THEN** the talk and anything overhead stop, the lock gives, Giles speaks one line, and the door opens

### Requirement: Hale's door always opens
However the conversation ends, and at the latest 150 s after it began, the gallery door SHALL unlock and a checkpoint SHALL
be saved. Restarting from that checkpoint or a later one SHALL NOT play the conversation again.

#### Scenario: The conversation is cut off
- **WHEN** the conversation ends early for any reason
- **THEN** Giles opens the door

#### Scenario: Loading after the door
- **WHEN** the player loads `cp_relay_door`
- **THEN** the door is unlocked, and Giles and Mina are by it with no conversation starting

### Requirement: Something passes overhead towards Hale
Part way through the conversation something slow and heavy SHALL be heard dragging through the duct over the bridge, from
the airlock towards the gallery. The three SHALL fall silent until it has passed. A scorched, open vent SHALL be found by
the gallery door whether or not the conversation is skipped. The Stalker SHALL NOT be seen.

#### Scenario: Listening to it pass
- **WHEN** the dragging starts with the player in the middle of the bridge
- **THEN** it comes from behind, passes overhead and goes on towards the gallery, with dust falling under it (browser check: `?jump=skybridge`)

#### Scenario: A player who skips
- **WHEN** the conversation is skipped before the dragging starts
- **THEN** the scorched vent is there to be found by the door

### Requirement: Mina answers Hale
Mina SHALL be in the gallery during Hale's scene, where he can see her. When he begs for the booth to be opened she SHALL
answer "I'm sorry, Director. All clearances are paused." before the flood takes him.

#### Scenario: Hale begs
- **WHEN** Hale asks for the booth to be opened
- **THEN** Mina's line is heard in full, Hale has seen her, and the flood follows (browser check: `?jump=relay_climax`)

### Requirement: Mina stays in the Relay Dome
In the ending Mina SHALL take a place at the station cameras with Giles, and Okafor SHALL hand her his notebook. She SHALL
be alive when the credits begin.

#### Scenario: The ending
- **WHEN** the seven calls are away and the closing conversation plays
- **THEN** Mina has time to sit at the cameras and start writing in Okafor's notebook before the credits begin (browser check: `?jump=relay_post_flood`)
