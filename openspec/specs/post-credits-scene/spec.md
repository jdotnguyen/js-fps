# post-credits-scene Specification

## Purpose
Defines the "Two weeks before" scene that plays inside the end credits after the slice: Director Hale making the deal
with the masked man topside, its shots and focus, its cast, dialogue and sound, and how it starts and ends.

## Requirements

### Requirement: The scene plays only in the credits after the slice
The scene SHALL play once, between the last JUSTIN NGUYEN headline card and the scrolling credits, in the credits that
open when the slice ends. Credits opened from the title menu SHALL NOT play it.

#### Scenario: Finishing the slice
- **WHEN** the slice ends and its credits show the four JUSTIN NGUYEN cards
- **THEN** the scene plays after the last card fades out, and the scrolling credits start after it

#### Scenario: Credits from the title menu
- **WHEN** the player opens Credits from the title menu
- **THEN** the headline cards lead straight into the scrolling credits with no scene

### Requirement: It opens on a "TWO WEEKS BEFORE" card
After the last headline card, the screen SHALL be fully black, then "TWO WEEKS BEFORE" SHALL fade in and out on black
before any picture of the scene shows. The scene's first picture SHALL then fade in from black.

#### Scenario: The opening
- **WHEN** the last headline card has faded out
- **THEN** the screen holds black, "TWO WEEKS BEFORE" fades in and out, and the loft fades in from black

### Requirement: The setting and staging
The scene SHALL take place in a Japanese loft closed on all four sides. A man in a black suit wearing a red oni mask SHALL
sit on the couch section in front of the painting of a Japanese woman, one arm along the couch back and the other on the
armrest, except in the close-up, where he sits up straight. Director Hale SHALL stand facing him at a conversational distance and SHALL NOT sit.

#### Scenario: Looking toward the open corner
- **WHEN** any shot looks toward the side of the room the source model leaves open
- **THEN** a wall fills it and no empty space or sky shows

#### Scenario: The masked man's body
- **WHEN** the masked man is shown in any shot
- **THEN** his face is fully covered by the mask, and the mask stays fixed to his head as it moves

### Requirement: Shot A comes into focus as the camera settles
The first shot SHALL look past Hale's back at the masked man, with the painting behind him. The camera SHALL rise in an
arc from Hale's right at about knee height to his left at about head height. It SHALL settle on the master framing: the
masked man in the centre of the frame under the painting, and Hale's shoulder at its right edge. The picture SHALL start
blurred and SHALL be in focus on the masked man when the camera settles.

#### Scenario: Watching shot A
- **WHEN** the loft fades in
- **THEN** the camera arcs from low on Hale's right to head height on his left, the blur clears as it goes, and the mask is sharp and centred when the camera stops

### Requirement: Shot B pulls focus onto Hale
A reverse shot SHALL look past the masked man's shoulder at Hale, with the shoji screens behind him. The first cut to it
SHALL open with Hale out of focus, then the focus SHALL pull onto Hale, leaving the masked man's shoulder and mask out of
focus in the foreground. Later cuts to it SHALL open with Hale already in focus. Hale's jaw SHALL move with his lines in
this shot.

#### Scenario: The rack focus
- **WHEN** the scene cuts to shot B for the first time
- **THEN** Hale is soft at first, then comes into focus while the shoulder in the foreground goes soft, before his next line starts

#### Scenario: Returning to shot B
- **WHEN** the scene cuts to shot B again
- **THEN** Hale is in focus from the first frame

### Requirement: The scene cuts like a film conversation
The scene SHALL cut among the master framing, single shots of the masked man at two sizes, and the reverse onto Hale. It
SHALL NOT cut between two shots of the same framing. It SHALL mostly stay on the masked man and cut to Hale for his key
questions. It SHALL hold on Hale's face while the masked man says "They're resting." and "Then it was routine." Lines
SHALL follow each other closely, except for deliberate pauses before "The fourth was warm.", "...What do I get?" and
"...Yes."

#### Scenario: The masked man answers off screen
- **WHEN** the masked man says "They're resting."
- **THEN** the picture shows Hale's face, and the masked man's shoulder moves in the foreground

#### Scenario: No dead air between lines
- **WHEN** a line ends and it is not followed by one of the three deliberate pauses
- **THEN** the next line starts within about half a second

