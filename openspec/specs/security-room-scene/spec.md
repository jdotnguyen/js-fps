# security-room-scene Specification

## Purpose

Episode 2's ending. Heins turns toward Car B on the `R16a` platform, then the picture fades to black, a card names the
Security Room, and the picture cuts to that unseen, bloodied room where a tinny TAG FM 1 plays, a guard lies dead at the desk and Priya walks on the monitor. During the credits the picture snaps back to that
room as Priya enters it and turns to the camera.

## Requirements

### Requirement: Heins turns for the train after her last line
When `wing_heins_train_03` ends on `R16a`, the player SHALL no longer control Jay. Heins SHALL turn from Jay and run into Car B's cab, and Jay SHALL walk in after her. Jay's movement SHALL be locked, with the cutscene bars shown, but the player's camera SHALL stay free. Car B's doors SHALL then close, its cabin lights come up, the platform's lights go out so that the windows go dark, and the car SHALL lurch away with the sound of its pull-out. The car SHALL NOT be seen travelling beyond the platform, and there SHALL be no fade.

#### Scenario: The last line
- **WHEN** Heins finishes `wing_heins_train_03`
- **THEN** she turns and runs into Car B, Jay follows her in without the player's movement, the camera stays free, the doors close, the platform goes dark and the car lurches away

#### Scenario: Whatever the line's wording
- **WHEN** `wing_heins_train_03` has new wording or a new recording, or plays without a recording
- **THEN** the boarding and the departure still follow the end of the line as it plays

### Requirement: The radio comes in before the cut
Faint, tinny TAG FM 1 SHALL begin to fade in about half a second before the cut, while Heins waits for an answer, and SHALL be heard over the car's sound at that moment. The cut SHALL NOT come during any line; it comes half a second after the cab line ends.

#### Scenario: The L-cut
- **WHEN** the picture cuts from the cab to the card
- **THEN** TAG FM 1 was already audible, faint and tinny, during the last half second in the cab, and it carries on across the cut, the card and the cut to the room with no gap or jump in level

