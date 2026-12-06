# medbay-attack Specification

## Purpose
Defines the R08 medical bay scene as the player sees it: Priya runs from the squad into the medical bay and seals herself
in, the squad try and fail to reach her while she talks to Okafor over the intercom, then a creature kills her on the far
side of the glass while Jay, Okafor and Giles, shut in the dark security office, cannot reach her. Also covers the
aftermath and how the scene behaves when skipped or restored.

## Requirements

### Requirement: The attacker is a creature
The body that attacks Priya SHALL be the infected creature body used for the Lab B creature, not a human NPC look at an
infection stage.

#### Scenario: Not a scientist
- **WHEN** the attacker comes through the surgery door in R08
- **THEN** it has the creature body, with no lab coat or human outfit

### Requirement: Priya runs into the medical bay
Priya SHALL hide in the security office through the R06 cover fight. When Jay first enters the security office after the
fight, a cutscene SHALL play: Jay SHALL be held where he stands with the cutscene bars shown, the squad SHALL be brought into
the room behind him, and the view SHALL follow her as she panics and runs for the medical bay door, stumbling at least once.
She SHALL go through `D_R07_R08`, which SHALL close and seal right behind her, before Jay gets control back. As she starts to
run she SHALL shout "Don't shoot! Don't shoot!", and Okafor SHALL call after her as she reaches the door. Inside, she SHALL
stop and turn to face the door.

#### Scenario: She runs
- **WHEN** Jay enters the security office after the R06 cover wave is cleared
- **THEN** Priya runs from the security office into the medical bay through `D_R07_R08`, stumbling on the way

#### Scenario: She shouts, then he calls after her
- **WHEN** she starts to run
- **THEN** her "Don't shoot! Don't shoot!" begins within 0.5 s, and Okafor's "Hey- hey! It's us! It's us!" begins after it, no more than 0.5 s before she reaches `D_R07_R08`

#### Scenario: She turns at the door
- **WHEN** she is through `D_R07_R08`
- **THEN** she stops within 1.5 m inside the door, facing it, and does not go on to the beds

#### Scenario: The door seals behind her
- **WHEN** Priya is through `D_R07_R08`
- **THEN** the door closes and is sealed by the lockdown at once, and Jay and the squad cannot open it

#### Scenario: Jay sees her go
- **WHEN** she starts to run
- **THEN** Jay is held with the cutscene bars shown, a squadmate calls out, the view follows her, and the squad is in the room behind him

#### Scenario: Jay cannot follow her
- **WHEN** Jay tries to move during the run
- **THEN** he does not move on his own until the door has sealed behind her; the cutscene moves him 3-4 running steps after her, toward the door, and no further

#### Scenario: No waiting at the door
- **WHEN** Jay steps into the security office while the squad is still talking after the R06 fight
- **THEN** that talk stops at once and the cutscene starts

#### Scenario: Her name is kept
- **WHEN** the run plays
- **THEN** Okafor does not say her name

### Requirement: She waits in the medical bay
From her run until Okafor tells her to sit, Priya SHALL stay in the medical bay just inside `D_R07_R08`, in view through its
glass and away from the surgery door. The creature SHALL be heard in the surgery at least once before the attack and SHALL
NOT be seen.

#### Scenario: Seen through the glass
- **WHEN** control returns to Jay after her run
- **THEN** Priya is in the medical bay within 1.5 m of `D_R07_R08`, visible through its glass, and not in front of `D_R08_R08b`

#### Scenario: Something in the surgery
- **WHEN** Jay is in the security office before the attack
- **THEN** at least one creature sound plays from the surgery, and no creature is visible

### Requirement: Jay is shut in but free to move
When Jay enters the security office after her run, the scene SHALL begin. It SHALL wait until Jay and both squadmates are
inside, then seal `D_R06_R07`. From then until the aftermath ends, the player SHALL walk at a slow pace with looking free and
weapons on. The scene SHALL NOT move the player or hold him at a spot, and SHALL play the same wherever he stands.

#### Scenario: Sealed in
- **WHEN** the scene begins while Okafor is still in R06
- **THEN** while the bars are still up, after Jay has stepped in after her, both squadmates are placed just behind him inside the security office and `D_R06_R07` seals, so neither can be left on the R06 side

#### Scenario: Walking around
- **WHEN** the player walks during the attack
- **THEN** he moves at the slow pace, can go anywhere in the security office, and can fire

#### Scenario: Weapons with the bars
- **WHEN** the letterbox bars clear after Priya's run
- **THEN** Jay's weapons are enabled

#### Scenario: Not watching
- **WHEN** the player turns his back on the glass during the attack
- **THEN** every beat still begins at its normal time

### Requirement: The glass is armoured
The panes between the security office and the medical bay SHALL stop rounds. A hit SHALL leave a chip mark on the security
office side with a spark and a heavy thunk, and SHALL NOT pass into the medical bay. While the creature is in the medical
bay, a hit SHALL count as a bang for its notice. Shooting SHALL NOT change when any beat starts. Jay's rounds SHALL NOT harm
Okafor or Giles during the scene.

