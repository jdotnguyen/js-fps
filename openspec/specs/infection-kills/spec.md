# infection-kills Specification

## Purpose

Defines how a scripted infected death plays on camera: the kinds of kill, how the victim's body, voice, blood and sound
stay in step, and how the player can still see the victim while the gore covers the hand-off to the creature.

## Requirements

### Requirement: Three kinds of infected kill
A scripted kill SHALL name its kind: `grownInside`, `converted` or `mauled`. A `grownInside` kill SHALL leave the victim's own body as
a corpse and bring in a separate creature body. A `converted` kill SHALL turn the victim's body into an infected enemy. A
`mauled` kill SHALL have a creature that is already present kill the victim by hand, leaving her body as a corpse.

#### Scenario: Grown inside
- **WHEN** a `grownInside` kill finishes on a victim
- **THEN** the victim's body lies dead where it fell with a torn chest
- **AND** a creature body stands nearby and acts as an enemy

#### Scenario: Converted
- **WHEN** a `converted` kill finishes on a victim
- **THEN** the victim's own body is infected and acts as an enemy
- **AND** no separate creature body is spawned

#### Scenario: Mauled
- **WHEN** a `mauled` kill finishes on a victim
- **THEN** the victim's body lies dead where the attacker left it
- **AND** the attacker is the only creature body involved, and no creature comes out of the victim

### Requirement: The victim's body never visibly deforms into the creature
During a `grownInside` kill, the victim's body SHALL keep its human shape except for movement under the skin and the
chest tear. The creature SHALL first appear at the victim's chest during the burst.

#### Scenario: No stretched limbs
- **WHEN** a `grownInside` kill is at any beat before the burst
- **THEN** the victim's hands and forearms keep their rest-pose lengths

#### Scenario: Creature appears at the burst
- **WHEN** the burst beat starts
- **THEN** the creature body becomes visible at the victim's chest within the same second

### Requirement: Kill beats play in order
A `grownInside` kill SHALL play these beats in order: scratch, panic, glass (only if the victim faces a glass partition),
arch, burst, still, creature. The sequence SHALL be able to start other steps when each beat begins.

#### Scenario: Beat order
- **WHEN** the Lab B kill runs from start to end
- **THEN** the beats begin in the order scratch, panic, glass, arch, burst, still, creature

#### Scenario: Script reacts to a beat
- **WHEN** the burst beat begins
- **THEN** a sequence step waiting on that beat runs within the same frame

### Requirement: Beats follow their audio, with a time limit
A beat tied to a line or sound SHALL end when that audio ends. A beat SHALL also end after its time limit, so a missing or
failed recording never stops the kill. A beat SHALL instead be able to run a fixed length, ending at that length whether
its line or sound is shorter, longer or missing.

#### Scenario: Scream drives the arch
- **WHEN** a kill's beat waits on the victim's first scream, and the scream ends
- **THEN** the next beat begins

#### Scenario: Fixed beat ignores its audio
- **WHEN** the Lab B glass beat plays while Voss's scream is still sounding at the end of the beat's fixed length
- **THEN** the arch beat begins at that fixed length, and the scream plays on into the arch

#### Scenario: Missing recording
- **WHEN** a recording a beat waits for is missing
- **THEN** the beat ends at its time limit and the kill carries on to the next beat

### Requirement: Convulsion builds to the burst
The victim's convulsion SHALL be weakest at the scratch beat, rise through panic and arch, peak at the burst, and stop at
the still beat apart from at most two death twitches.

#### Scenario: Peak at the burst
- **WHEN** the convulsion strength is sampled at each beat
- **THEN** it is higher at arch than at panic, highest at burst, and zero during most of the still beat

#### Scenario: Bone crunch is seen
- **WHEN** a bone-crunch sound plays during the arch beat
- **THEN** the victim's spine, chest or neck jerks at the same moment

### Requirement: Movement under the skin
Before the burst, something SHALL visibly move under the victim's skin. It starts on one forearm during scratch and reaches
the chest by the arch beat. This SHALL work on any imported body model.

#### Scenario: Forearm crawl
- **WHEN** the scratch beat plays
- **THEN** a bulge moves along the victim's forearm towards the elbow

#### Scenario: Chest push
- **WHEN** the arch beat plays
- **THEN** the victim's chest swells outward from inside before the burst

### Requirement: Heavy blood that keeps the victim visible
The burst SHALL throw blood spray, flesh chunks and a growing floor pool. Blood on a glass partition between the player and
the victim SHALL run down the glass, and no splatter SHALL stay in the band from the victim's chest to head height.

