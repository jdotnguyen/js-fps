# post-credits-scene Specification

## Purpose
Defines the scene that plays inside the end credits after the slice: the masked man at TAG headquarters in Tokyo taking
Director Hale's call from Thalassa, its shots and focus, staging, props, dialogue and sound, and how it starts and ends.

## Requirements

### Requirement: The scene plays only in the credits after the slice
The scene SHALL play once, between the last JUSTIN NGUYEN headline card and the scrolling credits, in the credits that
open when the slice (Episode 1) ends. Credits opened from the title menu SHALL NOT play it. The credits at the end of any
other episode SHALL NOT play it.

#### Scenario: Finishing the slice
- **WHEN** the slice ends and its credits show the four JUSTIN NGUYEN cards
- **THEN** the scene plays after the last card fades out, and the scrolling credits start after it

#### Scenario: Credits from the title menu
- **WHEN** the player opens Credits from the title menu
- **THEN** the headline cards lead straight into the scrolling credits with no scene

#### Scenario: Finishing Episode 2
- **WHEN** Episode 2 ends and its credits play
- **THEN** the Topside call does not play and none of its assets are loaded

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

### Requirement: The masked voice is distinct and understandable
The masked man's lines SHALL be pitched down from a voice the cast already uses and processed to sound spoken through a
hard mask, so that he does not sound like any other character. Every processed line SHALL still pass the project's
spoken-word check against its subtitle.

#### Scenario: Checking a processed line
- **WHEN** the word check runs on a processed masked line
- **THEN** it passes against the line's subtitle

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

### Requirement: The scene loads without a visible stall
The scene SHALL load its assets while the headline cards play, and SHALL start without a visible stall. If its assets are
not ready when the last card ends, the screen SHALL hold black until they are. If they fail to load, the scene SHALL be
skipped and the scrolling credits SHALL start.

#### Scenario: Assets fail
- **WHEN** an asset of the scene fails to load
- **THEN** the credits go straight from the headline cards to the scrolling credits with no error on screen

### Requirement: The scene frees everything it loaded
When the scene ends, or the credits close during it, every texture, model, video and sound the scene loaded SHALL be
freed, and the tablet's video SHALL stop.

#### Scenario: Closing mid-scene
- **WHEN** the player presses Escape during the scene
- **THEN** the main menu shows, the tablet's video stops and the scene's memory is released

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

### Requirement: The masked man's hands rest on what they touch
The masked man SHALL sit at ease in every shot, his arms resting on what is under them and never held out stiffly in the
air. A hand that rests on something SHALL lie within 2 cm of it, and no part of his hands SHALL pass into the couch, the
coffee table, the phone or the tablet, beyond the give of a cushion under a resting hand (about a centimetre).

#### Scenario: Leaning back on the couch
- **WHEN** a shot shows him leaning back with his arms spread
- **THEN** his right hand lies on top of the couch back and his left on the armrest, his arms bent and relaxed, and neither hand floats or sinks into the cushion

#### Scenario: Leaning forward to watch the tablet
- **WHEN** a shot shows him leaning forward to watch the tablet
- **THEN** his forearms rest on his knees and his hands hang loose over them

### Requirement: His finger lands on the phone's buttons
In the close-ups of his hand on the phone, his index finger SHALL come down onto the button the call needs, the answer
button and then the end button, and SHALL be off the phone before each tap. His other fingers SHALL stay clear of the
phone and the table.

#### Scenario: Answering and hanging up
- **WHEN** a close-up of his hand shows a tap on the phone
- **THEN** his index finger hovers over the phone, comes down onto the button the call needs and lifts again, while his other fingers stay tucked clear of the phone and the table

### Requirement: His head sits level and his mask faces the room
His head SHALL sit level, not canted toward a shoulder, except where a set movement cocks it. In every shot that focuses
on his mask, the mask SHALL tip down at most 20° from level, so the shot shows the mask and not the top of his head. The
shot past his shoulder SHALL show the whole tablet, with nothing of him in front of its screen.

#### Scenario: Regarding the phone in a single
- **WHEN** a single of him plays while he looks at the phone
- **THEN** his head tips toward the phone by no more than 20°, sits level, and the camera sees the face of the mask

#### Scenario: Past his shoulder onto the tablet
- **WHEN** the shot past his shoulder shows the tablet
- **THEN** the tablet's screen is fully in view and no part of him passes into the tablet or the table
