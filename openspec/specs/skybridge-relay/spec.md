# skybridge-relay Specification

## Purpose
Defines Episode 3's final stretch north of The Conservatory on Deck 9 (`y = 32 m`): the Ocean Glass Skybridge (`B01_skybridge`), the Surface Relay Gallery (`H01_relay_gallery`), Director Hale's sealed booth (`H02_hale_booth`), the charred Stalker ocean-window breach and booth flooding climax, Episode 3 readable documents, and the stranded Relay Dome ending handoff.

## Requirements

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
Solving the Surface Relay Signal Lock terminal in `H01_relay_gallery` SHALL drop Tokyo's `1.9 s` hold, flush all 7 queued distress packets, launch an ascending exterior distress buoy visible outside the Relay Dome glazing, play the closing conversation between Okafor, Giles and Mina followed by surface static, mark Episode 3 complete, and hand off directly into Episode 3's ambient-only credits without a vehicle transition.

#### Scenario: Completing the relay flush ends Episode 3 cleanly
- **WHEN** the player completes the Signal Lock terminal after `H02_hale_booth` floods
- **THEN** the 7 queued distress packets are marked transmitted, the exterior distress buoy ascends outside the dome glass, the closing dialogue plays, Episode 3 ends cleanly into its ambient-only credits, and `ep03/episode.json` is playable from the Episode Select screen (verified by state-machine unit test and browser playtest jump `?jump=relay_climax`)

### Requirement: The glass crossing reveals the surrounding station

The bridge SHALL frame a continuous overhead ocean view between pressure hoops and show moving fish and distant submerged station structures outside the walking space. Low warm lamps and parallel amber deck markings SHALL lead toward the relay door.

#### Scenario: Crossing the bridge from the airlock

- **WHEN** the player walks north from `?jump=skybridge` and looks through both sides of the tube
- **THEN** the curved glass clears the walking route, fish turn outside the glass in front of the distant structures, and the player can approach the midspan schematic and the gallery door.

### Requirement: Hale receives Okafor at the intercom

The relay gallery SHALL frame Hale at the booth controls in the player's natural view from the skybridge threshold. His hands, gaze and posture SHALL express his command of the override and his reaction to the Halcyon denial.

#### Scenario: Approaching on foot

- **WHEN** the player walks forward from `?jump=skybridge` through the gallery door
- **THEN** the arrival view shows Hale in a speaking pose at the intercom as his first line starts, with his face readable through the partition and the player retaining control of the view.

#### Scenario: Losing control of the booth

- **WHEN** Okafor confronts Hale with the relay audit at `?jump=relay_climax`
- **THEN** Hale looks at the denied departure, reacts to the vent and reaches toward Okafor at the glass when he asks for help.

### Requirement: Story cues follow delivery

The confrontation and ending SHALL advance on completion of their respective dialogue beats, including the subtitle presentation when voice playback is unavailable.

#### Scenario: Halcyon revelation precedes the breach

- **WHEN** the opening exchange is underway
- **THEN** the Stalker enters only after Okafor finishes the Halcyon line, and Hale's panic can be heard and read before the flood overtakes him. Review delivery at `?jump=relay_climax`.

#### Scenario: Restoring while speech is pending

- **WHEN** a checkpoint restore or level reset occurs during a dialogue beat
- **THEN** completion of the earlier beat cannot advance the restored scene or replay its breach or credits.

### Requirement: The player can distinguish the two pressure boundaries

The gallery SHALL give the player a continuous view of the failing ocean pane behind Hale and the intact observation pane that contains the water.

#### Scenario: Witnessing the pressure loss from the gallery

- **WHEN** the Stalker strikes at `?jump=relay_climax`
- **THEN** the player can follow it from the vent to the exterior pane, see water cross the occupied booth and rise past recognizable fixtures at the partition, and see the local interlock release on the dry gallery side.

#### Scenario: Fractures remain on the struck pane

- **WHEN** the strikes open the impact star behind Hale
- **THEN** the star grows only on that ocean pane, disappears on breach, and stays absent on both an intact reset and a flooded restore. The brass lamp goes dark as the rising water reaches it.

### Requirement: The relay becomes a staffed observation post

The operator SHALL be able to follow the buoy from its cradle through the gallery glazing from the Signal Lock operating position. Giles SHALL take up the station camera watch as the crew's final exchange concludes.

#### Scenario: Transmitting the seven calls

- **WHEN** the player solves Signal Lock from `?jump=relay_post_flood`
- **THEN** the player can watch the buoy release and ascend from the controls, see Giles monitoring Jay and Katie's station route, and hear the surface static and closing exchange finish before the ambient credits begin.

#### Scenario: Operating the scope

- **WHEN** the player approaches the powered console after the flood
- **THEN** the scope shows the green trace and held calls alongside the meters, the orange buoy is framed by the blue launch well, and a successful transmission clears the queue on the display.

### Requirement: They talk while Giles opens Hale's door

The unskipped conversation between Giles, Okafor and Mina SHALL begin as they cross the bridge and finish while Giles opens the gallery. Okafor SHALL tell the story of the welder he passed over on a rescue flight here for the first time. The player SHALL keep movement and look control. The door SHALL have no additional minimum wait after delivery.

#### Scenario: Walking about while they talk
- **WHEN** the player walks either way from `skybridge` during the conversation
- **THEN** the voices remain intelligible, the overhead passage interrupts at a natural pause, and the door release follows the exchange without silent waiting (browser check)

#### Scenario: Arriving early
- **WHEN** the player outruns Giles to the door
- **THEN** the same conversation continues once with hold-to-skip still available and the door cannot strand the player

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

### Requirement: Mina stays in the Relay Dome
In the ending Mina SHALL take a place at the station cameras with Giles, and Okafor SHALL hand her his notebook. She SHALL
be alive when the credits begin.

#### Scenario: The ending
- **WHEN** the seven calls are away and the closing conversation plays
- **THEN** Mina has time to sit at the cameras and start writing in Okafor's notebook before the credits begin (browser check: `?jump=relay_post_flood`)

### Requirement: Reunion at the head of the Rootworks stairs

After the lower blast the player SHALL hear three knocks from beyond a sealed door. Giles SHALL arrive from the service side, recognise Okafor, close the barrier behind them and question the apparent kill. The airlock SHALL save their reunion once, face the route into Signals and prevent returning to an active hunt.

#### Scenario: Walking out
- **WHEN** the player climbs out from `conservatory_clear`
- **THEN** the impacts precede the first voice, Giles appears physically in the opening, and the brief exchange leads straight to Signals without another pressure cycle (browser check)

#### Scenario: Resuming together
- **WHEN** `cp_skybridge_airlock` loads
- **THEN** the pair are together on the safe side with the Signals objective active, no repeating knocks, no radio hold and no hunter or visible body behind them