#### Scenario: Blood stops on the glass
- **WHEN** blood from the burst reaches the Lab B glass
- **THEN** it stays on the gallery side of the room's interior, sticks to the glass, and runs down

#### Scenario: Clear view band
- **WHEN** the player looks through the Lab B glass from the gallery during the still beat
- **THEN** no blood splatter covers the glass between 1.1 m and 1.8 m above the floor

#### Scenario: Reduced gore
- **WHEN** the gore setting is reduced
- **THEN** the kill still plays every beat, with dark blood and fewer chunks

### Requirement: Blood reads red under the alarm light
From the glass beat to the still beat, a white light SHALL stay on the victim, so blood shows as red and not black while
the room's alarm lighting is on.

#### Scenario: Under the emergency tint
- **WHEN** the Lab B alarm lighting is on during the burst
- **THEN** the victim is still lit by a steady white light

### Requirement: Body sounds for the kill
A `grownInside` kill SHALL play recorded sounds for bone crunches, the flesh tearing, the burst, blood hitting glass and the
floor, and the creature. Each sound SHALL be played by name, and crunches and glass splats SHALL each have several variants.

#### Scenario: Repeated crunches differ
- **WHEN** three bone crunches play in the arch beat
- **THEN** no two of them in a row use the same recording

#### Scenario: Recording not yet generated
- **WHEN** a kill sound's recording does not exist
- **THEN** the kill plays without it and one warning names the missing sound

### Requirement: The creature stays behind the glass until it breaks out
After a `grownInside` kill behind a glass partition, the creature SHALL hammer on the glass where the victim stood, in
flurries of blows that are heard on the glass, until the level makes it escape. The escape SHALL happen in the dark: the
room's lights die, the creature is gone when they come back, and the room's ceiling vent is left open. The enemy the
player later fights SHALL be that creature (the same body), not a different infected.

#### Scenario: Pounding on the glass
- **WHEN** the Lab B kill has ended and the player watches from the gallery
- **THEN** the creature stands at the glass where Voss stood and hits it again and again, each blow sounding on the glass

#### Scenario: Forearms bang on the pane
- **WHEN** a blow of the pounding lands
- **THEN** both forearms swing forward together onto the pane, its wrists within 10 cm of the surface and its blades upright along the glass rather than pointing into it, with no part of either blade more than 5 cm through it

#### Scenario: Gone when the lights come back
- **WHEN** the Lab B escape plays and Lab B's lights come back on
- **THEN** no creature is in Lab B, Voss's body is still beside the glass, and Lab B's ceiling vent grate hangs open

#### Scenario: The fight is the creature
- **WHEN** the creature drops into R06 during the cover-me fight
- **THEN** it has the creature's body
- **AND** no other body is left in Lab B

### Requirement: The creature pounds from where it appears
Behind a glass partition, the creature SHALL appear on the spot it hammers from, square to the pane where the victim
stood, and SHALL NOT walk or slide before hammering. Its first blow SHALL follow as soon as it is on its feet.

#### Scenario: No step to the glass
- **WHEN** the creature has unfolded out of Voss's chest
- **THEN** it has not moved from the spot where it appeared, and its first blow lands within 1 s

#### Scenario: Clear of the window frames
- **WHEN** the creature hammers on the Lab B glass
- **THEN** it stands in the middle window bay, and its blades meet the pane between that bay's two frames

### Requirement: Voss looks and sounds like Voss
The Lab B researcher SHALL be Dr. Lena Voss on every run: one fixed female body. Lines spoken by her speaker SHALL move
her jaw and body and play from her head position.

#### Scenario: Same body every run
- **WHEN** the slice loads twice with different seeds
- **THEN** the Lab B researcher uses the same female body model both times

#### Scenario: Her line comes from her
- **WHEN** her line "Help me. Please. It's under my skin." plays
- **THEN** her jaw moves with the line
- **AND** the voice comes from her head position behind the glass, not from the centre of the screen

### Requirement: Kill beats can cue the score
A kill beat SHALL be able to fire a named score stinger at an authored time in the beat, the same way it fires sounds.

#### Scenario: Stabs on the palms
- **WHEN** the glass beat plays and Voss's palms hit the glass four times
- **THEN** a score stinger fires at each hit

### Requirement: Creature blows are reported
Each flurry of blows by a creature behind the glass SHALL raise one game event when it starts, so other systems can react
to it.

