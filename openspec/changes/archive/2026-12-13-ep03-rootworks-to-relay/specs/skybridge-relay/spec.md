# skybridge-relay

## ADDED Requirements

### Requirement: Reunion at the head of the Rootworks stairs

After the lower blast the player SHALL hear three knocks from beyond a sealed door. Giles SHALL arrive from the service side, recognise Okafor, close the barrier behind them and question the apparent kill. The airlock SHALL save their reunion once, face the route into Signals and prevent returning to an active hunt.

#### Scenario: Walking out
- **WHEN** the player climbs out from `conservatory_clear`
- **THEN** the impacts precede the first voice, Giles appears physically in the opening, and the brief exchange leads straight to Signals without another pressure cycle (browser check)

#### Scenario: Resuming together
- **WHEN** `cp_skybridge_airlock` loads
- **THEN** the pair are together on the safe side with the Signals objective active, no repeating knocks, no radio hold and no hunter or visible body behind them

## MODIFIED Requirements

### Requirement: Continuous Deck 9 path from The Conservatory through the Skybridge to the Relay Dome

The escape stairs SHALL meet Deck 9 at `B01_entry`. A continuous walkable route at 32 m SHALL lead through Signals and the powered bridge to the gallery. Giles SHALL open the gallery door. The sealed booth SHALL have distinct observation and ocean panes.

#### Scenario: Walking from the Conservatory exit to the Relay Gallery
- **WHEN** the escape, Signals transfer and gallery release have each completed
- **THEN** Okafor, Giles and Mina can reach the gallery from the powered wing through `B01_skybridge` and `D_B01_H01` without snagging
- **AND** ocean and relay glazing remain visible on the crossing (browser check from `skybridge`)

#### Scenario: The bridge before the power is back
- **WHEN** the player leaves the reunion airlock
- **THEN** the way ahead points through Signals and the bridge cannot be entered before completing the dark crossing

#### Scenario: Observation booth stays sealed from the gallery
- **WHEN** the player approaches the partition at `relay_climax`
- **THEN** both Hale and the separate ocean window remain legible and the partition blocks entry into the booth (browser check)

### Requirement: They talk while Giles opens Hale's door

The unskipped conversation between Giles, Okafor and Mina SHALL begin as they cross the bridge and finish while Giles opens the gallery. Okafor SHALL tell the story of the welder he passed over on a rescue flight here for the first time. The player SHALL keep movement and look control. The door SHALL have no additional minimum wait after delivery.

#### Scenario: Walking about while they talk
- **WHEN** the player walks either way from `skybridge` during the conversation
- **THEN** the voices remain intelligible, the overhead passage interrupts at a natural pause, and the door release follows the exchange without silent waiting (browser check)

#### Scenario: Arriving early
- **WHEN** the player outruns Giles to the door
- **THEN** the same conversation continues once with hold-to-skip still available and the door cannot strand the player

### Requirement: Something passes overhead towards Hale
Part way through the conversation something slow and heavy SHALL be heard dragging through the duct over the bridge, from
the Signals end towards the gallery. The three SHALL fall silent until it has passed. A scorched, open vent SHALL be found by
the gallery door whether or not the conversation is skipped. The Stalker SHALL NOT be seen.

#### Scenario: Listening to it pass
- **WHEN** the dragging starts with the player in the middle of the bridge
- **THEN** it comes from behind, passes overhead and goes on towards the gallery, with dust falling under it (browser check: `?jump=skybridge`)

#### Scenario: A player who skips
- **WHEN** the conversation is skipped before the dragging starts from `skybridge` (browser check)
- **THEN** the scorched vent is there to be found by the door

### Requirement: Mina answers Hale

Mina SHALL stand at the dry gallery intercom where Hale can see her. When he asks for release, he SHALL approach the intact partition and she SHALL answer "I'm sorry, Director. All clearances are paused." Her full reply SHALL precede the flood, including with speech playback unavailable.

#### Scenario: Hale begs
- **WHEN** Hale asks for the booth to be opened from `relay_climax`
- **THEN** Mina’s dressed arm and face, Hale’s pleading hand and the failing exterior pane are readable in depth, reversing the waiting-room view (browser check against plate 08)
- **AND** the flood waits for her reply to finish

#### Scenario: Restoring during the reply
- **WHEN** a player loads the gallery checkpoint or the post-flood checkpoint during Mina’s answer
- **THEN** no abandoned speech completion triggers a flood or opens the terminal in the restored scene

## REMOVED Requirements

### Requirement: The Skybridge airlock carries the player from the warm dome to the cold bridge

**Reason**: The direct dome exit and side trip through Signals have been retired.

**Migration**: Keep `B01_entry` and `cp_skybridge_airlock` for the reunion above the oxygen room. Cross Signals before the bridge.
