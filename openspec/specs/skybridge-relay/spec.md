# skybridge-relay Specification

## Purpose
Defines Episode 3’s crossing to the Surface Relay. The scrape from Signals travels overhead as the Shepherd approaches Hale’s booth from outside. After Mina answers Hale, the ocean window breaks and the booth floods. The gallery stays dry and the crew can launch the distress buoy.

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

The relay gallery SHALL frame Hale seated at the booth controls in the player's natural view from the skybridge threshold. His hands, gaze and posture SHALL express his command of the override and his reaction to the Halcyon denial.

#### Scenario: Approaching on foot

- **WHEN** the player walks forward from `?jump=skybridge` through the gallery door
- **THEN** the arrival view shows Hale seated in a speaking pose at the intercom as his first line starts, with his face readable through the partition and the player retaining control of the view.

#### Scenario: Losing control of the booth

- **WHEN** Okafor repeats the Halcyon denial to Hale at `?jump=relay_climax`
- **THEN** Hale grips the override, looks down at the denial, recoils at the window, rises and clears his chair and desk to plead at the glass facing Mina. His palm meets the pane without passing through it.

### Requirement: Story cues follow delivery

The confrontation and ending SHALL advance on completion of their respective dialogue beats, including the subtitle presentation when voice playback is unavailable.

#### Scenario: Halcyon revelation precedes the breach

- **WHEN** the opening exchange is underway
- **THEN** the exterior pass begins only after Okafor finishes the Halcyon line, and Hale's panic can be heard and read before the flood overtakes him. Review delivery at `?jump=relay_climax`.

#### Scenario: Voice stops during a live line
- **WHEN** a required line loses playback while the player stays in the current scene
- **THEN** its remaining subtitle time is respected before the next dependent action and the scene can still finish without a voice callback

#### Scenario: Restoring while speech is pending

- **WHEN** a checkpoint restore or level reset occurs during a dialogue beat
- **THEN** completion of the earlier beat cannot advance the restored scene or replay its breach or credits.

#### Scenario: Abandoned walk ends after a restore
- **WHEN** a companion's old walk resolves after a restore, reset or disposal
- **THEN** it cannot change a current pose, gaze, carried item or seat state, trigger another action or start the credits

### Requirement: The player can distinguish the two pressure boundaries

The gallery SHALL give the player a continuous view of the failing ocean pane behind Hale and the intact observation pane that contains the water.

#### Scenario: Witnessing the pressure loss from the gallery

- **WHEN** the hidden threat strikes at `?jump=relay_climax`
- **THEN** the player can follow the disturbance from the interrupted beam to the exterior pane without seeing the whole animal, see water cross the occupied booth and rise past recognizable fixtures at the partition, and see the local interlock release on the dry gallery side.

#### Scenario: Fractures remain on the struck pane

- **WHEN** the strikes open the impact star behind Hale in the `relay_climax` browser check
- **THEN** the star grows only on that ocean pane, disappears on breach, and stays absent on both an intact reset and a flooded restore. The brass lamp goes dark as the rising water reaches it. The observation pane stays intact and the player side remains dry right to the edges of the sill.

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
- **THEN** the talk and anything overhead stop, the lock gives and the door opens

### Requirement: Hale's door always opens
However the conversation ends, and at the latest 150 s after it began, the gallery door SHALL unlock and a checkpoint SHALL
be saved. Restarting from that checkpoint or a later one SHALL NOT play the conversation again.

#### Scenario: The conversation is cut off
- **WHEN** the conversation ends early for any reason
- **THEN** Giles opens the door

#### Scenario: Loading after the door
- **WHEN** the player loads `cp_relay_door`
- **THEN** the door is unlocked and Giles and Mina are by it without replaying the bridge conversation

### Requirement: Okafor overhears the Topside call
At the released doorway the player SHALL move along the right-hand gallery wall under letterbox bars while the original Episode 1 call plays. Finishing or skipping the call SHALL release movement and look before the confrontation.