#### Scenario: Flurry starts
- **WHEN** the creature behind the Lab B glass starts a new flurry
- **THEN** one pound event fires naming the creature

### Requirement: A kill beat can play a captured clip
A kill beat SHALL be able to play a captured motion clip on the victim once, from its first frame to its last, at an authored speed that may change during the beat, then hold the last frame. The beat SHALL be able to end when the clip ends, and SHALL still end at its time limit.

#### Scenario: The beat ends with its clip
- **WHEN** a beat plays a 3 s clip at speed 0.75 and ends when the clip ends
- **THEN** the beat lasts 4 s and the victim holds the clip's last frame

#### Scenario: A missing clip never stops the kill
- **WHEN** a beat names a clip the victim's body does not have
- **THEN** a warning is logged once, the beat plays its authored poses instead, and the kill continues

### Requirement: A clip moves the body off the floor in place
While a beat plays a clip, the victim SHALL stay where the kill placed her and keep her facing at the start of the beat, unless the beat carries her along a route. Her body SHALL rise and fall with the clip, with no part of her body sinking into the floor and no pop at the start or end of the clip.

#### Scenario: Getting up from the floor
- **WHEN** a get-up clip plays on a victim lying on the floor
- **THEN** her hips rise from floor height to standing height and her feet end on the floor where she lay

#### Scenario: A route beat moves her
- **WHEN** a beat that names a route plays a clip
- **THEN** she travels along the route instead of staying where the beat started

### Requirement: Convulsion layers over captured motion
During a clip beat, the beat's convulsion and its `kick` events SHALL add to the clip's motion and SHALL NOT replace it. The convulsion SHALL read as spasms and tremor, not flicker, when seen through a 30 fps camera feed.

#### Scenario: Twitches during the rise
- **WHEN** a kick event fires on the victim's shoulder during a clip beat
- **THEN** her shoulder jerks and her body carries on with the clip

### Requirement: Priya rises with captured motion
In the slice's ending stinger, Priya's converted body SHALL get up from where she sits with a captured get-up that starts from a sitting position, played near its own speed with dead stops, without convulsion and with at most one lurch, then face the camera. Her rise SHALL NOT step through held poses.

#### Scenario: The stinger rise
- **WHEN** the ending stinger reaches Priya's rise (`?debug&slot=scratch&jump=stinger_priya`)
- **THEN** she gets up in one captured motion over at least 3 s, stopping partway, and then turns her head to face CAM 04

#### Scenario: Clear of the window
- **WHEN** the rise plays from her resting spot against the centre pane
- **THEN** no joint of her body goes nearer the pane than it was in her slump

### Requirement: A mauled attacker can notice someone behind the glass
A `mauled` style MAY name a `noticed` reaction that the attacker plays once while it approaches the victim. Two reactions are
defined. `stare`: the attacker stops, turns its head and body to a target (the player), holds still for an authored time,
and goes on. `orient`: see "A mauled attacker can orient to a sound". The reaction SHALL play at an authored point in the
approach unless a sequence brings it forward, SHALL play at most once per kill, and SHALL NOT change when any later beat
begins.

#### Scenario: Brought forward
- **WHEN** a sequence asks the attacker to notice before the authored point
- **THEN** the stare plays then, and does not play again at the authored point

#### Scenario: Fixed beat clock
- **WHEN** the same `mauled` kill runs once with the stare brought forward and once without
- **THEN** every beat after the approach begins at the same time in both runs

### Requirement: The attacker only takes hold when it has walked into reach
A beat in which the attacker first takes hold of the victim SHALL begin only once the attacker has walked to within arm's
reach of her. While a `mauled` kill runs, the attacker SHALL never be placed instantly at a new position; only a skip or a
restore may place it.

#### Scenario: Late arrival
- **WHEN** the attacker is still walking toward the victim when the plead beat's authored time runs out
- **THEN** the impale waits until it is in reach, up to the beat's time limit, and the attacker walks the rest of the way

#### Scenario: No snap
- **WHEN** the attacker's position is sampled every frame of a `mauled` kill that is not skipped
- **THEN** it never moves more than 0.3 m between two frames

### Requirement: The attacker is in contact with the victim
From the impale beat until the toss releases her, and again from the stab until the throw releases her, the attacker's body
SHALL stand within arm's reach of the victim's body. No blood from the attack SHALL start at a point more than 0.4 m from
the victim's body.

#### Scenario: No attack from across the room
- **WHEN** the distance between the attacker's holding blade or claw and the victim's body is sampled at each frame of the impale, carry, stab and roar beats, once the hold has drawn her in
- **THEN** it never exceeds 0.25 m