#### Scenario: Shooting the glass
- **WHEN** the player fires at the centre pane while the creature is in the medical bay
- **THEN** the round leaves a chip mark on the security office side and a thunk plays
- **AND** nothing in the medical bay is hit, the creature's notice counts it as a bang, and no shout from Jay plays for it

#### Scenario: The squad is not hit
- **WHEN** the player fires through Okafor or Giles during the scene
- **THEN** neither takes damage

### Requirement: Banging on the glass changes nothing
From the start of the scene until the creature's wind-up, an interact prompt on the medical bay glass SHALL let the player bang on it and shout any number of times.
Each bang SHALL thud on the glass and shake the view a little. A bang SHALL also play a short shout from Jay from a small
pool of lines, at most one every 2.5 s, and the shouts SHALL NOT use Priya's name. Apart from the attacker noticing him
(below), banging SHALL have no effect.

#### Scenario: Banging changes nothing
- **WHEN** the player bangs on the glass five times before the wind-up
- **THEN** five thuds play from the glass and the view shakes each time
- **AND** the glass does not crack, Priya is not saved, and the scene's beats up to the wind-up start at the same times as with no bangs; the wind-up comes as soon as the creature reaches her back, so a stare the bangs bring on holds it back by the stare, and every beat after it keeps its spacing

#### Scenario: Shouts do not pile up
- **WHEN** the player bangs three times within 2 s
- **THEN** three thuds play and at most one shout from Jay plays

#### Scenario: Prompt goes with the impale
- **WHEN** the creature's wind-up before the impale begins
- **THEN** the bang prompt is no longer offered

### Requirement: It walks past him
The creature SHALL walk from the surgery door along the glass to Priya, on the medical bay side of the panes, passing the
player's side of the room.

#### Scenario: Along the glass
- **WHEN** the creature comes out of the surgery
- **THEN** it walks past the medical bay door and along the panes to the west end, staying between the glass and the cart

### Requirement: It notices him once
On its walk the creature SHALL stop once, turn its head and body toward the player through the glass, and hold still for
about 1.5 s before going on. The player's first bang after it enters SHALL bring the stare forward; otherwise it SHALL
happen where its path comes closest to the player. It SHALL show no reaction to any later bang.

#### Scenario: Stare on the first bang
- **WHEN** the creature has entered the medical bay and the player bangs on the glass for the first time
- **THEN** within 0.3 s the creature stops and turns to face the player, holds still for about 1.5 s, then goes on toward Priya

#### Scenario: Stare without a bang
- **WHEN** the player never bangs on the glass
- **THEN** the creature stops and stares at the player at the point of its walk nearest him

#### Scenario: Only once
- **WHEN** the player bangs again after the stare
- **THEN** the creature does not stop, turn or look toward the player

#### Scenario: The beat timing holds
- **WHEN** the scene plays with an early stare and with the stare at its authored point
- **THEN** the impale begins at the same time in both

### Requirement: It reaches her by walking
The creature SHALL get to Priya by walking the whole way. While the attack runs, it SHALL never be moved instantly or appear
somewhere it did not walk to. The wind-up and the stab SHALL begin only when it stands within reach of her back.

#### Scenario: No jump
- **WHEN** the creature's position is sampled every frame from its entry to the end of the attack
- **THEN** it never moves more than 0.3 m between two frames

#### Scenario: In reach first
- **WHEN** the wind-up begins
- **THEN** the creature is already standing within arm's reach of Priya, behind her, on the side away from the glass

### Requirement: The door refuses
The partition between the security office and the medical bay SHALL include a glass medical bay door, sealed by the
lockdown: the door Priya sealed behind her. Okafor SHALL try that door when the rescue begins and again during the attack,
and the lockdown SHALL refuse him each time with the door's denied sound.

#### Scenario: Denied
- **WHEN** Okafor reaches the medical bay door during the attack
- **THEN** the door plays its denied sound and stays shut

#### Scenario: Denied on arrival
- **WHEN** Okafor first reaches the medical bay door after the squad enters the security office
- **THEN** the door plays its denied sound and stays shut, before the intercom is switched on

### Requirement: The stage and the lane stay clear
In the medical bay, the first instrument cart and its loose instruments SHALL be the only props within 2.5 m of the centre
pane. A path at least 1.2 m wide from the surgery door along the glass to the west end SHALL be free of props, so the
creature's walk, the carry and its exit do not route around furniture. Loose instruments SHALL NOT count as props for the
path, and SHALL NOT block or delay any walk, standing or fallen.

#### Scenario: Only the cart in front of the pane
- **WHEN** the level loads
- **THEN** no R08 prop other than the first instrument cart and its loose instruments has a collider within 2.5 m of the centre pane's face; the second cart's colliders are all farther than that

#### Scenario: Clear lane
- **WHEN** the creature walks from the surgery door to Priya
- **THEN** its path stays at least 0.6 m from every prop collider and never detours more than 1 m from the straight route

#### Scenario: Fallen instruments in the lane
- **WHEN** instruments lie on the floor after the carts go over
- **THEN** the creature walks back to the surgery on the same path and at the same time as with no instruments there

#### Scenario: Round the fallen cart
- **WHEN** the creature walks back to the surgery after the throw
- **THEN** its path stays clear of the first cart where it lies on its side