### Requirement: A card names the Security Room
The picture SHALL hard-cut from the cab to black as the cab line ends, with no fade. After a bar (2 s) of black, a card reading SECURITY ROOM, with UPPER DECK under it (the part of the station beyond Departure's Upper Deck Access door, where the room is), SHALL fade in, hold and fade out over two bars of the song (4 s) on a downbeat, and then the picture SHALL cut to the room on the next downbeat. The card SHALL NOT show if the room failed to load.

#### Scenario: Where we are
- **WHEN** Heins has called and no answer has come
- **THEN** the picture cuts to black, a bar later the card naming the Security Room fades in and out over two bars, and the room appears with a hard cut on a downbeat

### Requirement: The episode ends at the cut
The cut to the Security Room SHALL end Episode 2: it SHALL be recorded as completed and autosaved with its loadout at
the cut (episode-progression spec). The platform and the game world SHALL NOT be shown again after it.

#### Scenario: Escape in the Security Room
- **WHEN** the player presses Escape while the Security Room is shown before the credits
- **THEN** the main menu is shown, and Episode 2 is completed and its end-of-episode autosave is kept

#### Scenario: Loading the train checkpoint
- **WHEN** a save taken at `cp_wing_jay_train` is loaded
- **THEN** the ending plays from Heins's turn and the episode ends, and the player is never left on the platform with nothing to do

### Requirement: An unseen, abandoned Security Room
The Security Room SHALL be a room the player has not seen in Episodes 1 or 2, built in the station's own finishes. It
SHALL be dark, lit only by its monitors and dim emergency light, and no one in it SHALL be alive: a security guard SHALL
lie dead in his chair, slumped across the desk with one hand lying palm-down by the keyboard. Blood SHALL be splattered across the desk.
A small speaker or radio SHALL be visible in the room. A handheld station radio SHALL lie on the desk beside the guard's hand, in frame while the camera holds on it.

#### Scenario: Along the desk
- **WHEN** the picture cuts to the Security Room
- **THEN** a slow sideways track low over the desk, at one fixed angle and with everything in focus, opens on the blood across the desk; the dead guard's hand slides into frame and the track comes to rest close on his forearm, wrist and hand lying in the blood, his body out of frame
- **AND** it holds there about 3 s, then rises slowly to the desk monitor

#### Scenario: The radio by his hand
- **WHEN** the camera holds on the guard's hand
- **THEN** a handheld station radio lies on the desk beside it, in frame

### Requirement: Priya walks on the monitors
In the pre-credits shots, the desk monitor SHALL show Priya walking down a station hallway toward its camera, in the
CCTV look of the station's camera feeds. She SHALL look as she did on Episode 1's CAM 04 feed. After the move reaches
the monitor, the picture SHALL hard-cut to the monitor filling the frame while its camera zooms in on her as she comes,
until she fills the feed, and SHALL hold there about 3 s as she keeps coming. She SHALL NOT look up at the camera.

#### Scenario: On the monitor
- **WHEN** the move along the desk reaches the monitor
- **THEN** the monitor shows Priya walking down the hallway toward its camera in the CCTV look

#### Scenario: Zoomed in on her
- **WHEN** the picture cuts to the monitor
- **THEN** the screen fills the frame, the feed closes in on Priya as she walks, and she does not look at the camera

### Requirement: The pre-credits shots end in black
Under reduced motion each pre-credits shot SHALL hold its last framing instead of moving, and the feed its closest zoom.
After the zoom the picture SHALL hard-cut, with no fade, to black on a downbeat of TAG FM 1, hold black for a bar of the
song (2 s), and then show Episode 2's first card. The zoom MAY run up to half a bar longer or shorter than authored so
that it ends on the downbeat. TAG FM 1 SHALL keep playing across both cuts unchanged.

#### Scenario: Into the credits
- **WHEN** the zoom on Priya ends
- **THEN** the cut to black lands on a downbeat of the radio, the first card appears a bar later, and the radio has not paused, restarted or changed in tone or level

### Requirement: One office radio plays from the cut to the close
TAG FM 1 SHALL play continuously, from the L-cut until the credits close, through one cheap-radio sound: the same tinny
character as the station's in-world radio, at one faint level. It SHALL NOT switch to a clean mix, become louder in the
credits, or give way to "Pressure" or any score. If the track ends before the credits do, it SHALL loop without a gap.

#### Scenario: Through the whole credits
- **WHEN** the pre-credits shot, the headline cards, the roll and the mid-roll snap-cut play in turn
- **THEN** one unbroken TAG FM 1 plays tinny and faint throughout, and no other music is heard

#### Scenario: The credits close
- **WHEN** the roll ends or the player closes the credits
- **THEN** the radio fades out over about 3 s and the title menu theme plays on the title

### Requirement: The mid-roll snap-cut to Priya
As the last headline card goes, before a line of the roll has come up, the picture SHALL hard-cut back to the Security
Room, seen wide from its high corner through the office's own security camera: the camera feeds' CCTV look (tint,
grain, scanlines, vignette, a caption naming the camera, a REC dot), darker than the film's own shots and with its
colour mostly drained, Priya still made out. The roll SHALL then scroll from its start. The radio SHALL go on unbroken. Priya SHALL already be through the office's door and walking in. She SHALL stop, then turn toward the camera. About 7 s
after she faces the camera, the picture SHALL hard-cut to black on a downbeat of the radio, as the cut to black before the credits does; after about 1.5 s of black the roll SHALL fade up (about 1.2 s), as Episode 1's CAM 04 stinger leaves for its credits. The shot MAY run up to half a bar (1 s) longer or shorter than authored so that it ends on the downbeat. She SHALL NOT attack, speak or reach the
camera.

#### Scenario: She turns
- **WHEN** the last headline card has gone
- **THEN** the Security Room appears on the office camera with no fade, Priya walks in, stops and turns her face to the camera, and about 7 s later the picture cuts to black, then the roll fades up and scrolls from its start

#### Scenario: Back to the roll on the beat
- **WHEN** the snap-cut's hold ends
- **THEN** the picture cuts back to the roll with no fade on a downbeat of TAG FM 1, which has not paused, restarted or changed in tone or level

#### Scenario: The monitors in the return
- **WHEN** Priya is in the office during the snap-cut
- **THEN** the monitors no longer show her in the hallway

### Requirement: The scene plays only at the end of Episode 2
The pre-credits shot and the mid-roll snap-cut SHALL play only in the credits that open when Episode 2 ends. Episode 2's
credits opened from the title menu SHALL play neither, nor the radio: they behave as other title-menu credits do.

#### Scenario: Credits from the title menu
- **WHEN** the player opens Episode 2's credits from the title menu
- **THEN** the headline cards lead into the roll with no Security Room and no radio, and the title menu theme plays

### Requirement: The scene is ready at the cut
The Security Room SHALL load during the platform reunion so that the cut shows it at once. If it is not ready at the cut,
the screen SHALL hold black with the radio playing until it is. If it fails to load, the credits SHALL start on black
with the radio and the roll SHALL run with no snap-cut. No error SHALL show on screen.

#### Scenario: Assets fail
- **WHEN** an asset of the Security Room fails to load
- **THEN** the cut goes to the credits on black with the radio playing, the roll runs without the snap-cut, and no error shows

### Requirement: The scene frees everything it loaded
When the credits close, everything the Security Room loaded SHALL be freed, including its picture, Priya's body, the
monitors' feed, the radio, the hails' recordings and the door's sound. This SHALL also happen when the credits close during the pre-credits shot,
the roll or the snap-cut, and a hail or the door playing then SHALL stop.

#### Scenario: Escape during the snap-cut
- **WHEN** the player presses Escape while Priya is in the office
- **THEN** the main menu shows, the radio fades out, and the scene's memory is released

#### Scenario: Escape during a hail
- **WHEN** the player presses Escape while Heins is speaking on the desk radio, in the room or over the credits
- **THEN** her voice and its caption stop with the scene, and nothing of the hail plays over the title

### Requirement: Reduced motion holds the shots still
With reduced motion on, the Security Room's shots SHALL hold still framings. Priya's walk and turn, and the feed on the
monitors, SHALL still play. The hard cuts SHALL stay hard cuts.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the ending plays
- **THEN** the camera does not move within any Security Room shot, and Priya still walks, pauses and turns

### Requirement: Heins calls the guard from Car B
Once Car B has pulled away, Heins SHALL call the guard from the cab in her own voice, not through the radio filter: "Novak, it's Heins. Pick up." No one SHALL answer. The line SHALL be captioned by the game's subtitles as Heins's, not as a radio line.

#### Scenario: No answer
- **WHEN** the car has lurched away into the dark
- **THEN** Heins says "Novak, it's Heins. Pick up." in the cab, no answer comes, and half a second after the line ends the picture cuts to black

### Requirement: Heins's radio call comes over the credits
Seven seconds after the cut to black, with the first headline card showing and the room off screen, Heins SHALL call again over the desk radio. She SHALL still sound worried after "...Danny?" as she quietly asks Novak to get the spare card. No one SHALL answer. Only the opening move along the desk SHALL have speech before the credits. The hold on the hand and the zoom on Priya SHALL have none.

#### Scenario: Over the credits
- **WHEN** the first headline card has been showing for about 5 s in the Episode 2 `jay_ending` browser check
- **THEN** the desk radio squelches and Heins says "We're on Car B, coming to you. Get the spare card out of the safe." Her voice stays low and strained through the request, which finishes over TAG FM 1 with the room off screen.

#### Scenario: Nothing said before the credits
- **WHEN** the pre-credits shots after the opening move play in the `jay_ending` browser check
- **THEN** only TAG FM 1 is heard

### Requirement: The snap-cut breaks up into TV static
Over its last half second the office camera SHALL lose its signal: its picture SHALL turn to the CCTV look's own pale green static (as the CAM 04 stinger's feed does), and the desk radio SHALL give one short squelch and burst of static with no voice as the static starts; the picture SHALL then cut to black. Under reduced motion the static SHALL NOT be drawn, and the squelch SHALL still sound.