#### Scenario: Blood starts on her
- **WHEN** any spray, spurt or chunk is thrown during a `mauled` kill
- **THEN** it starts within 0.4 m of the victim's body

### Requirement: The throw lands where it is aimed
The throw beat SHALL release the victim and carry her body to a named point on a glass partition. Her head or shoulders
SHALL strike the pane at that point, and her body SHALL then slide down the pane to the floor and stay there. The throw SHALL
come from the side of the pane that faces the victim's room, wherever she stands when the kill starts, and no part of her
body SHALL cross the pane.

#### Scenario: Thrown from the wrong side
- **WHEN** a mauled kill against a pane starts with the victim on the far side of it from her room
- **THEN** the throw still lands her in her room, at the base of the pane

#### Scenario: The body stays on her side
- **WHEN** the throw beat and the still beat end
- **THEN** no joint of her body is past the pane's plane

#### Scenario: Thrown into the pane
- **WHEN** the throw beat ends
- **THEN** the victim's head or upper back touched the pane within 0.3 m of the aimed point
- **AND** her body comes to rest on the floor against the base of the pane, and is not moved again by the kill

### Requirement: Glass marks follow contact
During any kill, blood and damage on a glass partition SHALL appear only on the pane the victim touches, at the point where
her hand, head or body meets it. Handprints SHALL come from her hands; an impact crack and a blood splatter from a throw; and
a smear from her slide down the pane. No mark SHALL appear on a pane she did not touch.

#### Scenario: Only the struck pane
- **WHEN** the R08 kill has ended
- **THEN** the centre medbay pane carries blood and one crack
- **AND** the west pane and the medical bay door carry no blood and no crack

#### Scenario: Crack centred on the impact
- **WHEN** the throw strikes the pane
- **THEN** a single crack radiates from within 0.15 m of her head's point of contact

#### Scenario: Splatter at the impact
- **WHEN** the throw strikes the pane
- **THEN** blood spatter lands on the pane's surface around the point of contact, within 0.3 m of it, and runs down the pane from there
- **AND** a smear follows her body down the pane as she slides to the floor

### Requirement: Impact cracks look like broken safety glass
A crack on a glass partition SHALL look like struck safety glass: a crushed, frosted centre where the impact landed, fine
radial fractures from it crossed by rings, and clear glass between the fractures. The fracture lines SHALL catch the light, and
SHALL NOT read as a flat white drawing on the pane.

#### Scenario: Seen from the corridor side
- **WHEN** the player looks at a crack through the pane under the room's light
- **THEN** the centre is frosted, thin fracture lines run out from it with rings across them, and the glass between the lines stays see-through

#### Scenario: The light catches it
- **WHEN** the player moves sideways in front of the crack
- **THEN** the fracture lines brighten and dim with the viewing angle, as glass edges do

### Requirement: Blood looks like liquid
Blood thrown during a kill SHALL read as liquid: rounded drops of varied size in dark red, stretched along the way they fly,
falling under gravity. Drops that land on the floor, a prop or a glass pane SHALL leave a mark there. No blood SHALL show as
square or flat-coloured specks.

#### Scenario: Drops, not specks
- **WHEN** a spray or spurt is thrown and the player looks at it from 2 m
- **THEN** each visible drop is rounded with soft edges, drops differ in size, and fast drops are stretched along their path

#### Scenario: Drops leave marks
- **WHEN** blood drops from a kill land on the floor, the cart or a pane
- **THEN** a blood mark appears where they landed and stays after the drops are gone

#### Scenario: Reduced gore
- **WHEN** gore is set to reduced
- **THEN** the drops keep the same shape and are dark, with fewer of them

### Requirement: The Lab B kill runs on a fixed clock
From the moment Okafor's question ends, each beat of the Lab B kill from panic to the end of still SHALL begin at the same
time on every run, about 13 s in all. The squad's arrival, the frame rate, the physics settings and missing recordings
SHALL NOT move any beat, event, prop cue or sound.

#### Scenario: Different arrivals
- **WHEN** the drop runs once with the squad close behind Jay and once with them far behind
- **THEN** in both runs every beat from panic on begins at the same time after Okafor's question ends, to within one frame

#### Scenario: Different frame rates
- **WHEN** the kill runs once at 30 fps and once at 144 fps
- **THEN** each beat and each authored event happens at the same time after Okafor's question ends, to within one frame of the slower run

