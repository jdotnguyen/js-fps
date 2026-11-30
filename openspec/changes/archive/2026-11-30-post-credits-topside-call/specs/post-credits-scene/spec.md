# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: It opens on a "TWO WEEKS BEFORE" card`
- TO: `### Requirement: It opens on a "TAG HEADQUARTERS" card`

- FROM: `### Requirement: Shot A comes into focus as the camera settles`
- TO: `### Requirement: The scene opens on the ringing phone`

## MODIFIED Requirements

### Requirement: It opens on a "TAG HEADQUARTERS" card
After the last headline card, the screen SHALL be fully black, then "TAG HEADQUARTERS" SHALL fade in on black with
"TOKYO" beneath it in smaller type, and both SHALL fade out before any picture of the scene shows. The phone's buzz SHALL
be heard on black before the first picture, which SHALL then fade in from black.

#### Scenario: The opening
- **WHEN** the last headline card has faded out
- **THEN** the screen holds black, "TAG HEADQUARTERS" and "TOKYO" fade in and out, the phone buzzes on black, and the room fades in from black

### Requirement: The setting and staging
The scene SHALL take place in a Japanese room at TAG's headquarters, closed on all four sides. A man in a black suit
wearing a red oni mask SHALL sit on the couch section in front of the painting of a Japanese woman. A phone and a tablet
SHALL stand on the coffee table in front of him. No other person SHALL be seen. He SHALL change posture, to reach the
phone or to sit up straight, only across a cut, never in view.

#### Scenario: Looking toward the open corner
- **WHEN** any shot looks toward the side of the room the source model leaves open
- **THEN** a wall fills it and no empty space or sky shows

#### Scenario: The masked man's body
- **WHEN** the masked man is shown in any shot
- **THEN** his face is fully covered by the mask, and the mask stays fixed to his head as it moves

#### Scenario: Posture changes are hidden by cuts
- **WHEN** the masked man's pose differs between two shots
- **THEN** it changes on the cut between them, and within a shot he moves only through his set movements, his look and his idle

### Requirement: The scene opens on the ringing phone
The first shot SHALL be a close-up of the phone ringing on the coffee table, its screen lit with the caller, while the
camera slides slowly sideways. The phone SHALL be in focus and the room behind it heavily blurred. The phone SHALL buzz
and shake on the table until the masked man answers it.

#### Scenario: Watching shot A
- **WHEN** the room fades in
- **THEN** the phone is sharp and buzzing against a blurred room, its screen shows the call from Thalassa, and the camera drifts sideways

### Requirement: The scene cuts like a film conversation
The scene SHALL cut among close-ups of the phone, close-ups of the masked man's hand, singles of the masked man at
several sizes, a wide of the room, and a shot past his shoulder onto the tablet. Most shots SHALL move slowly: a slide,
a pan or a push-in. It SHALL NOT cut between two shots of the same framing. Lines SHALL follow each other closely,
except for deliberate pauses: before he answers the phone, after "And how many got up again?", and before the last beat.

#### Scenario: No dead air between lines
- **WHEN** a line ends and it is not followed by one of the deliberate pauses
- **THEN** the next line starts within about half a second

#### Scenario: The masked man answers off screen
- **WHEN** the masked man says "And how many got up again?"
- **THEN** the cut that follows shows his hand on the armrest in the pause, before Hale's "...What?"

#### Scenario: Hale's lines play on the phone
- **WHEN** Hale speaks
- **THEN** the shot is the phone, the masked man, his hand or the tablet, and Hale is never shown

### Requirement: The scene ends on the mask and a bass hit
After the masked man ends the call, the last shot SHALL be a close-up straight on to the mask, at its height, with the
tablet's light on it and the tablet soft in the frame. It SHALL slowly push in, with no words, while on the tablet Priya
turns her face to the camera and the masked man tilts his head toward her. Within 2 s of the tilt, a deep bass hit SHALL
play and the screen SHALL go black at the same instant. The lounge music SHALL fade out slowly during the end of the call,
reaching silence on the cut to the last shot.

#### Scenario: The ending
- **WHEN** the masked man has ended the call and tilted his head toward the tablet
- **THEN** the lounge music has faded out before the last shot, the bass hit and the cut to black happen together, and the scrolling credits start from black about 2 s later

### Requirement: The dialogue
The masked man SHALL take Hale's call from Thalassa. Hale SHALL beg to be pulled out and for the Halcyon to leave. The
masked man SHALL ask how many are dead and how many got up again, name the three earlier stations (Kessler Deep, Anvil,
Meridian) where everyone died and nobody got up, call Thalassa a success, and keep the Halcyon docked. He SHALL end the
call over Hale's "Please—" with "Thank you, Director. TAG appreciates you." Every line SHALL show as a subtitle when
subtitles are on. The masked man SHALL be subtitled "Topside" and SHALL never be named.

#### Scenario: Subtitles on
- **WHEN** subtitles are on during the scene
- **THEN** each line shows in time with its audio, under "Topside" or "Director Hale"