#### Scenario: Static out
- **WHEN** the snap-cut's hold is ending
- **THEN** the office camera turns to pale green static with the radio's squelch, the picture cuts to black, and about 1.5 s later the roll fades up

### Requirement: A door opens before the snap-cut
A bar and a half of the radio (about 3 s) before the mid-roll snap-cut, over the last headline card, a station door SHALL be heard opening in the Security Room, faint and muffled, as if heard in the room with the music radio and not through it. The snap-cut SHALL open with the door already open.

#### Scenario: Someone came in
- **WHEN** the last headline card is about 3 s from gone
- **THEN** a door opens, faint, behind the credits, and the snap-cut then shows Priya already through it

### Requirement: The hails sound like the station's radio
Each hail SHALL begin with a squelch and play through the same radio sound as the game's radio dialogue, with its static bed, at the voice volume setting and at the level its cue sets. A hail whose recording cannot be loaded SHALL be left out, with no caption and no synthesized stand-in, and the scene SHALL otherwise play as authored.

#### Scenario: A missing recording
- **WHEN** one hail's recording fails to load
- **THEN** that hail is silent and uncaptioned, the other hails, the shots and the radio music play as authored, and no error shows on screen

### Requirement: The hails are captioned
With subtitles on, each hail SHALL be captioned over the scene or the credits for as long as it plays, named as Heins on the radio. With subtitles off, no caption SHALL show. A caption SHALL be gone at the cut to black and at each cut between the roll and the room. The squelch with the static-out SHALL have no caption.

#### Scenario: Subtitles on
- **WHEN** subtitles are on and a hail plays
- **THEN** a caption reading "Heins [radio]:" and the line's words shows and clears when the line ends

#### Scenario: Subtitles off
- **WHEN** subtitles are off
- **THEN** the hails are heard and nothing is captioned

### Requirement: Heins hails Novak during the opening pan
As the camera tracks along the desk, Heins SHALL radio "Novak, I repeat, we're headed to Security for the access card. I repeat, headed to Security for the access card. Novak, what's your status?" Her steady voice SHALL soften with worry on the question. After about two seconds without a reply she SHALL say "...Danny?" more quietly. Both calls SHALL finish before the cut to black. The shot MAY gain whole bars of TAG FM 1 to cut on a downbeat.

#### Scenario: Before the credits
- **WHEN** the camera moves along the desk in the Episode 2 `jay_ending` browser check
- **THEN** the desk radio squelches and Heins lowers her voice on the last "Novak". The full status question is clear over the static. After a pause with no answer she says "...Danny?" and both calls finish before the cut to black on a downbeat.

### Requirement: Upper Deck watch station
The office SHALL echo W1's green enamel watch desk, framed monitor bank and station signage under emergency lighting. The hand, radio, live feed and Priya's entrance SHALL remain clear.

#### Scenario: Watch desk and corner camera in the Security Room sandbox
- **WHEN** the desk move and mid-roll return play in `/sandbox/security-room.html`
- **THEN** the desk hardware frames the close subjects and the monitor bank and signed cabinetry are distinct behind Priya without obscuring her turn