#### Scenario: Scream missing
- **WHEN** the scream recording is missing
- **THEN** the arch, burst and still beats begin at the same times as when it plays

### Requirement: A clip beat can carry the victim along a route
A beat SHALL be able to name a route of marks, each with the beat time at which she reaches it. While it plays she SHALL
travel along the route and reach each mark at its time, wherever her clip would have taken her. She SHALL never be placed
instantly at a new position, except by a skip or a restore.

#### Scenario: On her marks
- **WHEN** a route beat says she reaches a mark 2.0 s into the beat
- **THEN** her hips are within 0.1 m of that mark, measured across the floor, 2.0 s into the beat

#### Scenario: No snap
- **WHEN** her position is sampled every frame of a route beat that is not skipped
- **THEN** it never moves more than 0.15 m between two frames at 60 fps

#### Scenario: Clip missing
- **WHEN** a route beat names a clip her body does not have
- **THEN** she still travels the route on time with the beat's authored poses, and a warning is logged once

### Requirement: Her feet stay planted while a kill moves her
While a kill beat moves the victim across the floor, a foot in contact with the floor SHALL stay where it landed until it
lifts, and SHALL NOT slide or sink. Each time a foot lands, a footstep SHALL play from that foot, suited to the floor, and
heard as any other footstep.

#### Scenario: Planted foot
- **WHEN** her foot is in contact with the floor during the staged run
- **THEN** it moves less than 3 cm until it lifts, and its sole stays within 2 cm of the floor

#### Scenario: Footsteps heard
- **WHEN** her feet land during the staged run
- **THEN** one footstep plays from each landing foot, at the moment it lands

### Requirement: Voss's staged run to the glass
In the Lab B kill's panic beat, Voss SHALL be thrown forward by a jolt from inside into the bench beside her, sweep it
clear, double over and cough blood, push off, then crouch-walk to the glass holding her stomach with both hands: hips low,
bent well forward, head hung down, her forearms never sinking into her belly. From the bench she SHALL walk one straight
line to her spot at the pane, facing the way she walks, with no sidestep. Blood SHALL run from her mouth from the second
cough until she reaches the glass, and she SHALL gag twice on the way, a small spray of blood with each. The prep cart SHALL
stand in her way: she SHALL fall forward onto it with both hands on its rail and drive it ahead of her toward the glass until
it swings away to her left and goes over, clear of the rest of her walk, then let go and carry on to the glass. Where she
touches the bench or the cart, her hand or hip SHALL meet that surface.

#### Scenario: The actions in order
- **WHEN** the panic beat plays
- **THEN** she hits the bench, sweeps it, doubles over, pushes off, crouch-walks, falls onto the cart with both hands, pushes it over and reaches the glass, in that order

#### Scenario: Straight to the glass
- **WHEN** she walks from the bench to the glass
- **THEN** she stays within 5 cm of the straight line between them and never faces more than 10 degrees off the way she is going

#### Scenario: She pushes the cart over
- **WHEN** she reaches the cart
- **THEN** both her hands stay on its rail while it rolls at least 35 cm ahead of her toward the glass, upright, and it then goes over and comes to rest on its side to the left of her line

#### Scenario: Crouched to the glass
- **WHEN** she walks from the bench to the glass
- **THEN** her hips are at least 12 cm lower than when the run starts, she leans forward at least 28 degrees, and both hands stay at her stomach except while they push the cart

#### Scenario: Bleeding from the mouth on the way
- **WHEN** she has coughed blood over the bench and walks to the glass
- **THEN** blood drips from her mouth, falling from wherever her head goes, until she reaches the glass, and each of her two gags sprays a little more from her mouth

#### Scenario: Contacts touch
- **WHEN** her hand or hip strikes the bench, or her hands take the cart's rail
- **THEN** that part of her is within 5 cm of the surface at the moment of contact and does not pass through it

#### Scenario: Nothing walked through
- **WHEN** her body is sampled at every frame of the panic beat
- **THEN** no part of her passes through the bench, the gurney, the cart or the glass

### Requirement: Voss keeps the original Lab B timing

Voss's performance SHALL preserve the existing start condition, beat durations, route arrivals and cue times exactly, including prop contacts, blood, lighting, dialogue, sound and music. The performance SHALL add no waits or impacts. All times below are seconds from the start of panic when Okafor finishes his question. The existing timeout still applies if his line is missing.

#### Scenario: Compare the original and revised drop