#### Scenario: He hangs up on Hale
- **WHEN** Hale's "Please—" starts
- **THEN** the masked man's sign-off follows without waiting, his finger ends the call as it finishes, and Hale is not heard after it

### Requirement: Light comes in through the shoji
The room's shoji panels SHALL light the room as windows lit from outside: light SHALL pass through their paper and not
their lattice, so the lattice's shadow falls across the floor, the furniture and the masked man. The paper lanterns and
the ceiling strip SHALL also light the room, and his body and the props SHALL cast shadows on the couch, the table and the
floor.

#### Scenario: The wide room
- **WHEN** the room is seen in the wide shot
- **THEN** the shoji lattice's shadow lies across the floor and walls, and the lanterns light pools around themselves

### Requirement: Reduced motion keeps the focus and drops camera moves
With reduced motion on, the camera SHALL NOT slide, pan or push in: each shot SHALL hold its final framing. The focus
changes, the phone's shaking, the tablet's feed, the head tilt and the masked man's other set movements SHALL still play.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the scene plays
- **THEN** the camera never moves within a shot, and the focus changes, the phone, the feed, the head tilt and the masked man's movements still play

### Requirement: The scene frees everything it loaded
When the scene ends, or the credits close during it, every texture, model, video and sound the scene loaded SHALL be
freed, and the tablet's video SHALL stop.

#### Scenario: Closing mid-scene
- **WHEN** the player presses Escape during the scene
- **THEN** the main menu shows, the tablet's video stops and the scene's memory is released

### Requirement: A lounge track plays faintly in the room
A lounge track distinct from the station radio's SHALL play quietly in the room from the moment the picture fades in, well
under the dialogue, without the cheap-radio effect, until it fades out ahead of the last shot.

#### Scenario: Under the dialogue
- **WHEN** a line plays over the lounge track
- **THEN** the music stays faint and the line is clearly heard

#### Scenario: Gone before the last shot
- **WHEN** the call nears its end
- **THEN** the music fades slowly away and is silent from the cut to the last shot

### Requirement: A crowd murmurs beyond the shoji
The station Commons' conversation murmur SHALL play very faintly in the room, muffled as if through the shoji from a
gathering beyond them, from the moment the picture fades in until the bass hit, which cuts it. While the lounge track
plays at its full level, the murmur SHALL sit below it.

#### Scenario: Under the music and the lines
- **WHEN** the lounge track and a line play over the crowd
- **THEN** the crowd is heard only as a dull murmur, without words, under both

## ADDED Requirements

### Requirement: Hale is heard through the phone
Hale's lines SHALL play from the phone's speaker, filtered to sound like a phone line: narrow, with no deep bass or high
treble, and a little distorted. They SHALL stay clearly understandable over the lounge track. Before the masked man puts
the call on speaker, no voice SHALL be heard.

#### Scenario: A phone line
- **WHEN** Hale speaks
- **THEN** his voice sounds like it comes through a phone and is clearly heard over the music

### Requirement: The phone shows the call
The phone's screen SHALL show an incoming call from Thalassa and Director Hale while it rings, the call's running time
once it is answered, and that the call has ended once the masked man ends it. The masked man's finger SHALL answer the
call and end it, in close-ups of his hand on the phone, with each tap followed by its sound.

#### Scenario: Answering
- **WHEN** his finger taps the phone while it rings
- **THEN** the buzzing stops, the speaker clicks on, and the screen shows the call's running time

#### Scenario: Ending
- **WHEN** his finger taps the phone at the end of his last line
- **THEN** the call-end tone plays and the screen shows that the call has ended

### Requirement: The tablet shows the CAM 04 feed
The tablet's screen SHALL play the medical bay feed the player saw in the stinger, CAM 04 with its label, showing Priya's
body rise and turn her face to the camera, taken from the game's own stinger. The feed SHALL start when the masked man
turns to the tablet and SHALL show her turn her face to the camera during the last shot.

#### Scenario: The same feed
- **WHEN** the shot past his shoulder shows the tablet
- **THEN** the tablet plays CAM 04 with Priya rising, as the player saw it before the credits

#### Scenario: The face to the camera
- **WHEN** the last shot plays
- **THEN** the feed on the tablet shows Priya turning her face to the camera before the masked man tilts his head

### Requirement: Close-ups of the hand
At least two shots SHALL be close-ups of the masked man's hand, in focus with everything behind it heavily blurred: one
answering the phone and one ending the call. His fingers SHALL move in them through set movements.

#### Scenario: The hand close-up
- **WHEN** a hand close-up shows
- **THEN** the hand is sharp, the room behind it is a blur of light, and his finger visibly moves

## REMOVED Requirements

### Requirement: Shot B pulls focus onto Hale
**Reason**: Hale is no longer on screen; he is a voice on the phone.
**Migration**: The rack focus moves to the phone shots, where the shot list pulls focus from the phone to the mask
(design D5).

### Requirement: The speaker over the shoulder moves
**Reason**: Only one person is on screen, so no speaker stands at the edge of a shot.
**Migration**: The masked man's set movements stay; Hale's speech movement is dropped with his body.