### Requirement: The rooms around the scene are dressed in place
Every prop in the security office, the armory, the medical bay and the surgery SHALL lie inside its room's inner wall faces,
and no prop SHALL stand in a door's opening or within 1.2 m in front of it. The medical bay SHALL read as a medical bay: beds,
vitals and medical storage, and no laboratory tanks. The armory rack holding the shotgun SHALL face the armory door.

#### Scenario: Nothing in the walls
- **WHEN** the level loads
- **THEN** every prop collider in R07, R07a, R08 and R08b lies within its room's inner wall faces

#### Scenario: Doors are clear
- **WHEN** the level loads
- **THEN** no prop collider lies within 1.2 m in front of `D_R06_R07`, `D_R07_R07a`, `D_R07_R09`, `D_R07_R08` or `D_R08_R08b` on either side

#### Scenario: The shotgun is in view
- **WHEN** the armory door opens and the player stands in the doorway on the security office side
- **THEN** the shotgun on its rack is in front of the player, with the rack facing the door

### Requirement: Everyone reacts
The scene SHALL carry lines from Priya, Okafor, Giles and Jay. Okafor SHALL say Priya's name exactly once in the scene, at
the impale. Giles SHALL say he cannot override the lockdown. Jay SHALL shout at the creature during the impale or the carry,
and speak once, quietly, after the throw.

#### Scenario: Her name once
- **WHEN** the scene plays from Priya's run to Okafor's last aftermath line
- **THEN** Okafor's spoken lines contain "Priya" exactly once, and it plays within 1 s of the impale beginning

#### Scenario: No other names from Okafor
- **WHEN** the scene plays from Priya's run to Okafor's last aftermath line
- **THEN** none of Okafor's lines contain "August", "Giles" or "Jay", except the kept carry line "The door. Jay, the door!"

#### Scenario: All four voices
- **WHEN** the scene plays without a skip
- **THEN** at least one line from each of the nurse, medic, engineer and player speakers plays

### Requirement: She lies where she was thrown
After the throw, Priya SHALL be a corpse lying on the floor where she landed at the base of the centre pane, in a pool of
blood that spreads around her. The creature SHALL leave her there and walk back into the surgery through the surgery door at
a steady prowl, never passing through a wall, and the surgery door SHALL close behind it.

#### Scenario: Left on the floor
- **WHEN** the throw beat ends
- **THEN** Priya's body stays at the base of the centre pane for the rest of the slice, and a blood pool grows around it

#### Scenario: It leaves through the door
- **WHEN** the creature walks from her body to the surgery
- **THEN** its path goes through `D_R08_R08b`, no part of it crosses a wall, and it is never placed instantly

#### Scenario: Out of the office
- **WHEN** control returns after the aftermath lines
- **THEN** `D_R06_R07` is no longer sealed

### Requirement: The aftermath belongs to Priya and Okafor
While the creature walks back to the surgery, Okafor SHALL go to the glass and put his hand on it. At the glass he SHALL
let out a long, tired exhale and a sniffle, clearly audible (no words). Once the surgery door has closed he SHALL, still at
the glass and after no more than a short beat, say "Gotta keep moving.". The intercom SHALL go off, and after a short beat
he SHALL say "Med lab's through there." He SHALL NOT walk back to the console first. No other line SHALL play in the
aftermath.

#### Scenario: Aftermath
- **WHEN** the creature turns to walk back into the surgery
- **THEN** Okafor walks to the glass, puts his hand on it and exhales and sniffles audibly
- **AND** once the surgery door has closed he says "Gotta keep moving." where he stands

#### Scenario: The last line
- **WHEN** "Gotta keep moving." has finished
- **THEN** the intercom goes off, he says "Med lab's through there." within about 2 s without walking to the console, and no other line plays before control returns

#### Scenario: Her cardigan
- **WHEN** the player looks through the centre pane from the viewing strip during the aftermath
- **THEN** Priya's cardigan is in view, draped on a chair in the medical bay

### Requirement: A rescue attempt comes before the creature
When the scene begins, Priya SHALL be standing just inside the medical bay door in the lit medical bay. The squad SHALL try
to reach her before the creature appears: Okafor at the door, Giles at the console. The creature SHALL come out of the
surgery only after the rescue's lines are done and the armory is open, and not before Jay has left the armory or 10 s have
passed.

#### Scenario: She is alive and talking first
- **WHEN** the scene plays without a skip
- **THEN** Priya and Okafor exchange at least eight lines before the surgery door opens

#### Scenario: Okafor goes to her at the door
- **WHEN** the rescue begins
- **THEN** Okafor walks to `D_R07_R08`, facing her through it, and Priya does not walk to the window

#### Scenario: The armory opens first
- **WHEN** the surgery door opens
- **THEN** `D_R07_R07a` is already open and Giles is no longer at its panel

#### Scenario: Jay is in the armory
- **WHEN** the rescue lines are done while the player is inside the armory
- **THEN** the surgery door stays shut until he steps out of the armory or 10 s pass, whichever comes first

