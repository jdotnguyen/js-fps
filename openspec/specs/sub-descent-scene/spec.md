# sub-descent-scene Specification

## Purpose
Defines Episode 2's opening cutscene: Josh Burrill alone in a descending personnel sub, taking a call from TAG that the
player hears only his side of. It is seen entirely from inside the sub, mostly over his shoulder through its forward
viewport, from the first picture of the black water to the cut to black as the sub docks in the moon pool.

## Requirements

### Requirement: It is Episode 2's opening cinematic
Episode 2's manifest SHALL name Sub Descent as its opening cinematic (`opening-cinematic`). It SHALL play after Episode
2's cold open and last about 45-55 s from its first picture to the cut to black.

#### Scenario: Episode 2 new game
- **WHEN** a new game of Episode 2 starts from the episode list and its cold open ends
- **THEN** Sub Descent plays, then the game fades into play

### Requirement: It stays inside the sub
Every shot SHALL be inside the sub's cabin. No shot SHALL show the sub from outside, including at the docking.
The personnel sub's exterior in the [research wing](../research-wing/spec.md) SHALL fit around the cabin at its
original scale and follow the cabin's layout for the bow viewport, two port-side portholes, and aft hatch.

#### Scenario: Any shot
- **WHEN** any shot of the cinematic plays
- **THEN** the camera is inside the cabin

### Requirement: It opens over his shoulder
The first picture SHALL fade in from black over Josh's shoulder, looking out through the sub's forward viewport at
near-black water lit only by the sub's own lamps. Their beams SHALL show in the water, with marine snow, plankton and a
few fish turning through them. The water and lamps SHALL look as they do outside the station's windows
(`exterior-ocean`). His head and shoulder SHALL be dark in the foreground.

#### Scenario: The first picture
- **WHEN** the cinematic fades in
- **THEN** the lamps' beams are the only light outside, with life moving through them and black water beyond, seen past
  Josh's head and shoulder

### Requirement: The sub moves through the water
Through the viewport, the water SHALL be seen moving past the sub as it descends: snow, plankton and fish drift past, and
rock of the trench wall passes to one side. The motion SHALL never show a seam, a repeat or an edge. Near the end, the
station SHALL come into view ahead and the motion SHALL slow to a stop as the sub docks.

#### Scenario: Watching the viewport
- **WHEN** an over-the-shoulder shot holds for several seconds
- **THEN** things outside pass the sub steadily, and no object pops in, vanishes or repeats in view

#### Scenario: Arriving
- **WHEN** the station comes into view
- **THEN** the motion outside slows and stops as the sub reaches the moon pool

### Requirement: His face stays hidden until the docking
No shot before the docking SHALL show Josh's face. While he speaks he SHALL be seen from behind, over his shoulder, or
not at all.

#### Scenario: While he talks
- **WHEN** Josh speaks a line
- **THEN** his face is not in frame

### Requirement: The setting and staging inside
Josh SHALL sit alone in the sub's front seat, facing its forward viewport, in his travelling clothes. He SHALL wear an
earbud in one ear, and his phone SHALL lie face-up on the console in front of him. His hands SHALL rest still; he SHALL
NOT hold anything. A sealed TAG case SHALL sit beside him. Behind him his papers SHALL lie fanned on a fold-down table
under a small lamp, the folder they came from open and empty on the bench, and his provisional station badge on its
lanyard on the table by them. The badge SHALL carry no photo of him.
The sub's passenger manifest SHALL be clipped to the console beside the phone. No other person SHALL be seen. He SHALL
change posture only across a cut.

#### Scenario: The opening shot
- **WHEN** the first over-the-shoulder shot plays
- **THEN** Josh's head with the earbud, the console and the viewport are in frame, and nobody else is

