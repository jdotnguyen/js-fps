# main-stairwell-scene Specification

## Purpose

Defines Episode 3's opening 3D cutscene (`main_stairwell`): August Giles and Dr. Tomas Okafor on the Main Stairwell
lower landing during the tail end of Episode 2's `R16a` radio call, bridging the parallel timeline into their climb
toward the Surface Relay. Giles asks for a passenger check. The player then discovers the threat at the desk.

## Requirements

### Requirement: It is Episode 3's opening cinematic

Episode 3 SHALL name `main_stairwell` as the opening film of Tomas’s act. It SHALL follow Mina’s acknowledgement on both campaign paths, run about 30–35 seconds from first picture to cut and fade into the lift investigation. It SHALL use the shared opening film’s playback safeguards without starting automatically after Meridian.

#### Scenario: Episode 3 new game

- **WHEN** Episode 3’s cold open ends on New Game in the scratch title browser check
- **THEN** Mina’s visit comes first, and Main Stairwell plays after the door cut and hands control to Okafor in the quiet lobby with the surveillance desk ready

#### Scenario: Continue into the crossing

- **WHEN** the player enters from Episode 2 or resumes a prologue save and acknowledges Hale in the `mina_bridge` browser check
- **THEN** the door sound leads into the original R16a exchange once and playback preserves the handheld radio, caption settings, reduced effects and cut to the powered desk
- **AND** arriving directly in a saved investigation never initiates that exchange

#### Scenario: Handoff and cancellation

- **WHEN** the target level is loading, the film is playing or a skip, playback failure or abandoned transition occurs
- **THEN** no gameplay simulation, sounds or controls run under the film, previous held input cannot skip it, and film-only resources and pending callbacks are released on exit
- **AND** finishing, deliberately skipping or losing the film after the level is ready releases the same investigation without a consumed threat beat or duplicate title

### Requirement: Setting and staging on the stairwell landing

The film SHALL stay in the expanded Deck 1 industrial lobby shared with play. Angled lighting SHALL establish the signed, closed LIFT 01, its service panel, surveillance desk, sealed pressure door with inactive beacon and the tall open-grate stairwell. Giles and Okafor SHALL appear in their cast bodies and work with the objects around them.

The establishing view SHALL use The Lift Lobby as its reference for the weathered lift surround, deck numeral, warm service panel, overhead utilities, damp floor and contrasting yellow-railed flights.

#### Scenario: Opening composition
- **WHEN** the establishing shot frames Giles at the lift and Okafor on the stair
- **THEN** both performances SHALL be visible together without a column, cabinet or lamp obscuring either face, and the cut to play SHALL preserve their surroundings

#### Scenario: Reviewing the shared lobby
- **WHEN** comparing the wide shot with the first-person view from the landing
- **THEN** both show the same industrial finishes and light sources, with distinct lift, desk and stair silhouettes

#### Scenario: Opening frame establishes the landing
- **WHEN** the opening plays in `sandbox/main-stairwell.html`
- **THEN** Giles works at the open lift panel while a seated Okafor finishes the call, and the shots establish the desk, door and climb in relation to the two men

### Requirement: Context overlap with Episode 2's platform call
The scene SHALL open by overlapping the last three lines of Episode 2's `R16a` call, reusing their existing plain VO
recordings: Jay (`wing_train_jay_02`), Okafor (`wing_train_okafor_02`), and Heins (`wing_heins_train_03`). Jay and Heins
SHALL play through a handheld-radio filter with Heins degrading into static, while Okafor speaks live on stage with jaw
animation before switching off and pocketing the radio.

#### Scenario: Parallel timeline handoff
- **WHEN** the opening overlap plays
- **THEN** Jay and Heins sound filtered through Okafor's handheld radio, Okafor speaks live on stage with jaw movement, and the radio drops to static after Heins's line

### Requirement: Filmic framing and depth of field

The film SHALL use distinct framings across cuts, avoid cutting in the 0.6 seconds before a spoken line starts and keep speaking faces and the subject of close work sharp with selective focus. The final composition SHALL orient the player to the desk.

#### Scenario: Distinct framings and monitor clarity
- **WHEN** reviewing the panel work and final shot in `sandbox/main-stairwell.html`
- **THEN** the hands, faces and newly lit desk are readable as attention passes between them, with no shot revealing the creature

### Requirement: Reduced motion and reduced flashing

With reduced motion, each shot SHALL hold its final framing while focus, performances and lighting cues continue. With reduced flashing the lift fault light and monitor SHALL change steadily without strobing.

#### Scenario: Reduced motion and reduced flashing
- **WHEN** both settings are enabled in `sandbox/main-stairwell.html`
- **THEN** the camera stays fixed within shots, the lift light and desk remain comfortable to view, and both actors finish their actions

### Requirement: Sound mix and subtitles

Hull pressure, drips and faint lift hum SHALL carry the film through the radio dropout. Speech SHALL remain clear over tools and ambience at default volumes. Subtitles SHALL identify each speaker and distinguish radio traffic from speech in the room.

#### Scenario: Dialogue intelligibility
- **WHEN** the film plays in `sandbox/main-stairwell.html` with subtitles and default volumes
- **THEN** Jay and Heins are clearly heard and captioned over radio, Giles and Okafor sound local, and the panel work leaves their words intelligible

### Requirement: Standalone sandbox review page

`sandbox/main-stairwell.html` SHALL support playback from the start or any remaining shot, scrubbing, reduced motion and flashing, the eight-deck look-up, Deck 5 look-down and D1 through D8 blackout previews without a save slot or playable episode.

#### Scenario: Reviewing shots in the sandbox
- **WHEN** a reviewer seeks directly to the desk handoff and then replays the film
- **THEN** each shot has the correct radio, panel, monitor, actors, sound and subtitles for its time and the tower previews still work

### Requirement: The film ends on a request to check for passengers

Giles SHALL bring the monitor online while the lift remains stuck between Decks 2 and 3. Okafor SHALL ask whether anyone is inside, get to his feet and turn towards the desk at Giles's request. The film SHALL end before the motion alert, Stalker reveal, impact or emergency instructions. Neither man SHALL name the bloom or establish Hale's whereabouts.

#### Scenario: The last shot gives the player a job
- **WHEN** the radio fades out in `sandbox/main-stairwell.html`
- **THEN** the men turn their attention to the car, the desk wakes and the film cuts to black with the door intact and no countdown

#### Scenario: The opening can be skipped
- **WHEN** the player finishes or skips the cinematic, or its assets fail to load
- **THEN** the playable lobby starts at the same investigation objective with Giles at the lift and the powered desk available, with no threat beat consumed