### Requirement: Okafor checks her over and talks her down
Through the glass, Okafor SHALL ask Priya to show her hands and turn around, ask if anything scratched or bit her, and tell
her she is fine. After the surgery noise frightens her, her panicked breathing SHALL play with its caption, and Okafor SHALL
cut in over it within about a second with "Look at me. Not the door. Me.", then talk her down with "Sit down by the beds.
Breathe with me. In... and out.", and she SHALL answer "...Okay. Okay." on a shaky breath.

#### Scenario: Her own words back
- **WHEN** the tray falls in the surgery and her panicked breathing has started
- **THEN** Okafor's "Look at me. Not the door. Me." and "Sit down by the beds. Breathe with me. In... and out." play, then Priya's "...Okay. Okay."

#### Scenario: Her panic shows
- **WHEN** the tray falls in the surgery and she turns toward the surgery door
- **THEN** her panicked breathing plays from her and the subtitle "[fast, panicked breathing, a whimper]" shows

#### Scenario: He takes over quickly
- **WHEN** her panicked breathing starts
- **THEN** Okafor's "Look at me. Not the door. Me." starts within 1.2 s, while her breathing is still playing, and she turns to face him during that line

#### Scenario: No medical advice
- **WHEN** the scene plays from Priya's run to the creature coming out
- **THEN** no line contains "medical advice" or "That's my line"

#### Scenario: She sits
- **WHEN** Okafor tells her to sit
- **THEN** she walks to the west wall by the beds and sits there until the creature comes out

#### Scenario: The rescue is tight
- **WHEN** the scene plays from Priya's first line to the armory opening
- **THEN** no pause inside a line is longer than 0.6 s, except written beats, which are at most 1.0 s
- **AND** Giles walks to the console while Priya is speaking, and the span is no more than 80 s (about 78 s with no lines cut; accepted 2026-11-23)

### Requirement: She turns around when asked
When Okafor asks her to turn around, Priya SHALL turn on the spot with her hands still raised: slowly, after a hesitation.
She SHALL do neither before he has asked: her hands come up after "Show me your hands." ends, and the turn starts after
"Turn around." ends.
With her back to the glass she SHALL freeze briefly, facing the surgery door, then turn back more quickly. She SHALL lower
her hands when she answers.

#### Scenario: She turns around
- **WHEN** Okafor has said "Turn around."
- **THEN** Priya, hands raised, turns until her back is to the glass, holds facing the surgery door, and turns back to face
  him before "Anything scratch you?" ends
- **AND** her feet step through the turn rather than her body spinning in place

#### Scenario: Triage
- **WHEN** the triage section plays
- **THEN** Okafor's lines ask for her hands, ask her to turn, ask about a scratch or bite, and end with "You're fine."

### Requirement: The lockdown is administration's
The security office console SHALL show that the medical deck was sealed remotely by station administration, classed as
routine containment, with no local override. Giles SHALL read it out in substance when his override fails, before he
switches on the intercom. The aftermath SHALL NOT mention it.

#### Scenario: Giles reads the order
- **WHEN** Okafor's first door attempt has been refused
- **THEN** Giles goes to the console and his line says administration has sealed the medical deck remotely and he cannot override it from there

#### Scenario: On the screen
- **WHEN** the player looks at the console bank screen at any time in the scene
- **THEN** it shows the lockdown order with "STATION ADMINISTRATION" and "ROUTINE"

### Requirement: The medical bay is heard through its intercom
Giles SHALL switch on the medical bay intercom during the rescue. From then until Okafor switches it off in the aftermath,
Priya's voice, the surgery's sounds and every sound of her death SHALL be heard from the intercom speaker in the security
office, clear anywhere in that room.

#### Scenario: Before and after the switch
- **WHEN** Priya speaks just before Giles switches the intercom on, and again just after
- **THEN** the first line is heard only dull through the glass, and the second clearly from the intercom speaker with crackle

#### Scenario: Her death on the intercom
- **WHEN** the impale, the toss, the carts going over, the stab, the roar and the throw play while the player stands at the far side of the security office with his back to the glass
- **THEN** each of their sounds and her voice are heard clearly from the intercom speaker

#### Scenario: Switched off
- **WHEN** Okafor switches the intercom off
- **THEN** a click plays from the speaker and nothing more is heard from it

### Requirement: The surgery is heard before the creature is seen
Sounds from the dark surgery SHALL build through the rescue, at least one per section from the start until Priya sits by
the beds. One of them SHALL be a loud fall that silences the music. Priya SHALL react to each. From when she sits until the
door handle, the surgery SHALL stay silent, and it SHALL then end with the door handle and the door. The creature SHALL NOT
be visible before the surgery door opens.

#### Scenario: The tray
- **WHEN** Priya has said the creature has been moving things
- **THEN** a metal tray falls in the surgery, the music cuts to the monitor alone for about 2 s, and her panicked breathing plays

#### Scenario: She reacts
- **WHEN** a surgery sound plays while Priya is speaking
- **THEN** her line cuts or pauses and she turns toward the surgery door

#### Scenario: A quiet coffee scene
- **WHEN** Priya sits by the beds and talks with Okafor about the coffee
- **THEN** no creature breathing, claw scrape or other surgery sound plays until the door handle

#### Scenario: Not seen
- **WHEN** the player looks into the medical bay at any time before the surgery door opens
- **THEN** no part of the creature is visible