- **WHEN** comparing both runs of the slice01 `jump=drop` browser check **Voss's Final Moments** on the same game clock
- **THEN** the bench push-off starts at 1.95, the gags sound at 2.60 and 3.70, the cart is struck at 4.30 and crashes at 5.35, and Voss arrives at her window mark at 6.40
- **AND** glass begins at 6.50, the left, right, left and right strikes land at 6.90, 7.30, 7.70 and 8.10 with their existing prints, sounds and score accents, and the arch begins at 10.10
- **AND** burst, still and creature begin at 12.50, 13.10 and 14.90 respectively, with every intervening cue unchanged and the existing escape, blackout and draw following as before

### Requirement: Voss carries her failing balance to the window

From push-off through the first strike Voss SHALL visibly struggle to support her weight. She SHALL retain her straight crouched route, stomach hold, two-handed cart push and grounded steps. She SHALL reach the pane in the same movement, without straightening into a waiting pose or raising both arms together in preparation.

#### Scenario: The cart swings away

- **WHEN** watching the approach from the aisle in the slice01 `jump=drop` browser check **Voss's Final Moments**
- **THEN** the two gags briefly fold her over her supporting leg, her weight drops onto the rail and she nearly loses her balance when the cart rolls out from under her
- **AND** she gathers her hands back to her stomach and takes the last steps low, with her head trailing the effort of recovering her balance

#### Scenario: A hand catches her

- **WHEN** watching the last step from the side in the slice01 `jump=drop` browser check **Voss's Final Moments**
- **THEN** her leading foot takes her weight, her knees remain bent and her left hand reaches the glass ahead of the right
- **AND** the elbow yields under her momentum as her chest closes the distance, without an early slap, an upright snap or a foot skating backwards

### Requirement: Voss appeals to Okafor through four distinct strikes

Voss SHALL find Okafor with her gaze and make four recognisably different efforts to reach him. Her palms SHALL meet the lab face at the visible marks. Her supporting foot SHALL stay planted under load and her arms SHALL absorb the impacts without stretching, crossing the glass or shaking loose from held contact. Her face and chest SHALL remain readable.

#### Scenario: The blows change purpose

- **WHEN** watching the glass from beside Okafor at normal speed in the slice01 `jump=drop` browser check **Voss's Final Moments**
- **THEN** the first slap catches her fall, the second deliberately calls to him, the third comes from a desperate turn of her shoulder and ribs, and the fourth barely reaches with what strength she has left
- **AND** the change in effort is legible with sound muted, with a different preparation and recovery for each blow

#### Scenario: The doctor cannot get close

- **WHEN** Jay occupies Okafor's approach in the slice01 `jump=drop` browser check **Voss's Final Moments**
- **THEN** Voss directs her appeal towards the doctor where he stands, without a sudden head turn, a delayed strike or any forced movement of Jay

### Requirement: Voss struggles to stay conscious at the pane

In the existing two seconds between the final strike and the arch, Voss SHALL keep trying to hold herself up and look at Okafor as her strength fails. The loss of voluntary control SHALL be visible before the arch takes over, without a fifth strike, a premature collapse or an early reveal of the creature.

#### Scenario: She tries to breathe

- **WHEN** viewing the last hold from the middle and side panes in the slice01 `jump=drop` browser check **Voss's Final Moments**
- **THEN** her hands take the load as her knees soften, her ribs start a breath she cannot finish and a local spasm interrupts her effort to hold the doctor's gaze
- **AND** her fingers and wrists yield against the pane before release, her feet stay grounded and the arch takes over continuously without a return to standing idle

### Requirement: Kill jolts keep their authored response
A kill's `kick` events SHALL jolt the victim with the scripted response the kill beats were authored against: the struck
joint and at most two of its parents, the push falling to under half at each, on its own spring, and never more than
1 rad on any joint. Death spasms, an enemy's melee swing and the heavy slam SHALL use the same response. Gunshot hit
reactions SHALL use a separate response, and retuning it SHALL NOT change any kill.

#### Scenario: Combat hits retuned
- **WHEN** gunshot hit reactions are made livelier
- **THEN** Voss's burst and Priya's surveillance rise move exactly as before, with no arms thrown out and no head whiplash from a jolt to the chest

#### Scenario: The strongest jolt
- **WHEN** Voss's burst jolts her chest at strength 2.5
- **THEN** no joint swings more than 1 rad from the jolt

### Requirement: A kill victim's scream moves her jaw with its loudness
While a kill's victim screams a recorded line, her jaw SHALL open with the recording's loudness: wider when it is louder
and almost closed in its gaps and breaths, with a fast tremble at its loudest. Without a recording, the scream SHALL play
the usual open-mouthed scream.

