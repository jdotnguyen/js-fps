# skybridge-relay Specification

## Purpose
Defines Episode 3’s crossing to the Surface Relay. The unseen threat from Signals follows the ducts to Hale’s booth. After Mina answers Hale, the ocean window breaks and the booth floods. The gallery stays dry and the crew can launch the distress buoy.

## Requirements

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
Part way through the conversation the same unseen threat drawn to the Signals telephone SHALL be heard dragging through the duct over the bridge, from
the Signals end towards the gallery. The three SHALL fall silent until it has passed. A buckled, open vent without scorch marks SHALL be found by
the gallery door whether or not the conversation is skipped. The attacker SHALL stay concealed.

#### Scenario: Listening to it pass
- **WHEN** the dragging starts with the player in the middle of the bridge
- **THEN** the scrape heard at the telephone comes from behind, passes overhead and goes on towards the gallery, with dust falling under it (browser check: `?jump=skybridge`)

#### Scenario: A player who skips
- **WHEN** the conversation is skipped before the dragging starts from `skybridge` (browser check)
- **THEN** the bent, unburned vent is there to be found by the door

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