### Requirement: Okafor is heard across the room
During the scene, Okafor's voice SHALL stay clear wherever the player stands in the security office, at about the loudness
of a man 3.5 m away raising his voice, and SHALL keep coming from where Okafor stands. It SHALL NOT sound closer than he is.

#### Scenario: From the far corner
- **WHEN** Okafor speaks at the medical bay door while the player stands in the far corner of the security office
- **THEN** his line is as loud as from 3.5 m and comes from his direction

#### Scenario: Close by
- **WHEN** the player stands 1 m from Okafor as he speaks
- **THEN** his line is no louder than an ordinary line from 1 m

### Requirement: The cart carries loose instruments
The first instrument cart SHALL carry at least eight loose instruments: on its top a steel dish, thin tools, a wrapped
pack, vials and a steel bowl, and on its shelf a box and a basin. Each SHALL rest on the surface it stands on, neither
floating above it nor sunk into it, and SHALL stay still until the cart is knocked over.

#### Scenario: At rest before the attack
- **WHEN** the medical bay has been loaded with physical interaction on and the attack has not begun
- **THEN** every loose instrument on both carts is where it was placed, with none sunk, floating, jittering or fallen

#### Scenario: Seen with physics off
- **WHEN** the player looks at the carts through the centre pane with every physics feature switched off
- **THEN** the instruments are on the carts, standing still

### Requirement: Instruments sound where they land
With physical interaction on, each loose instrument SHALL play a landing sound for its material where it strikes
the floor, the glass, a cart or another instrument, louder the faster it strikes. When the steel dish lands hard,
it SHALL be heard spinning down to rest where it landed. The intercom SHALL carry these sounds while it is live.

#### Scenario: Landing on the floor
- **WHEN** a steel tool thrown by a cart going over lands on the floor
- **THEN** a metal landing sound plays from where it landed

#### Scenario: The dish spins down
- **WHEN** the first cart goes over and the steel dish lands on the floor
- **THEN** a spinning-down sound plays from where it landed, once

#### Scenario: Soft landing is quieter
- **WHEN** one instrument lands at 4 m/s and another at 1 m/s
- **THEN** the first one's landing sound is louder

#### Scenario: Heard over the intercom
- **WHEN** the instruments land while the player stands at the far side of the security office with his back to the glass
- **THEN** their landing sounds are heard from the intercom speaker

#### Scenario: Settled instruments are quiet
- **WHEN** every instrument has come to rest
- **THEN** no landing sound plays until something moves them again

### Requirement: Her landing clears the instruments
When Priya is thrown to the foot of the centre pane, any instrument lying where she lands SHALL be knocked aside, so
that no instrument shows through her body.

#### Scenario: Instrument under her
- **WHEN** an instrument lies at the foot of the centre pane where Priya's body comes to rest
- **THEN** it is knocked clear of her body as she lands

### Requirement: Default settings show the scatter
A player who has never changed the physics settings SHALL see the carts' loads scatter, including a player whose saved
settings were stored before physical interaction was switched on by default.

#### Scenario: Fresh player
- **WHEN** the scene plays with no saved settings and no `physics` URL flag
- **THEN** the carts going over throw their instruments

#### Scenario: Settings saved earlier
- **WHEN** the scene plays with settings saved before physical interaction was on by default, and no `physics` URL flag
- **THEN** the carts going over throw their instruments

#### Scenario: Physics off
- **WHEN** the scene plays with `?physics=off`
- **THEN** both carts go over on the same frames to the same poses, their instruments appear at their scattered layout as each cart starts over, and nothing errors

### Requirement: She backs off, then begs at the glass
When the creature comes through the surgery door, Priya SHALL face it and step back once or twice with her hands raised,
then turn on stepping feet, never spinning in place, and go to the pane at the west end of the medical bay. There she
SHALL bang on the glass with both palms, facing the security office, until the stab. She SHALL NOT be moved instantly.

#### Scenario: Faces it first
- **WHEN** the creature enters the medical bay
- **THEN** within 1 s Priya faces it within 45 degrees and moves away from it by 0.3-1.2 m with her hands raised

#### Scenario: Turns to the glass
- **WHEN** she has stepped back from it
- **THEN** she turns to face the glass, her heading never changing more than 0.2 rad between two frames, and walks to within 0.7 m of the west pane

#### Scenario: Bangs on it
- **WHEN** she stands at the west pane before the stab
- **THEN** her palms strike the glass in turn, each strike thudding on the pane and leaving a print, and she faces the security office within 30 degrees

### Requirement: She begs Okafor by name
At the glass, Priya SHALL plead to be let out and then beg Okafor by name: "Open it, open it, please-" as she reaches the
glass and "Tomas, please- please-" while she bangs. Once, between them, she SHALL glance back over her shoulder toward the
creature and turn back to the glass.

#### Scenario: Her lines at the glass
- **WHEN** she bangs on the west pane
- **THEN** "Open it, open it, please-" plays, then "Tomas, please- please-", both starting before the stab; if she is still saying one when the stab comes, it is cut off for her scream

#### Scenario: One glance back
- **WHEN** she bangs on the west pane
- **THEN** her head turns toward the creature once by at least 60 degrees and back to the glass, while her palms stay on the pane

