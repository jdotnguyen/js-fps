# Spec Delta

## ADDED Requirements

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

## RENAMED Requirements

- FROM: `### Requirement: The unseen duct threat breaches Hale's booth`
- TO: `### Requirement: Exterior contact breaches Hale's booth`

## MODIFIED Requirements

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

### Requirement: Exterior contact breaches Hale's booth

Entering `H01_relay_gallery` SHALL trigger the confrontation with Hale in sealed `H02_hale_booth`. After the Halcyon denial, the Shepherd SHALL contact the exterior window from the ocean, continuing the scrape heard through the hull in Signals. The flood SHALL kill Hale behind intact observation glass and release the console through the flood interlock. The stairwell Stalker SHALL remain dead on 4B.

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

### Requirement: Hale receives Okafor at the intercom

The relay gallery SHALL frame Hale seated at the booth controls in the player's natural view from the skybridge threshold. His hands, gaze and posture SHALL express his command of the override and his reaction to the Halcyon denial.

#### Scenario: Approaching on foot

- **WHEN** the player walks forward from `?jump=skybridge` through the gallery door
- **THEN** the arrival view shows Hale seated in a speaking pose at the intercom as his first line starts, with his face readable through the partition and the player retaining control of the view.

#### Scenario: Losing control of the booth

- **WHEN** Okafor confronts Hale with the relay audit at `?jump=relay_climax`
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

### Requirement: Mina answers Hale

Mina SHALL stand at the dry gallery intercom where Hale can see her. When he asks for release, he SHALL meet her gaze at the intact partition and she SHALL answer "I'm sorry, Director. All clearances are paused." Her full reply SHALL precede the flood, including with speech playback unavailable.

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