### Requirement: The speaker over the shoulder moves
Whoever speaks as the foreground edge of a shot SHALL visibly move while speaking: Hale through his speech gestures, the
masked man through small head and hand movements set in the scene's data. The masked man's arms SHALL stay on the couch
back and the armrest, except for those set movements.

#### Scenario: Hale at the edge of the master
- **WHEN** Hale speaks while the master framing shows him as a shoulder at the right edge
- **THEN** his head and shoulder move with the line

### Requirement: The scene ends on the mask and a bass hit
After Hale's "...Yes.", the last shot SHALL be a close-up straight on to the mask, at its height, with the
masked man sitting up straight. It SHALL slowly push in while the masked man speaks his last line and tilts his head
toward the camera. On the cut after it, a deep bass hit SHALL play and the
screen SHALL go black at the same instant, and the lounge music SHALL stop on that instant.

#### Scenario: The ending
- **WHEN** the masked man finishes "Thank you, Director. TAG appreciates you."
- **THEN** the bass hit, the cut to black and the end of the lounge music happen together, and the scrolling credits start from black about 2 s later

### Requirement: The dialogue
The two SHALL talk about the trench expedition, the four cores and the warm fourth core, Lab B's culture work, Okafor's
questions, what happens if it gets out, and the second core on the Halcyon, and Hale SHALL agree. Every line SHALL show as
a subtitle when subtitles are on. The masked man SHALL be subtitled "Topside" and SHALL never be named.

#### Scenario: Subtitles on
- **WHEN** subtitles are on during the scene
- **THEN** each line shows in time with its audio, under "Topside" or "Director Hale"

### Requirement: The masked voice is distinct and understandable
The masked man's lines SHALL be pitched down from a voice the cast already uses and processed to sound spoken through a
hard mask, so that he does not sound like any other character. Every processed line SHALL still pass the project's
spoken-word check against its subtitle.

#### Scenario: Checking a processed line
- **WHEN** the word check runs on a processed masked line
- **THEN** it passes against the line's subtitle

### Requirement: A lounge track plays faintly in the room
A lounge track distinct from the station radio's SHALL play quietly in the loft from the moment the picture fades in, well
under the dialogue, without the cheap-radio effect, until the bass hit stops it.

#### Scenario: Under the dialogue
- **WHEN** a line plays over the lounge track
- **THEN** the music stays faint and the line is clearly heard

### Requirement: A crowd murmurs beyond the shoji
The station Commons' conversation murmur SHALL play very faintly in the loft, muffled as if through the shoji from a
gathering beyond them, from the moment the picture fades in until the bass hit, which cuts it with the lounge music. It
SHALL sit below the lounge track.

#### Scenario: Under the music and the lines
- **WHEN** the lounge track and a line play over the crowd
- **THEN** the crowd is heard only as a dull murmur, without words, under both

### Requirement: Light comes in through the shoji
The loft's shoji panels SHALL light the room as windows lit from outside: light SHALL pass through their paper and not
their lattice, so the lattice's shadow falls across the floor, the furniture and the two men. The paper lanterns and the
ceiling strip SHALL also light the room, and the bodies SHALL cast shadows on the couch and the floor.

#### Scenario: The wide room
- **WHEN** the room is seen in shot A
- **THEN** the shoji lattice's shadow lies across the floor and walls, and the lanterns light pools around themselves

### Requirement: Reduced motion keeps the focus and drops camera moves
With reduced motion on, the camera SHALL NOT arc or push in: each shot SHALL hold its final framing. The blur clearing in
shot A, the focus pull in shot B, the mask's head tilt and the masked man's other set movements SHALL still play.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the scene plays
- **THEN** the camera never moves within a shot, and the focus changes, the head tilt and the masked man's movements still play

### Requirement: The scene loads without a visible stall
The scene SHALL load its assets while the headline cards play, and SHALL start without a visible stall. If its assets are
not ready when the last card ends, the screen SHALL hold black until they are. If they fail to load, the scene SHALL be
skipped and the scrolling credits SHALL start.

#### Scenario: Assets fail
- **WHEN** an asset of the scene fails to load
- **THEN** the credits go straight from the headline cards to the scrolling credits with no error on screen

### Requirement: The scene frees everything it loaded
When the scene ends, or the credits close during it, every texture, model and sound the scene loaded SHALL be freed.

#### Scenario: Closing mid-scene
- **WHEN** the player presses Escape during the scene
- **THEN** the main menu shows and the scene's memory is released