### Requirement: Okafor comes to her pane
When Priya goes to the west pane, Okafor SHALL go to the security office side of that pane, facing her through the glass,
and stay there until the creature carries her away from it.

#### Scenario: Face to face through the glass
- **WHEN** Priya bangs on the west pane
- **THEN** Okafor stands within 1.2 m of the glass across from her, facing it within 30 degrees

### Requirement: It winds up behind her
The creature SHALL come up behind Priya while she faces the glass and stop within reach of her back. Before the stab it
SHALL make a quick wind-up the player can read: its right blade drawn back and its shoulders coiled, for 0.25-0.5 s. She
SHALL start to look back as it winds up, her palms still on the glass.

#### Scenario: Behind her
- **WHEN** the wind-up begins
- **THEN** the creature stands within 0.9 m of Priya, on the side of her away from the glass, facing her back within 45 degrees

#### Scenario: A readable wind-up
- **WHEN** the wind-up plays
- **THEN** the creature's right hand moves back, away from her, by at least 0.25 m, and the stab begins 0.25-0.5 s after the wind-up began

### Requirement: Her hands fight the blade
At the stab one of her palms SHALL stay on the glass while her back arches; then both her hands SHALL take hold of the
blade where it comes out of her belly and stay on it as it moves. As she is pulled back from the pane, the palm left on
the glass SHALL smear a bloody print down it.

#### Scenario: On the blade
- **WHEN** the creature lifts her after the stab
- **THEN** both her hands are within 8 cm of the blade, and stay within 8 cm of it while it moves, until the first lets go

#### Scenario: The smear
- **WHEN** she is pulled back from the pane after the stab
- **THEN** a bloody print longer than it is wide is left on the glass where her palm was

### Requirement: The stab is one loud hit
The stab in her back at the west pane SHALL play one stab impact sound from her body as the blade goes in, louder than any
other sound from her body, including the second stab as she crawls; her impale scream SHALL always be the same take.

#### Scenario: Same scream every time
- **WHEN** the stab plays in two separate runs of the scene
- **THEN** the same impale scream clip plays in both

#### Scenario: The loudest hit
- **WHEN** the stab plays
- **THEN** its impact sound's peak is higher than that of every other sound played from her body, the down-stab's included

### Requirement: Occupancy lights come on as Priya runs in
When Priya runs through `D_R07_R08` into `R08`, an occupancy relay SHALL click, the lights-on swell SHALL start, and all of `R08`'s white ceiling overheads SHALL stutter on together and settle to steady white within about 2 s. The cyan under-shelf strips SHALL stay at low standby.

#### Scenario: Lights come on together
- **WHEN** Priya crosses into `R08` during `sec_glass`
- **THEN** a relay click plays, every `R08` ceiling overhead stutters and then holds steady white, and they come on together, not one bank after another

#### Scenario: Restore or mid-scene jump starts lit
- **WHEN** the scene is skipped, restored past Priya's entry, or started from a mid-scene debug jump (such as `r08_attack`)
- **THEN** all `R08` ceiling overheads are already steady on, the cyan strips are at low standby, the mist is already at its thinned density, and the swell does not play

### Requirement: The light over the surgery door breaks loose
As the overheads first stutter on, the light bar over the surgery door SHALL snap loose at one end with sparks and an electrical snap, drop, and keep swinging on its cable for the rest of the scene. Its light and shadows SHALL move with it across the surgery corner's walls, floor and mist.

#### Scenario: It snaps at lights-on
- **WHEN** the `R08` overheads first stutter on
- **THEN** the bar over the surgery door snaps loose with sparks and a snap sound, and its pool of light swings across the surgery corner

#### Scenario: Already hanging after a restore
- **WHEN** the scene is restored or jumped to past Priya's entry
- **THEN** the bar already hangs and swings, with no sparks or snap sound

### Requirement: A broken light never shines through the glass
A light bar that has broken loose in `R08` SHALL light the floor and the wall beside it as it swings. Its beam SHALL NOT be tilted back through the glass partition into the security office by the bar's drop or swing.

#### Scenario: Viewed from every pane
- **WHEN** a broken bar swings and the player walks along the viewing strip from the door to the west pane
- **THEN** the medical bay's brightness seen through the glass changes only with the swing, not with where along the strip the player stands
- **AND** the security office side of the glass is not lit by the bar's beam

### Requirement: Her head breaks the exam light
A low-hung exam light SHALL hang over the beds by the west pane, lit with the overheads from lights-on. When the creature lifts Priya on its blade, her head SHALL hit the light. On that hit, a heavy impact sound SHALL play from the light, the light SHALL snap loose and swing for the rest of the scene, and its housing SHALL show a blood mark where her head struck. The impact SHALL be clearly quieter than the stab.

#### Scenario: The hit
- **WHEN** the creature lifts Priya on its blade after the impale
- **THEN** her head meets the exam light, a heavy impact plays from it, the light snaps loose with sparks, and blood shows on its housing as it swings

#### Scenario: Intact before the kill
- **WHEN** the scene is restored or jumped to at any point before the impale (including `r08_attack`)
- **THEN** the exam light hangs intact over the beds and is lit with the overheads