#### Scenario: Waiting beside the wall
- **WHEN** the player stays still after the call at `relay_door`
- **THEN** Hale waits until the player steps toward the booth before warning them away
- **AND** a gallery or post-flood restore bypasses the call

### Requirement: Something passes overhead towards Hale
Part way through the conversation the same unseen threat drawn to the Signals telephone SHALL be heard as a scrape resonating through the duct over the bridge, from
the Signals end towards the gallery. The three SHALL fall silent until it has passed. A buckled, open vent without scorch marks SHALL be found by
the gallery door whether or not the conversation is skipped. The attacker SHALL stay concealed.

#### Scenario: Listening to it pass
- **WHEN** the dragging starts with the player in the middle of the bridge
- **THEN** the scrape heard at the telephone comes from behind, passes overhead and goes on towards the gallery, with dust falling under it (browser check: `?jump=skybridge`)

#### Scenario: A player who skips
- **WHEN** the conversation is skipped before the dragging starts from `skybridge` (browser check)
- **THEN** the bent, unburned vent is there to be found by the door

### Requirement: Mina answers Hale

Mina SHALL stand at the dry gallery intercom where Hale can see her. When he asks for release, he SHALL meet her gaze at the intact partition and she SHALL tell him the door is locked from inside. Her full reply SHALL precede the flood, including with speech playback unavailable.

#### Scenario: Hale begs
- **WHEN** Hale asks for the booth to be opened from `relay_climax`
- **THEN** Mina’s dressed arm and face, Hale’s palm against the pane and the failing exterior window are readable in depth as the pair face each other, reversing the waiting-room view (browser check against All Clearances Are Paused)
- **AND** during normal play both reach their sides of the glass before her answer begins and the flood waits for her reply to finish

#### Scenario: Restoring during the reply
- **WHEN** a player loads the gallery checkpoint or the post-flood checkpoint during Mina’s answer
- **THEN** no abandoned speech completion triggers a flood or opens the terminal in the restored scene

### Requirement: Mina stays in the Relay Dome

In the ending Mina SHALL take a place at the station cameras with Giles, and Okafor SHALL hand her his notebook. She SHALL be alive when the credits begin. Normal completion SHALL leave time for her to settle and start writing. A genuinely blocked or absent actor SHALL have a bounded recovery path.

#### Scenario: The ending
- **WHEN** the seven calls are away and the closing conversation plays in the `relay_post_flood` browser check
- **THEN** Mina takes the notebook within reach, walks to the cameras and starts writing beside Giles before the ambient credits begin
- **AND** the normal route confirms the current seated performance without falling back to a timeout

#### Scenario: Interrupted or blocked approach to the chair
- **WHEN** the final walk is cancelled, fails or ends short of the chair
- **THEN** the attempt cannot count as a seated arrival
- **AND** if the same ending is still active it can recover and complete once even when a companion cannot arrive

#### Scenario: Returning to the console
- **WHEN** the player restores the post-flood checkpoint during the closing conversation or chair walk
- **THEN** the dry console is ready with seven held calls, the buoy is in its cradle, Mina no longer carries the notebook and no abandoned action can launch the buoy or start the credits

### Requirement: August accompanies Tomas into the Signals airlock

Crossing the north exit SHALL bring Giles and Okafor together into B01 without a separation, knock sequence, question about a kill or second pressure cycle. Live entry SHALL record the airlock checkpoint once and direct the player through Signals.

#### Scenario: Going straight to the door
- **WHEN** Tomas walks past the bench from `conservatory` to the north door (browser check)
- **THEN** August follows on foot without disappearing into a service passage or getting trapped behind a door

#### Scenario: Resuming at the airlock
- **WHEN** `cp_skybridge_airlock` loads
- **THEN** both men are clear of the door with one Signals objective and no pending garden action or duplicate save