#### Scenario: Peak of the scream
- **WHEN** Voss's scream is at its loudest
- **THEN** her jaw is at least 80% of its widest and trembles

#### Scenario: A breath in the scream
- **WHEN** the scream's loudness falls below a fifth of its peak for more than 0.15 s
- **THEN** her jaw closes to less than 30% of its widest within 0.1 s

#### Scenario: No recording
- **WHEN** the scream recording is missing
- **THEN** her jaw holds the usual scream opening for the line

### Requirement: Voss falls back from the creature
After the burst, Voss SHALL recoil straight back from the glass and fall backward to the floor, face up, her head away
from the pane, so the creature that came out of the front of her torso is left standing in the space she gives up. She
SHALL end clear of the spot the creature stands on, and a restored or skipped kill SHALL leave her in the same place.

#### Scenario: Falls back from the glass
- **WHEN** the burst and still beats play
- **THEN** her hips move only away from the pane, more than 1 m in all, no joint of hers crosses the pane, and no part of
  her passes through the bench, the gurney or the cart
- **AND** she comes to rest on the floor face up, her head at least 0.3 m farther from the pane than her hips

#### Scenario: Out of her front
- **WHEN** the creature first appears in the burst
- **THEN** its head is in line with her chest, at her chest's height, and on the pane's side of her chest
- **AND** her chest never comes back in front of its head toward the pane, and by the end of the burst the creature's head
  is at least 0.4 m in front of her chest

#### Scenario: Room for the creature
- **WHEN** the creature stands to pound on the glass after the kill
- **THEN** no part of Voss's body is within 0.3 m of its feet

#### Scenario: Restored in place
- **WHEN** the drop is restored from a checkpoint taken after the kill
- **THEN** Voss lies where a played kill leaves her, her hips within 5 cm of that spot

### Requirement: A mauled attacker may be a rigged creature
A `mauled` kill's attacker SHALL be either a humanoid creature body (as in R08) or a rigged creature such as the Stalker. A
rigged attacker SHALL walk, haul, drag, pose, perform, look and grip through its own gait and rig, with its kill joints
taken from its joint map. It SHALL meet the same rules as a humanoid attacker: it takes hold only in reach, is never placed
except by a skip or a restore, and keeps contact while it holds.

#### Scenario: The Stalker takes hold
- **WHEN** a `mauled` kill with the Stalker as attacker reaches a beat that starts `inReach`
- **THEN** the beat begins only once the Stalker stands within the beat's reach of the victim, having walked there, and its position never moves more than 0.3 m between two frames

#### Scenario: An ankle drag
- **WHEN** the Stalker grips a victim's ankle and drags her to a mark
- **THEN** the ankle stays within 0.1 m of the Stalker's mapped gripping hand at every frame of the drag, and the rest of her body trails along the floor behind it

#### Scenario: A grip on a part beyond the claw's reach
- **WHEN** a Stalker kill grips a part of the victim that its claw cannot reach from where it stands, within 2.5 m of travel, and no walk order holds it
- **THEN** the Stalker lunges so its claw lands on the part at arm's length in front of it, the victim is not drawn toward the claw while it lunges, and once it lands the claw holds within 0.25 m of the part

#### Scenario: Pinned on the floor
- **WHEN** the Stalker pins a victim lying on the floor
- **THEN** its mapped holding hand stays within 0.25 m of her chest for the whole hold, and no blood from the attack starts more than 0.4 m from her body

#### Scenario: R08 is unchanged
- **WHEN** the R08 kill runs with its humanoid creature attacker
- **THEN** every beat, grip, hold and blood placement happens as before this change

#### Scenario: Missing attacker model
- **WHEN** a Stalker kill starts before the Stalker's model has loaded, or with no Stalker in the level
- **THEN** a warning names the kill and the attacker, and the kill lays down its end state as a skip would

### Requirement: A mauled attacker can orient to a sound
A `mauled` style SHALL be able to name `orient` as its `noticed` reaction, for blind creatures. The attacker snaps its head
toward a mark (where a sound came from), holds for the authored time, and turns its body only if the reaction says so. Like
`stare`, it plays at most once and never moves a later beat.

#### Scenario: Glass falls behind the victim
- **WHEN** a sequence asks the Stalker to notice at a mark where a glass just broke
- **THEN** its head reaches the mark's direction within 0.2 s, it holds for the authored time, and the next beat begins at its authored time