#### Scenario: Broken after the kill
- **WHEN** the scene is skipped, or restored to a checkpoint after it
- **THEN** the exam light already hangs loose and bloodied and swings, with no impact sound, sparks or snap

#### Scenario: Clear of the lane
- **WHEN** the creature walks from the surgery door to the west pane and back
- **THEN** the intact exam light does not touch the creature or block its path

### Requirement: Mist thins and reacts to movement
Throughout the medical bay scene on Medium and High, `R08`'s shin-level floor mist SHALL react to Priya's run, pacing and landing, the cart shove, and the creature's walk. After the overheads come on, the mist SHALL gradually thin over about 20 to 25 s to roughly half its standby density, so the cart's instruments and Priya at the glass stay readable.

#### Scenario: Wake during her run and the attack
- **WHEN** Priya runs into `R08`, and later when the creature walks from the surgery to the west pane
- **THEN** the shin-level mist parts and eddies along their paths without hiding eye-level sightlines or the instruments on the floor

#### Scenario: Gradual thinning after lights-on
- **WHEN** 25 s have passed since `R08`'s overheads came on
- **THEN** the floor mist has eased to a visible but translucent veil at roughly half its standby density

### Requirement: One hand slips off the blade in the carry
During the carry one hand SHALL slip off the blade and hang.

#### Scenario: One slips in the carry
- **WHEN** the carry beat plays
- **THEN** one of her hands leaves the blade, by more than 15 cm, before the carry ends, while the other stays on it

### Requirement: It roars with her on its blade
With Priya still impaled on its blade, the creature SHALL face the glass, raise the blade arm with her on it and scream,
seen and heard, before it throws her at the window. It SHALL scream once in the scene, and not again after the throw.

#### Scenario: The roar on the blade
- **WHEN** the creature's scream sounds
- **THEN** it rears with its jaw open and its blades raised, in view from the security office, and her body hangs limp on its raised blade, higher than when it stabbed her

#### Scenario: Only once
- **WHEN** the scene plays from the creature's entry to the surgery door closing
- **THEN** its scream performance and the far scream sound each play exactly once, before the throw

#### Scenario: Then it leaves
- **WHEN** the still beat begins
- **THEN** the creature walks back to the surgery at the same time after the throw as before

### Requirement: Skip and restore lay out the cart throw's end state
Skipping the scene or restoring a checkpoint after it SHALL leave the end state a played scene leaves, with or without
physics: Priya's corpse at her resting spot, the creature gone, the surgery door closed, the centre pane cracked and marked
and the other panes clean, both carts on their sides with their instruments in a fixed scattered layout, and blood where
she first landed. A restore before the attack SHALL stand both carts loaded where they were placed.

#### Scenario: Skipped mid-crawl
- **WHEN** the player skips the scene during the toss, the crawl, the stab or the roar
- **THEN** Priya lies dead at her resting spot, the creature is not present, and the scene's flags are set as if it had played
- **AND** both carts lie on their sides and their instruments lie in the scattered layout

#### Scenario: Restore after R08
- **WHEN** the player dies later in the action half and restores to a checkpoint after the scene
- **THEN** Priya's corpse lies at her resting spot and the attack does not replay
- **AND** both carts lie on their sides, the instruments lie in the scattered layout with none on the corpse, and blood lies where she first landed

#### Scenario: Restore before the attack
- **WHEN** the player restores to `cp_cover_done`
- **THEN** Priya is hiding in the security office, `D_R07_R08` is sealed, and her run plays when Jay enters the room
- **AND** the instruments are back on both carts and the carts stand where they were placed

#### Scenario: The same resting spot
- **WHEN** the scene is skipped at any beat or restored after it
- **THEN** Priya's body rests at `priya_rest` within 5 cm in the slumped corpse pose, and a played scene leaves her within 15 cm of it, where the unchanged throw has always landed her

### Requirement: Staged in view of the glass
Priya SHALL be thrown into a steel instrument cart about 1.5 m behind the centre pane, crawl from it toward the glass and
be stabbed there, all in straight view from the viewing strip along the glass in the security office. The throw at the
window SHALL be aimed at the centre pane at head height. Okafor and Giles SHALL stand at the ends of the viewing strip, off
the line from its middle to the cart.

#### Scenario: Close enough to see
- **WHEN** the toss lands and the player stands anywhere in the viewing strip
- **THEN** the cart and Priya are no more than 3 m from the player's eyes and in front of the centre pane

#### Scenario: Nothing in the way
- **WHEN** the toss beat plays
- **THEN** a ray from eye height at the middle of the viewing strip to the cart top hits no prop, wall or NPC before the centre pane

#### Scenario: The crawl in view
- **WHEN** she crawls and is stabbed
- **THEN** nothing stands between the centre pane and her body, and the fallen cart lies on the far side of her from the glass

### Requirement: It impales her and lifts her
At the west pane the creature SHALL drive its claw into Priya's back so that it comes out of her belly toward the glass,
with an impact sound, heavy blood from the wound and blood sprayed on the pane. It SHALL then lift her on its arm, turn
toward the instrument cart and take at most a couple of steps with her, leaving blood on the floor, and SHALL NOT carry her
across the room. She SHALL NOT turn round on the blade: she already faces away from it.