### Requirement: Exterior contact breaches Hale's booth

Approaching the booth past the listening position in `H01_relay_gallery` SHALL trigger the confrontation with Hale in sealed `H02_hale_booth`. After the Halcyon denial, the Shepherd SHALL contact the exterior window from the ocean, continuing the scrape heard through the hull in Signals. The flood SHALL kill Hale behind intact observation glass and release the console through the flood interlock. The stairwell Stalker SHALL remain dead on 4B.

#### Scenario: Using the green wall switch
- **WHEN** the interlock releases
- **THEN** the switch on the partition and the scope open the same Signal Lock and retain the same progress until transmission

#### Scenario: State machine gates the Relay Console until the breach completes
- **WHEN** the confrontation begins
- **THEN** the console stays locked until the flood trips the interlock, the booth fills to its ceiling and the gallery stays dry

#### Scenario: Visual and audio climax behind the observation glass
- **WHEN** the player triggers `relay_climax` in the browser
- **THEN** fish scatter, a passing shadow interrupts the blue shafts and an upward exterior beam briefly grazes an ivory limb and filaments against locally darker water
- **AND** contact tips and kills the light, then two pressure cracks spread the same star
- **AND** Mina answers before the flood and the window breaks without revealing the hood or whole animal, creature vocals, burned silhouette or return of the stairwell pursuer
- **AND** the water settles behind the intact partition

#### Scenario: Checkpoint restore and reset cleanliness
- **WHEN** the player reloads `cp_skybridge_entry`, `cp_relay_door`, `cp_relay_gallery` or `cp_relay_post_flood`, resets or leaves the level
- **THEN** Hale, Mina, Giles, the inspection light, shadow, cracks, flood, interlock and buoy match the requested stage and no abandoned cue, listener or mesh survives disposal
- **AND** a saved position obstructed by the new furniture resolves at the appropriate accessible dry start

### Requirement: Pressure effects belong to the crossing
The Skybridge's recurring hull groan and camera shake SHALL only originate while the player is inside the bridge.

#### Scenario: Waiting in Signals
- **WHEN** the player waits at the switchboard or in the front office and later returns there from the bridge
- **THEN** no bridge flex starts there, even after waiting longer than a full interval

#### Scenario: Standing on the bridge
- **WHEN** the player spends time on the bridge at `skybridge`
- **THEN** pressure sounds recur without replaying the entrance or the conversation

### Requirement: A readable path to the working lock
The bridge SHALL keep the route to the lock open and the map operable by aiming at its display.

#### Scenario: Inspecting the schematic
- **WHEN** the player faces the screen from the walking lane at `skybridge` and presses use
- **THEN** the schematic opens and closes without restarting the crossing

#### Scenario: Approaching the release
- **WHEN** the player reaches the far end during the conversation, skips it or resumes at `relay_door`
- **THEN** the crew, door controls and overhead vent remain distinct from the approach and the player can pass between the crew to the door

### Requirement: The gallery reproduces the two relay paintings from playable views

The gallery SHALL read as one narrow corridor with a single 4 × 4 m office behind its right partition. At ordinary standing height and default field of view the gallery SHALL frame The Override on entry and All Clearances Are Paused from beside Mina. Both views SHALL be reachable with normal movement and free look, without zoom, camera takeover or repositioning for a shot.

#### Scenario: The Override at the threshold
- **WHEN** the player walks straight in from `relay_door` on High and Low in the browser and Hale begins speaking
- **THEN** the green analogue scope fills the near left corner, the orange buoy hangs in a blue well behind it and a narrow aisle leads towards a warm service door
- **AND** the projecting angled booth dominates the right with a clear waist-up view of seated Hale, brass task lamp, microphone, papers and mug in front of a broad blue ocean pane
- **AND** low pipes, steel window frames, a yellow rail and warm reflections on dark tread plate enclose the aisle as in `assets/episodes/ep03/concept-art/hale.png`