### Requirement: The papers on the table
Josh's papers SHALL lie fanned in a half circle on a table in the cabin, in a dim pool of lamplight, each sheet over the
edge of the one before and no sheet covering another's heading. They SHALL be two rejection letters for his past grant
applications from invented institutions, at the edge of the fan; his TAG offer letter with his name and a start date; a
lab report that is mostly blacked out; a station circular; a printed welcome email to him from Dr. Lena Voss; and a
missing-persons notice for the dive team of Episode 2's cold open, in text only, on top. He SHALL have marked them with a
yellow highlighter where they concern him (his post, Batch 47, his induction, Voss's line about the cold). What TAG hid
SHALL be under black bars; where a bar falls short, or a line was left plain, the words that show SHALL hint at what has
happened without explaining it: the lab report's "temperature above", the circular's coolant readings "to be logged, not
reported", Voss's "Lab B runs cold", and the notice's status, ringed in red by someone else's hand. TAG's sheets SHALL be
written in the passive voice.

They SHALL be seen in one run of still shots, the camera not moving in any of them: a wide of the table under the
caller's murmur, then brief close-ups on those four phrases back to back under Josh's next line, none of them on what that line names, and then back to him. None of these shots SHALL have depth
of field: every sheet in the picture is sharp. None of the papers SHALL name the threat or say where it came from, and
none SHALL name a real institution.

#### Scenario: The table
- **WHEN** the wide of the table plays
- **THEN** the fan is in the lamp's pool, the cabin dark round it, every heading showing, and his badge lies in front of it

#### Scenario: The close-ups
- **WHEN** a close-up on the papers plays
- **THEN** its phrase fills the picture, upright and sharp, the camera still, and it lasts under 2 s

#### Scenario: The notice
- **WHEN** the missing-persons notice is in frame
- **THEN** it is text only, with no photographs or empty photo boxes

#### Scenario: Nothing given away
- **WHEN** the lab report is in focus
- **THEN** its findings are blacked out but for two words, and it names no organism, sample source or place of origin

### Requirement: His own phone
His own phone SHALL lie face-up on the table among the papers, dark in their wide. Straight after the papers' close-ups
it SHALL be seen lit in a still close-up on its lock screen: older messages from Nick Cousineau, a detective, read in
order ("I looked into that TAG company you mentioned.", "Something's not right with them, Josh.", 10 missed calls,
"Call me back."), then a new one buzzing in under them: "I just got some information on the sample you said you were
bringing down there. DO NOT GO." Later Nick SHALL call, the phone buzzing on the table in a still shot; its screen SHALL
flash red, the scene SHALL cut to a still close-up of its 1% battery blinking, and the phone SHALL die. Josh SHALL never
look at it, and his call SHALL go on over all of it.

#### Scenario: The warning he never reads
- **WHEN** the scene cuts from the papers to his phone
- **THEN** Nick's older messages are read first, the new one buzzes in under them, and Josh's call goes on

#### Scenario: It dies
- **WHEN** Nick calls
- **THEN** the phone buzzes, flashes red, shows 1% blinking in a close-up and goes black before the scene returns to Josh

### Requirement: Light in the cabin
The cabin SHALL be lit by its instrument panels and a few dim practical fittings in warm colours, by cold light spilling
back through the viewport from the lamps' beams, by the phone's screen on the console, by a dim pool of light over
the case, and by a small lamp over the table of papers. Josh, the case and the fittings SHALL cast shadows in the cabin. Every light SHALL stay in the scene for the
whole cinematic; one that is not needed SHALL be dimmed, not removed.

#### Scenario: Lighting reads over the shoulder
- **WHEN** an over-the-shoulder shot plays
- **THEN** Josh's head and shoulder are a dark shape edged by the viewport's cold light and the panel's warm light

### Requirement: The phone's screen shows the call, not the caller
The phone's screen SHALL be lit for the whole call. It SHALL show an in-call screen with a running call timer and
signal bars. It SHALL NOT show a caller's name, number, photo or any other label. At the dropout, the bars SHALL fall to
none and the timer SHALL stop.

#### Scenario: The phone on the console
- **WHEN** the close-up of the phone plays
- **THEN** the lit in-call screen shows the timer running, and no caller is named

#### Scenario: The dropout
- **WHEN** the call drops
- **THEN** the screen's signal bars are gone and its timer has stopped

### Requirement: The manifest
The sub's passenger manifest SHALL list one passenger, Josh, with one holdall as his baggage, and SHALL declare no
cargo, while the sealed case sits beside him. Nothing in the scene SHALL point this out: no line mentions it, no focus
pull lands on the cargo line, and no shot lingers on it.

#### Scenario: A viewer paying attention
- **WHEN** the manifest is in focus
- **THEN** its cargo line can be read as "NIL" by a viewer who looks for it, and the shot moves on without stressing it

### Requirement: The shape at the edge of the light
Once, during the call, something very large SHALL slide past the sub along the edge of the lamps' light and be
gone, over about 6 s, heard and felt rather than seen: its sound and swell play under Nick's call on his phone, and no
shot is given to it (the user's note, 2026-12-03: its shot "didn't evoke any emotion"). As it passes, the beams SHALL dim where it blocks them, the snow SHALL swirl
in its wake and the sub SHALL rock slightly. It SHALL never be seen whole or in sharp detail. Josh SHALL NOT react to
it and SHALL keep talking. No line SHALL mention it.

#### Scenario: The pass
- **WHEN** the shape passes
- **THEN** its deep sound and the swell are heard while the picture holds still on his phone, and Josh keeps talking

### Requirement: The scene cuts like a film conversation
The scene SHALL cut among a few long shots: over-the-shoulder and behind-the-head shots of Josh, a wide of the papers
on their table and brief close-ups on them, his own phone, the phone on the console, a wide of him with the case beside him, and the
final shot of his face. Most shots SHALL move slowly: a slide, a pan or a push-in. It SHALL NOT cut between two shots
of the same framing.

#### Scenario: No repeated framing
- **WHEN** one shot cuts to the next
- **THEN** the two shots differ in framing

### Requirement: The pictures do not repeat the words
While Josh speaks, the shot SHALL be on him, but for the run of the papers and his own phone. A shot of an object SHALL
start under the caller's murmur or a silence (the run of the papers starts so, and its close-ups and his phone's follow
one another),
and SHALL NOT hold in focus anything named by a line playing over it: a pan may pass over it, but no frame with the
camera still or settling may show it sharp. No cut SHALL fall in the 0.6 s before one of
Josh's lines.

#### Scenario: A line names something in the cabin
- **WHEN** Josh says a line that names something in the cabin (the papers, Dr. Voss's email, the case or its seal)
- **THEN** the shot is on him or holds something else in focus, and it did not cut in just before the line

### Requirement: Depth of field guides the eye
Every shot but those of the papers SHALL have a shallow depth of field with one subject in focus, the subject
sharp for the whole shot. No shot
SHALL pull focus from one subject to another. While Josh speaks and is in the picture, he SHALL be the subject in
focus, his whole head sharp, and what lies past him soft. Sharp means as the depth of field draws it: under a tenth of
the shot's full blur.

#### Scenario: The phone
- **WHEN** the shot over the console plays
- **THEN** the phone is sharp from its first frame to its last, and the manifest beside it stays soft

#### Scenario: Josh speaks in the picture
- **WHEN** Josh says a line in a shot that has him in it
- **THEN** the back of his head, his ear and the earbud are sharp, and the viewport past him is soft

### Requirement: Josh's side of the call
Josh SHALL speak on the phone to someone at TAG who is never named. He SHALL thank them for the job after years of
rejected grants, confirm Batch 47 comes first, agree the readings go to TAG and not through Dr. Voss, say he will not
ask what it is for, and say the case is sealed and unopened. He SHALL never say "Topside" or name the bloom.

#### Scenario: What the player learns
- **WHEN** the call has ended
- **THEN** the player has heard Josh agree to report on Voss's lab and carry the case, and has not heard what either is for

#### Scenario: His voice
- **WHEN** Josh speaks
- **THEN** it is his cast voice, unprocessed except for the cabin's small-room sound

### Requirement: The caller is a murmur
Between Josh's lines, the caller SHALL be heard only as a faint, unintelligible voice bleeding from his earbud, whose
pace and pauses fit Josh's answers. No word of it SHALL be recognisable. With subtitles on, it SHALL show only as a
bracketed caption that does not say what is being said.

#### Scenario: Listening closely
- **WHEN** the caller's murmur plays at full voice volume
- **THEN** no word can be recovered from it, and with subtitles on it is captioned as an indistinct voice

### Requirement: The case stays a mystery
The case SHALL carry a TAG mark and a seal and SHALL stay closed throughout. Nothing in the scene SHALL say what is
inside it or who it is for. Its close-up SHALL be lit by a dim pool of light, not brightly.

#### Scenario: The case close-up
- **WHEN** the close-up of the case plays
- **THEN** its seal is intact and lit dimly from above, and its contents are not shown or named

### Requirement: The sound of the sub
From the first picture to the cut, a deep-sea ambience (open water heard through the hull: a low pressure drone and
faint distant life), the sub's motor hum and water rushing over the hull SHALL play under the dialogue. A sonar ping now
and then SHALL play over them, and early in the call a hull creak and a deep pressure groan; after "Batch 47 first" only
the pings (the user's note, 2026-12-03). His own phone SHALL be heard buzzing on the table: two short bursts for a text,
a burst in every 1.5 s while Nick calls, until it dies. All of it SHALL sound close and slightly boxy,
as heard inside the cabin. A deep, distant sound, heard through the hull, SHALL go with the shape's pass, over a
sub-bass swell that starts about a second before the shape is seen and dies after it has gone, with a layer high enough
to be heard on small speakers.

#### Scenario: Dialogue over the beds
- **WHEN** Josh speaks
- **THEN** his words are clearly understandable over the sub's sound at default volumes

#### Scenario: Never silent
- **WHEN** no line or one-shot is playing
- **THEN** the ambience, the motor and the water are still heard

### Requirement: The signal breaks up and the station comes into view
Near the end, the call SHALL break up: the murmur crackles and drops, and Josh is cut off mid-sentence. The cabin lights
SHALL flicker once, without a strobe, and not at all with reduced flashing on. Through the viewport, Thalassa's lights
SHALL come into view ahead.

#### Scenario: The call drops
- **WHEN** the station comes into view
- **THEN** the caller's murmur has stopped and Josh's last line is cut off

### Requirement: It ends on his face
The last shot SHALL face Josh from the console as the sub rises into the moon pool. He SHALL be silent. The moon pool's
light SHALL sweep slowly down through the viewport and across his face from top to bottom, showing it for the first
time, and SHALL keep going down him until his face is dark again before the clamps; until it reaches him, his face SHALL
be dark. The docking SHALL be heard as a rush of water and the clamps closing. The screen SHALL cut to black on the clamps, and the
sound SHALL finish over black before the fade into play (`opening-cinematic`).

#### Scenario: Before the light
- **WHEN** the last shot begins
- **THEN** Josh is a silhouette against the dim hull, his features unreadable, and the moon pool's light, soft-edged,
  falls on nothing above or behind him before it falls on his brow

#### Scenario: The reveal
- **WHEN** the last shot plays
- **THEN** Josh's face goes from dark to lit over at least 2 s as the light moves down it from his brow to his chin,
  stays lit for a moment, then goes dark again as the light moves on down him, and he says nothing

#### Scenario: The cut to black
- **WHEN** the clamps close
- **THEN** the screen is black and the remaining sound plays out before the game fades in

### Requirement: PS-3 cabin continuity
The bow SHALL carry the same industrial character as the personnel sub in the berth, with a layered pressure frame, service fittings and warm instruments surrounding the cold view into the trench.

#### Scenario: Cabin framing in the Sub Descent sandbox
- **WHEN** the over-shoulder and console shots play in `/sandbox/sub-descent.html`
- **THEN** the frame and fittings surround a clear ocean view, the lit control surfaces remain distinct from the phone and the phone screen is unobstructed