#### Scenario: The impale
- **WHEN** the impale beat plays
- **THEN** an impale sound plays from her body, blood sprays and runs from the wound, blood lands on the west pane, and her body is held on the creature's arm

#### Scenario: The blade goes through her
- **WHEN** the creature holds her after the impale
- **THEN** one blade passes through her torso from her back, with its tip showing beyond her belly toward the glass, and her belly on the blade within 10 cm

#### Scenario: No turn on the blade
- **WHEN** the impale beat plays
- **THEN** her heading changes by less than 30 degrees from the frame the stab begins to the start of the carry

#### Scenario: Lifted, not carried away
- **WHEN** the carry beat plays
- **THEN** Priya stays held on its arm with her feet off the floor, blood drips onto the floor, and the creature ends the beat no more than 1.5 m from where the stab began

### Requirement: Thrown into the cart
After the carry, the creature SHALL throw Priya off its blade into the first instrument cart. Her body SHALL fly through the
air and strike the cart, which SHALL go over onto its side toward the back of the room, away from the glass, spilling its
instruments. She SHALL drop to the floor beside it and go limp as she lands, face down, with no flailing, twitching or
jolt, and blood SHALL stay on the floor where she lands.

#### Scenario: The cart goes over
- **WHEN** her body reaches the cart
- **THEN** within 0.2 s the cart starts going over, a crash plays from it as it lands on its side, and it ends on the side away from the glass

#### Scenario: Blood where she lands
- **WHEN** she drops beside the cart
- **THEN** a blood pool appears under her there and is still there after the scene

#### Scenario: Limp on landing
- **WHEN** she lands beside the cart
- **THEN** she settles face down within about 0.3 s and then lies still, with no convulsion or jolt, until she starts to get up

#### Scenario: Never moved instantly
- **WHEN** her body is sampled every frame of the toss
- **THEN** it never moves more than 0.5 m between two frames

### Requirement: A second cart is knocked over
A second instrument cart with a few loose instruments SHALL stand further back in the medical bay, behind the first cart,
more than 2.5 m from the centre pane and outside the creature's approach lane. On its way to Priya after the toss, the
creature SHALL knock it over with a blow of its blade arm; it SHALL fall toward the back of the room, with its own crash,
and SHALL NOT move the first cart.

#### Scenario: Knocked aside
- **WHEN** the creature passes the second cart on its way to her
- **THEN** it strikes the cart, the cart goes over toward the back of the room with a crash, and its instruments spill

#### Scenario: The first cart stays where it fell
- **WHEN** the second cart goes over
- **THEN** the first cart's pose does not change

### Requirement: She crawls toward the glass
After she lands, Priya SHALL lie limp for about a second and a half, then push herself up onto her hands and knees where
she lies, and crawl on her hands and knees toward the centre pane, away from the creature, whimpering. She SHALL stop on
her hands and knees where the crawl ends and stay so until it stabs her. She SHALL move by crawling, never slide or jump,
and SHALL make no words.

#### Scenario: Crawling away
- **WHEN** the crawl beat plays
- **THEN** she moves at least 0.6 m closer to the centre pane in a crawl, and her whimpering plays from her

#### Scenario: She gets up where she lies
- **WHEN** she pushes up onto her hands and knees
- **THEN** her body does not slide along the floor: her spine moves less than 0.1 m across the floor from where she lay until she starts to crawl

#### Scenario: Waiting on hands and knees
- **WHEN** the crawl has ended and the creature has not yet stabbed her
- **THEN** she holds still on her hands and knees

### Requirement: It stabs her down as she crawls
The creature SHALL come up behind her while she crawls, wind up with its blade raised and drive it down into her back,
holding her pinned on it. It SHALL reach her by walking, and the stab SHALL begin only when it stands within reach behind
her. She SHALL scream on the stab, with blood bursting from her back and pooling under her.

#### Scenario: From behind
- **WHEN** the stab beat begins
- **THEN** the creature stands within 1.5 m of her, on the side of her away from the glass

#### Scenario: Pinned on the blade
- **WHEN** the down-stab lands
- **THEN** its right blade is in her back, and her back stays on it until the throw

### Requirement: She goes limp under the blade
Priya SHALL stay on her hands and knees through the creature's wind-up, taking no other pose before the blade goes in. As
the blade goes in she SHALL drop limp to the floor under it, and SHALL stay limp from then on.

#### Scenario: No pose before the blade
- **WHEN** the creature winds up behind her
- **THEN** she keeps the hands-and-knees pose she stopped in until the blade goes in

#### Scenario: Limp under the blade
- **WHEN** the down-stab lands
- **THEN** she drops face down within about 0.2 s and then shows no convulsion

### Requirement: The window throw is unchanged
After the roar the creature SHALL throw her off its blade at the centre pane, as before: she strikes the pane at the same
point, cracks and marks it, and slides to the same resting spot in the same pose, wherever the crawl ended.

#### Scenario: Same spot as before
- **WHEN** the throw beat ends
- **THEN** her body rests on the floor 0.6 m out from the pane at the throw's mark, within 5 cm, as before this change, in the slumped corpse pose