#### Scenario: All Clearances Are Paused at the microphone
- **WHEN** the player takes the short walk to Mina's side in the `relay_climax` browser check on High and Low
- **THEN** Mina's lit profile and bandage fill the left foreground, the microphone sits between them and Hale's face and open palm fill the right across intact glass
- **AND** the warm desk, cold water and fracture beyond his shoulder read together with no upright, glare or subtitles hiding either face, as in `assets/episodes/ep03/concept-art/through-glass.webp`

#### Scenario: Continuing through the aisle
- **WHEN** the crew enters from `relay_door` and later takes up station in the `relay_post_flood` browser check
- **THEN** the dry side connects the doorway, both documents, microphone, console and camera seats without crossing the booth seal
- **AND** the player retains space to pass Mina and operate the console

### Requirement: Environmental details communicate the state of the relay

The gallery SHALL distinguish the sealed service hatch from a playable exit, show the camera watch in use and retain evidence of the flooded booth without changing access or story progression.

#### Scenario: Reading the dry gallery
- **WHEN** the player approaches the launch well and camera desk
- **THEN** the buoy service label, pressure gauge and locked indicator identify a sealed hatch
- **AND** watch equipment leaves the feed, seats, documents and scope usable

#### Scenario: A flooded booth holds pressure
- **WHEN** water rises behind the partition
- **THEN** papers, a personal effect and occasional bubbles move inside the booth and traces of water collect along the seal
- **AND** local instrument power falters without relighting the booth or flashing in reduced mode
- **AND** the aisle remains dry and the hatch stays shut

#### Scenario: Revisiting the aftermath
- **WHEN** the player loads the flooded checkpoint or returns to the confrontation
- **THEN** the flooded checkpoint shows settled drift and seepage without repeating the surge or power failure
- **AND** the confrontation starts dry with working equipment and no leftover effects

### Requirement: The notebook follows Mina from handoff to writing

The notebook SHALL stay with Mina on the way to the camera desk. During a normal ending the desk SHALL show one open notebook with her left hand steadying the page and her pencil tracing the writing before credits. Restoring the gallery SHALL clear the book and the writing.

#### Scenario: The first name

- **WHEN** the player launches the buoy and follows Mina from Okafor to the cameras in the `relay_post_flood` browser check
- **THEN** she sets down the carried book, opens it and writes on the page while Giles keeps watch
- **AND** a second copy never remains visible in her hand

#### Scenario: A fresh visit

- **WHEN** the gallery is restored before the handoff
- **THEN** no open notebook or previous writing remains and the pencil is at rest

### Requirement: One chronology for the relay and the live call

The relay audit SHALL place the Tokyo hold before the seven distress packets, the local booth lock before line 07, and the completed Tokyo denial after the seven-packet confirmation and the group’s return to the gallery. All seven original packet times and origins SHALL agree across the audit, patch board and surface receipt, allowing their established display aliases.

#### Scenario: Two sides of the same call

- **WHEN** comparing Episode 1’s post-credits conversation with `relay_door` and reading the audit in `relay_climax` (browser check)
- **THEN** the denial is the same live conversation, heard after Mina’s treatment and the return over the bridge, and the audit no longer reports completion at 09:44
- **AND** the player never waits for a wall clock or hears a separate recorded denial

#### Scenario: Seven packets remain seven

- **WHEN** checking the sequence of the station records, including a local Hydroponics call and an optional attempt to reach Medbay
- **THEN** the two local contacts create no extra packets, the six registrations remain distinct from the seven calls and the completed denial cannot precede the confirmation that all seven are held

#### Scenario: Late entry

- **WHEN** the player skips the conversation at the gallery door or restores a later checkpoint
- **THEN** the completed denial is available in the audit with no replay of the call, and the player can still reach the confrontation, flood and buoy launch
