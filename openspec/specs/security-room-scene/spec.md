# security-room-scene Specification

## Purpose

Episode 2's ending. Heins turns toward Car B on the `R16a` platform, then the picture fades to black, a card names the
Security Room, and the picture cuts to that unseen, bloodied room where a tinny TAG FM 1 plays, a guard lies dead at the desk and Priya walks on the monitor. During the credits the picture snaps back to that
room as Priya enters it and turns to the camera.

## Requirements

### Requirement: Heins turns for the train after her last line
When `wing_heins_train_03` ends on `R16a`, Heins SHALL turn from Jay and walk toward Car B's open doors, and the player
SHALL no longer control Jay. The fade to black SHALL begin 1.0–1.5 s after her line ends, before she reaches the doors. No train ride SHALL be shown.

#### Scenario: The last line
- **WHEN** Heins finishes `wing_heins_train_03`
- **THEN** she turns toward Car B and takes about two steps, the player's input does nothing, and the picture starts fading to black within 1.5 s of the line's end

#### Scenario: Whatever the line's wording
- **WHEN** `wing_heins_train_03` has new wording or a new recording, or plays without a recording
- **THEN** the turn and the fade still follow the end of the line as it plays

### Requirement: The radio comes in before the cut
Faint, tinny TAG FM 1 SHALL begin to fade in about half a second before the picture starts to fade, while Heins is still
walking, and SHALL be heard over the platform's sound at that moment. The fade SHALL NOT start on the word "Security" or
during any line.

#### Scenario: The L-cut
- **WHEN** the picture fades from the platform to black
- **THEN** TAG FM 1 was already audible, faint and tinny, during the last half second on the platform, and it carries on across the fade, the card and the cut to the room with no gap or jump in level

### Requirement: A card names the Security Room
The platform SHALL fade to plain black over about 1.5 s. On black, a card reading SECURITY ROOM, with THALASSA DEEP
under it, SHALL fade in, hold and fade out (about 3.5 s in all), and then the picture SHALL cut to the room. The card
SHALL NOT show if the room failed to load.

#### Scenario: Where we are
- **WHEN** Heins has turned for the train and the picture fades to black
- **THEN** the card naming the Security Room fades in and out on black, and the room appears with a hard cut after it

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
A small speaker or radio SHALL be visible in the room.

#### Scenario: Along the desk
- **WHEN** the picture cuts to the Security Room
- **THEN** a slow sideways track low over the desk, at one fixed angle and with everything in focus, opens on the blood across the desk; the dead guard's hand slides into frame and the track comes to rest close on his forearm, wrist and hand lying in the blood, his body out of frame
- **AND** it holds there about 3 s, then rises slowly to the desk monitor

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
Part way through the roll, the picture SHALL hard-cut back to the Security Room, seen wide from its high corner. The
radio SHALL go on unbroken. Priya SHALL enter through the office's door, stop, and turn toward the camera. About 5 s
after she faces the camera, the picture SHALL hard-cut back to the roll. She SHALL NOT attack, speak or reach the
camera.

#### Scenario: She turns
- **WHEN** the roll reaches the snap-cut
- **THEN** the Security Room appears with no fade, Priya walks in, pauses and turns her face to the camera, and the roll reappears with no fade about 5 s later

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
monitors' feed and the radio. This SHALL also happen when the credits close during the pre-credits shot or the
snap-cut.

#### Scenario: Escape during the snap-cut
- **WHEN** the player presses Escape while Priya is in the office
- **THEN** the main menu shows, the radio fades out, and the scene's memory is released

### Requirement: Reduced motion holds the shots still
With reduced motion on, the Security Room's shots SHALL hold still framings. Priya's walk and turn, and the feed on the
monitors, SHALL still play. The hard cuts SHALL stay hard cuts.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the ending plays
- **THEN** the camera does not move within any Security Room shot, and Priya still walks, pauses and turns