### Requirement: The victim's voice follows the beats
A `mauled` kill SHALL let each beat name the victim's line or sound. In the R08 kill she SHALL scream as she is thrown,
cut off as she lands; whimper as she crawls; scream once at the down-stab; and make no voiced sound from the roar to the
end of the kill.

#### Scenario: Cut off by the landing
- **WHEN** her body lands from the toss
- **THEN** any line she is speaking stops within 0.2 s

#### Scenario: Silent on the blade
- **WHEN** the roar beat begins
- **THEN** no scream, whimper or word from her plays for the rest of the kill

### Requirement: The attacker holds the victim on its blade
While the attacker holds the victim, the held part of her body SHALL stay at the attacker's hand or claw, and the rest of her
body SHALL hang from that point. In the R08 kill she SHALL be held impaled through the torso on its blade during impale and
carry, and pinned on its blade by the back during stab and roar.

#### Scenario: Carried on the claw
- **WHEN** the attacker lifts her during the carry beat
- **THEN** the victim's torso stays within 0.1 m of the attacker's blade at every frame

#### Scenario: Raised for the roar
- **WHEN** the roar beat plays
- **THEN** the victim's torso stays within 0.1 m of the attacker's blade while the blade rises, and her body is lifted off the floor

### Requirement: Mauled kill beats play in their authored order
The R08 `mauled` kill SHALL play these beats in order: plead, beg, windup, impale, carry, toss, crawl, stab, roar, throw,
still. During plead the victim backs away and the attacker walks to her. The toss SHALL throw her off the attacker's blade
onto the floor; it SHALL NOT strike glass. Other `mauled` styles (such as the Stalker's) SHALL play their own authored
beats in the order their data lists them. As with other kinds, a sequence step SHALL be able to start when each beat
begins.

#### Scenario: Beat order
- **WHEN** the R08 kill runs from start to end
- **THEN** the beats begin in the order plead, beg, windup, impale, carry, toss, crawl, stab, roar, throw, still

#### Scenario: Tossed onto the floor
- **WHEN** a toss event names a floor mark and a flight time
- **THEN** the victim's body leaves the attacker's hold, follows an arc to that mark over that time, never moving more than 0.5 m between two frames, and rests on the floor there
- **AND** her landing counts as an impact: her voice is cut and a sequence step waiting on the impact runs within the same frame

#### Scenario: Script reacts to an impact
- **WHEN** an impact lands
- **THEN** a sequence step waiting on that impact runs within the same frame

#### Scenario: Another mauled style
- **WHEN** a Stalker `mauled` style lists the beats freeze, strike, pin, still
- **THEN** they begin in that order, each when the one before it ends

### Requirement: The view to her stays clear
Until the throw beat, no blood on the centre pane SHALL cover the straight line from the middle of the viewing strip to the
victim's head where she lands from the toss and where she crawls. Gore SHALL stop at the pane's own face and never show on
the player's side.

#### Scenario: Watching the crawl
- **WHEN** the player looks through the centre pane at her from the viewing strip during the crawl and the stab
- **THEN** her head and the attacker's arm are not hidden by blood on the glass

#### Scenario: Nothing on Jay's side
- **WHEN** any blood is thrown during the R08 kill
- **THEN** none of it appears on the corridor side of the medbay glass

### Requirement: The infection can come on gradually in a kill
A kill beat SHALL be able to bring the victim's infection to a stage over an authored time, rising smoothly from the stage she is at. Without a time, the stage SHALL apply at once, as before. A skipped or restored kill SHALL leave her at the final stage.

#### Scenario: Over time
- **WHEN** a beat brings an uninfected victim to stage 3 over 6 s
- **THEN** her stage rises without a jump and reaches 3 after 6 s

#### Scenario: Skipped partway
- **WHEN** the kill is skipped while the infection is still coming on
- **THEN** she is left at stage 3

### Requirement: A kill can keep an infected body calm
A kill style SHALL be able to keep its victim's infected body calm: the crooked posture and slack jaw still show, with no random head jerks, spasms, jaw chatter or restless hands. Every other infected body SHALL move as before, and the calm SHALL end with the kill.

#### Scenario: Calm while the kill plays
- **WHEN** a calm kill holds its victim at stage 3 with no authored movement
- **THEN** her joints stay still in the crooked posture

#### Scenario: Others unchanged
- **WHEN** an infected enemy or a kill without this setting plays
- **THEN** its head jerks and spasms happen as they do today
