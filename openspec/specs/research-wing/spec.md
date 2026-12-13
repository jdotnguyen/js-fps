# research-wing Specification

## Purpose
TAG's research wing as a place in the station: the clean annex behind `R16c` where Josh Burrill's Episode 2 day takes
place and Jay later follows. Covers Episode 2's level that holds it, its rooms, their sizes and order, how they connect
to each other, to that level's `R16c` and to freight storage, that Episode 1's level holds none of it, the level's two
acts (Josh's and Jay's), the story beats played in it, and the debug jumps that reach it.

## Requirements

### Requirement: The wing is Episode 2's own level
The research wing SHALL be a level of Episode 2's own, `research_wing`, in Episode 2's folder, on the station's 4 m
grid. It SHALL hold its own copy of `R16c` joined to the wing, and no wing room SHALL overlap another room of the level.
Episode 1's level SHALL NOT be moved, and SHALL NOT gain a wing room, a door into the wing, or an asset only the wing
uses (spec `content-layout`, "Each episode owns its levels").

#### Scenario: One level from R16c to the dock
- **WHEN** the `research_wing` level loads
- **THEN** its rooms include its `R16c` and every wing room, and walking from `R16c` to the docking bay crosses no level change

#### Scenario: Where the levels live
- **WHEN** the level files are listed
- **THEN** `research_wing` is under `src/data/episodes/ep02/levels/`, `slice01` is under `src/data/episodes/ep01/levels/`,
  and neither is under `src/data/levels/`

#### Scenario: No overlap
- **WHEN** the level's rooms are checked cell by cell
- **THEN** no wing cell is also a cell of another room

### Requirement: Wing rooms and their order
The wing SHALL have, in order from `R16c` southward: a decontamination room off `R16c`, a security lobby off it, a spine
hall 8 m wide and 36 m long running south from the lobby, a vault observation room off the spine's north-east corner
opposite the lobby door, two specimen vaults facing each other across the spine near its north end, offices and a
synthesis lab off the spine's east side, the freight entry hall off its west side, and at its south end a second
decontamination room and, through it, the docking bay.

#### Scenario: Walking the spine from the lobby
- **WHEN** the player walks the spine from the lobby to the dock
- **THEN** they pass the observation room's door, the two vaults, then the offices and the freight entry hall, then the
  synthesis lab, and pass through the dock decontamination room into the docking bay

#### Scenario: Room sizes
- **WHEN** the wing's rooms are measured
- **THEN** each has the size the design's grid gives it, to the cell

### Requirement: Vaults seen only from the observation room
Each vault SHALL have a vault door onto the spine and no window onto it. Where its window was, the spine SHALL show two
specimen screens side by side, centred on the vault's wall between its door and the next opening: a blueprint screen, on which a pen draws the creature side-on and head-on from its
own model with its height and width, under its scientific name; and a telemetry screen of its vitals and the vault's
readings ticking over, a slow heart trace, brain-wave bars and a scrolling log. The names are labels only:
*Hadalophagus* sp. nov. "B-47" for the juggernaut and *Hadalophagus* sp. nov. "A-09" for the stalker. The juggernaut's
vault SHALL be 8 m tall and SHALL be seen only from the vault observation room, through that room's glass. In Josh's act
both vault doors SHALL stay shut until the breach forces them, and neither vault can be walked into.

#### Scenario: Between the vault doors
- **WHEN** the player stands in the spine between the vault doors in Josh's act
- **THEN** they cannot see into either vault, and each vault's wall shows its creature's blueprint being drawn and its
  telemetry beside it

#### Scenario: The observation room
- **WHEN** the player looks through the observation room's glass into the Specimen Vault
- **THEN** they barely make out the juggernaut sitting still in the dark, the top of its head and its shoulders caught
  by one dim lamp hanging over it

### Requirement: Docking bay with the moon pool
The docking bay SHALL have an 8 x 4 m moon pool reached from the spine only through the dock decontamination room. In
Josh's act the TAG PS-3 SHALL fill the berth at the scale of Episode 2's Sub Descent. Its bolted steel hull SHALL
carry the cabin's bow viewport, two port-side portholes, and aft hatch. The sub SHALL clear the pool coaming and
gantry hook. In Jay's act the opening SHALL be empty.

#### Scenario: Judging the bay's scale
- **WHEN** the player enters the docking bay from its decontamination room in Josh's act
- **THEN** the sub is about 7.4 m long and 3.4 m across its thrusters, its roof is about 2.6 m above the deck, and the
  rails prevent the player from falling into the opening

### Requirement: The freight route returns to R16c
The freight hall's entry SHALL open off the spine, and its exit SHALL lead through a service corridor and the
decontamination room into `R16c`, without passing through the spine or the lobby.

#### Scenario: Through freight and out
- **WHEN** the player goes from the spine into the freight entry hall, through the hall, and out of its exit
- **THEN** the service corridor brings them into the decontamination room, and its door brings them into `R16c` with
  `D_R16b_R16c` in view

### Requirement: Industrial research-wing finishes
The wing SHALL use the docking bay's `dock` palette with panelled slate walls, dark steel ceilings and doors, brushed
trim, painted concrete and pools of warm and cool light. The specimen vaults SHALL use the `vault` palette with smooth
slate walls and no grime. The spine SHALL be lit as brightly as the synthesis lab, with a ceiling light for every
two of its cells, every one of its lights warm white, and a hanging lamp in front of each vault door lighting the guard
posted there. Dressing SHALL keep the walking routes between doors clear.

#### Scenario: From the security lobby to freight
- **WHEN** the player visits the security lobby, service corridor or either freight connector under normal lighting
- **THEN** the slate panels, steel trim and painted concrete match the research spine, and the doors and route are clear
- **AND** the security lobby (`W1`) has a security console and waiting bench, and the service corridor (`W6`) has an
  overhead cable tray and wayfinding signs

#### Scenario: Entering the dock
- **WHEN** the player walks from the dock decontamination room into the docking bay
- **THEN** the bay reads as a working dock, with a 4.5 m ceiling, racks, consoles and a gantry spanning the moon pool
- **AND** the ceiling lights and a rack lamp throw shadows of the gantry, the rail and the racks

#### Scenario: Walking from the dock up the spine
- **WHEN** the player walks from the dock decontamination room into the spine
- **THEN** the spine is an industrial corridor like the docking bay, its painted concrete floor and panelled walls lit
  as brightly as the synthesis lab seen through its window, by warm ceiling lights that throw shadows, with no cool or
  blue-white light among them

#### Scenario: The guards under their lamps
- **WHEN** Josh walks up the spine toward the vault doors before the breach
- **THEN** a lamp hangs in front of each vault door and Kerrigan and Pruitt each stand in its warm pool, clearly lit

#### Scenario: Looking into the Specimen Vault
- **WHEN** the player looks through the observation room's glass into the Specimen Vault
- **THEN** the vault beyond is pitch black but for one dim warm lamp hanging over the juggernaut, which sits still and
  is barely made out: the top of its head and its shoulders, the rest of it lost in the dark

### Requirement: Research Wing survey art
A wide, framed trench survey illustration SHALL occupy the west wall opposite the offices on the vault approach. The coral study SHALL appear in at most one location on this level.

#### Scenario: Following the spine
- **WHEN** Josh walks from `josh_spine` to the guard posts
- **THEN** he sees distinct marine studies and a level panorama of a sub descending by thermal vents, clear of fixtures and the walking route

### Requirement: Carts parked in the spine
The spine SHALL hold imported carts (`docs/imported-props.md`): one golf cart (`golf_cart`) parked parallel to the
south wall in front of the dock decontamination room's window, facing west, and four commercial carts
(`commercial_cart`) standing lengthwise against the walls, two on each side in the stretch between the specimen vaults'
doors and the freight and office doors, each a little off square. No cart SHALL stand in front of a door (its 2 m
opening and half a metre either side), inside the central 3 m aisle, or on another cart. The spine SHALL hold no PPE
racks. Both models are CC BY 4.0 and are credited in `CREDITS.md`.

#### Scenario: Looking at the dock window
- **WHEN** the player stands in the spine near its south end
- **THEN** the golf cart is parked at the pane into the dock decontamination room, beside the door to it, and the door
  is not blocked

#### Scenario: Walking the spine
- **WHEN** the player walks the spine past the vault doors
- **THEN** commercial carts stand against both walls, no door is blocked, and no PPE rack stands in the spine

### Requirement: Decontamination room finishes and glazing
Both decontamination rooms SHALL use seamless cool grey epoxy (`deconFloor`) with stainless floor drains and overhead
stainless spray bars. Dock Decontamination (`W9`) SHALL have split doors and double-glazed windows with each side
built by its adjoining room. Its pane onto the spine SHALL be a dark mirror from inside and clear from the spine.

#### Scenario: Inside a decontamination chamber
- **WHEN** the player walks into either decontamination room
- **THEN** its slate walls and steel trim match the wing, and the smooth epoxy, spray bars and drains identify a
  wash-down space

### Requirement: The spine's sirens sweep red light
The spine SHALL be a straight corridor under a 4.5 m pipe ceiling, with red siren beacons mounted on its walls'
faces, off until the wing's siren event fires: six evenly spaced on the east wall, and five on the west, whose place
beside the freight door is left to that door's sign. A siren SHALL draw no beam cones: it turns a reflector in a
ruby dome and throws a narrow red light that sweeps the walls and floor as it turns. The service corridor's and the
decontamination room's sirens SHALL be the same.

#### Scenario: Sirens waiting
- **WHEN** the wing is entered
- **THEN** six dark red sirens stand on the spine's east wall and five on its west, flush with its face, and stay dark
  whatever light the spine has

#### Scenario: The alarm
- **WHEN** the wing's siren event fires
- **THEN** each siren's dome glows and its red light turns, sweeping over the walls, floor and doors, with no cone drawn
  in the air

### Requirement: Freight Storage is signed from the spine
A "FREIGHT STORAGE" slate sign, with "RESEARCH WING · BAY 04" beneath, SHALL hang above the spine's freight door,
facing into the spine. The freight corridor SHALL carry no second copy at its far door.

#### Scenario: Looking for freight
- **WHEN** Josh looks west at the freight door from the spine
- **THEN** the sign above it reads "FREIGHT STORAGE", clear of the door's header and of any siren

### Requirement: Windows into the wing's rooms
Each wing room that shares a free wall with a walkable room SHALL have a sealed glass window in it, so the offices, the
synthesis lab, the dock decontamination room and the security lobby can be seen into from next door. Freight storage
SHALL have no window onto the research wing.

#### Scenario: Looking into the offices
- **WHEN** the player walks the spine past the offices and the synthesis lab
- **THEN** they see into each through glass beside its door, and cannot walk through the glass

#### Scenario: Seeing the dock before entering it
- **WHEN** the player stands at the spine's south end
- **THEN** they see through the dock decontamination room's two windows into the docking bay

### Requirement: Episode 1's door to the wing is a dead end
In Episode 1, `D_R16b_R16c` SHALL stay shut as it always has, and Episode 1's `R16c` SHALL be unchanged. In
`research_wing`, `D_R16b_R16c` SHALL join `R16b` and `R16c`, open onto pitch-black `R16b` only during Josh's end, and stay shut and locked in Jay's act; Jay's act starts inside `R16c` with it behind him.

#### Scenario: Episode 1 at the arrival concourse
- **WHEN** Episode 1 reaches `R16b`
- **THEN** `D_R16b_R16c` is shut as before, and Episode 1's level contains no wing room

#### Scenario: Episode 2's R16c
- **WHEN** Jay stands in `research_wing`'s `R16c`
- **THEN** the door into `W0` is in its east end, and `D_R16b_R16c` in its north wall stays shut and locked

### Requirement: Debug jumps into the wing
With `?debug`, the `research_wing` level SHALL offer a jump into each part of the wing: the dock, the synthesis lab, the
offices, the vaults, the lobby, both decontamination rooms, the service corridor, the sector comms post and `R16c`. A wing jump SHALL land inside its room facing into it,
SHALL open every wing door but the two vault doors, the perimeter door `D_W7_perim`, `D_R16b_R16c` and the observation room's (unlocked, opened by hand), so the whole wing can be walked from it,
and SHALL count the arrival and the lab meeting as played, so no part of them replays, Hale is not on the dock, Heins is not in `W7`, Neil is
at his bench and the bio-synthesizer is ready. Wing and freight jumps SHALL play in Josh's act.

#### Scenario: Jumping to the dock
- **WHEN** the game opens with `?debug&level=research_wing&jump=wing_dock`
- **THEN** the player stands in the docking bay facing the pool, as Josh, with no Hale and no arrival scene, and can
  walk the spine to the lobby and into `R16c`

#### Scenario: Jumping to the lab
- **WHEN** the game opens with `jump=wing_lab`
- **THEN** the player stands in the synthesis lab, Neil works at his bench with no greeting, and the bio-synthesizer
  shows its prompt

#### Scenario: Jumping to the sector comms post
- **WHEN** the game opens with `jump=wing_comms`
- **THEN** the player stands in `W7` facing the comms desk with no Heins scene running, `D_W7_perim` locked, and `D_W6_W7` open

#### Scenario: Freight jumps still work
- **WHEN** the game opens with a freight jump such as `jump=freight_booth`
- **THEN** the player lands at the freight booth in its new place, with the encounter's state set as that jump sets it,
  as Josh with no gun

### Requirement: Josh's act and Jay's act
The `research_wing` level SHALL have two acts: Josh's (the default), with Josh's body and no gun, and Jay's (flag
`act_jay`), with Jay's body and his pistol. Opened without a jump, the level SHALL start Josh's act on the dock beside
the docked sub. Jay's act SHALL start in `R16c` facing into it, with `D_R16b_R16c` shut behind him.

#### Scenario: Opening the level
- **WHEN** the game opens with `?level=research_wing&debug&slot=scratch`
- **THEN** the player is Josh on the dock beside the personnel sub, with Josh's body under the camera and no gun

#### Scenario: Jay's act
- **WHEN** the flag `act_jay` is set
- **THEN** the player has Jay's body and the pistol

### Requirement: Josh arrives and hands Hale the case
Josh's act SHALL open on the dock with a short fade from black, Josh holding the sealed case (`tag_case`). Director
Hale SHALL be waiting on the dock and ask for the case before anything else; the player SHALL hand it over at a prompt
on Hale's held-out hand (or Hale takes it after a wait), and it SHALL leave the player's items and appear in Hale's
left hand, carried by its handle until he leaves. Hale SHALL then hold out a station radio (`station_radio`) in his
right hand, which leaves his hand when Josh takes it, the radio chirping as it comes on and rising into the lower right of
Josh's view, without a hand, where it stays until Voss's first call has ended and is then lowered; say that Voss cannot meet him
because Lab B is under quarantine, point him to the synthesis lab, and walk off north through the dock door into the
dock decontamination room. Once it has cycled for him, he SHALL walk out through its spine door into the spine, the door
SHALL shut behind him, and only then SHALL he be taken off-stage, unseen behind the closed door and the one-way window.
Hale SHALL walk briskly (1.7 m/s). Movement SHALL be locked, with the look free, until Hale is through the dock door
into the decontamination room.

#### Scenario: Handing over the case
- **WHEN** Hale has asked for the case and the player uses the "Hand over the case" prompt on him
- **THEN** the case is no longer among the player's items, Hale holds it, and he goes on to the radio

#### Scenario: Taking the radio
- **WHEN** Hale holds out the radio and the player uses the "Take the radio" prompt on him
- **THEN** the radio leaves his hand, it chirps once, and it is among the player's items

#### Scenario: Ignoring the prompt
- **WHEN** the player does nothing for 30 s after Hale asks
- **THEN** Hale takes the case anyway and the scene goes on

#### Scenario: Hale leaves
- **WHEN** Hale's last line ends
- **THEN** he walks north through the dock door into the dock decontamination room, which cycles for him while its
  dock door refuses Josh, then walks out through its spine door, which shuts behind him, and he is gone from the level

### Requirement: The dock decontamination room cycles
Every time the player steps into the middle of the dock decontamination room having come from the docking bay, the
room SHALL cycle: both its doors SHALL lock (two bolts and a buzz, the light pulsing amber), then its two overhead spray
bars SHALL blast a loud disinfectant mist down over the whole room for about 5 s under violet light, the mist hanging a
few seconds after; then the station PA SHALL announce from the room's own speaker that decontamination is complete, and
only then SHALL the spine door open and the dock door unlock. Neither door SHALL open to the player while it cycles.
Coming in from the spine SHALL NOT cycle it. Hale's walk through it in the arrival cycles it the same way. The first cycle SHALL take a checkpoint, with the objective to the synthesis lab set (it is already set from the moment Hale walks off, so its marker leads from the dock through this room to the lab while Josh waits); later cycles SHALL NOT take one. From the breach on
(Josh's act after the alarm, and all of Jay's act) the room SHALL NOT cycle at all.

#### Scenario: Walking through decontamination
- **WHEN** Josh walks from the dock into the decontamination room after Hale has left
- **THEN** the doors shut behind and ahead of him, the bars spray him in mist, the PA says "Decontamination complete",
  and the spine door opens after, with the objective "find the synthesis lab" set

#### Scenario: Every time from the dock
- **WHEN** the player walks back out onto the dock and into the decontamination room again
- **THEN** it locks, sprays and announces again before the spine door opens, with no new checkpoint

#### Scenario: From the spine
- **WHEN** the player walks into the decontamination room from the spine
- **THEN** nothing cycles and the dock door opens to them

#### Scenario: Jay walks through from the dock
- **WHEN** Jay walks from the docking bay into the dock decontamination room and on into the spine
- **THEN** no door locks, nothing sprays, no PA plays, and both doors stay open

#### Scenario: Waiting while Hale cycles
- **WHEN** Hale has walked off toward decontamination and control has returned to Josh on the dock
- **THEN** the objective "find the synthesis lab" is already set and its marker sits on the dock's door into
  decontamination, then on the room's spine door, and on along the spine to the lab

### Requirement: Voss's first call
As Hale walks off after his last line, while Josh still waits on the dock, Voss SHALL call him
on the radio from Lab B: she welcomes him, apologises for not meeting him at the dock, and asks him to start Batch 47 in
the synthesis lab and bring it to Lab B. Josh SHALL answer once. Hale's cycle SHALL start as soon as he is inside the
decontamination room, as it does for Josh, without waiting for the call; only the room's PA announcement SHALL wait for
the call to end. The call SHALL play once.

#### Scenario: Waiting on the dock
- **WHEN** Hale has said his last line and walks off toward decontamination
- **THEN** Voss's three radio lines play, unpositioned with the radio's squelch, with Josh's reply after the first,
  the radio up in view until the last, and Hale's cycle starts as soon as he is inside, with the PA announcement after the call

### Requirement: Story jumps for each act
With `?debug`, `research_wing` SHALL offer `josh_dock` (the arrival from its first frame), `josh_spine` (the spine
just past decontamination, with everything before it done, Voss's call included) and
`jay_r16c` (Jay's act from its start in `R16c`, in the state the cut to Jay leaves, his goal following as after the
cut). Each SHALL set the flags of everything before it.

#### Scenario: Josh at the spine
- **WHEN** the game opens with `jump=josh_spine`
- **THEN** the player is Josh in the spine facing north, holding the radio, the synthesis-lab objective set, and no
  call plays

#### Scenario: Jay in R16c
- **WHEN** the game opens with `jump=jay_r16c`
- **THEN** the player is Jay with his pistol, in `R16c` facing into the room with `D_R16b_R16c` shut behind him, and a
  few seconds later he names the dock and the objective is set

### Requirement: Neil Ashby works in the synthesis lab
The synthesis lab SHALL hold Neil Ashby at his bench: the same NPC, body and voice as the scientist of freight's
Cutscene 1 (`freight_sci_a`, speaker `crew_freight_sci`), whose subtitles name him "Neil".

#### Scenario: Neil's subtitles
- **WHEN** Neil speaks, in the lab or in freight's Cutscene 1
- **THEN** his subtitle starts "Neil:"

### Requirement: Synthesis work and exit clearance
Neil's north desk SHALL sit against the wall at approximately the depth of the neighbouring writing surface. The exit sign SHALL clear the ceiling pipes and cable tray.

#### Scenario: Returning from the synthesizer
- **WHEN** Josh walks back from the BS-03 at `josh_lab`
- **THEN** Neil returns to his work position, the aisle is clear and both lines of the sign remain visible from the approach and below

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, the objective SHALL move on to the BS-03 at once and
the BS-03 SHALL be ready. Once Voss's first call has finished, Neil SHALL walk over and greet him, walk to the
bio-synthesizer (BS-03), discuss what it does and how long he has been struggling with the batch,
and go back to his bench. Neil SHALL NOT give a move count or any other number of tries. Josh SHALL never be locked,
walked or turned by the meeting: he can move and use the BS-03 while Neil talks. The meeting SHALL play once.

#### Scenario: Walking into the lab
- **WHEN** Josh walks into the synthesis lab for the first time
- **THEN** the "find the synthesis lab" objective completes, the objective points at the BS-03, which shows "Operate the
  bio-synthesizer", and Neil greets him, walks to the BS-03, explains it and goes back to his bench

#### Scenario: During Voss's call
- **WHEN** Josh walks into the lab while Voss is still talking on the radio
- **THEN** Neil looks up but waits for the call to end before greeting him

#### Scenario: Neil's explanation
- **WHEN** Neil explains the BS-03 at the machine in `josh_lab`
- **THEN** he describes a three-chamber equilibrium that has to match to the line and the exchange establishes that he has been at this batch
  for six weeks, and no line he says names a number of moves or tries

#### Scenario: Josh is free during the meeting
- **WHEN** Neil greets and explains while Josh walks about the lab or operates the BS-03
- **THEN** Josh's movement and view are never locked or turned, and Neil's lines play on

### Requirement: Josh makes Batch 47
When Josh solves the BS-03 in the synthesis lab, he SHALL receive Batch 47 (`batch47`), flag `wing_batch47_done` SHALL
be set and a checkpoint (`cp_wing_batch47`) taken. Neil SHALL react, Josh SHALL tell Voss on the radio, and Voss SHALL
answer on the radio that he should bring it straight up to Lab B and that the train is north. An objective SHALL then
point north up the spine to the stretch between the vault doors.

#### Scenario: Solving the synthesizer
- **WHEN** the batch equalizes and the synthesis finishes at `josh_lab`
- **THEN** Batch 47 is among Josh's items, Neil jokes about the six weeks, and Josh reports the result to Voss
- **AND** Voss opens directly with “Good work, Josh” in her usual composed radio voice, gives directions to Lab B and hears Josh sign off before the objective points north up the spine

#### Scenario: Reloading after Batch 47
- **WHEN** the player reloads `cp_wing_batch47`
- **THEN** Josh still has Batch 47, the BS-03 shows its finished batch with no prompt, and the objective points north

### Requirement: Story jumps into the lab
With `?debug`, `research_wing` SHALL offer `josh_lab` (inside the synthesis lab's door with everything before it done,
the lab meeting starting as the player lands) and `josh_batch47` (in the lab by its door facing the spine, Batch 47
made and carried, the objective north set). Each SHALL set the flags of everything before it.

#### Scenario: Josh in the lab
- **WHEN** the game opens with `jump=josh_lab`
- **THEN** the player is Josh inside the lab's door, holding the radio, and Neil comes over to greet him

#### Scenario: Batch 47 made
- **WHEN** the game opens with `jump=josh_batch47`
- **THEN** the player is Josh by the lab door facing the spine, holding Batch 47, the BS-03 finished, and the
  objective points north

### Requirement: The vault guard post
The spine SHALL have no guard desk. Two vault guards in Jay's body model SHALL stand guard, each with his back to the
middle of his vault's door, facing into the spine: Dale Kerrigan, the senior officer, at the Specimen Vault's door, and
Theo Pruitt at the Stalker Vault's. Their subtitles SHALL name them "Kerrigan" and "Pruitt". While a guard stands at
his door, [E] on him ("Talk") SHALL have him look at Josh and turn him away in one of two voiced lines, alternating each
time; never once the breach has begun, and not while he is walking.

#### Scenario: Walking up the spine
- **WHEN** Josh walks north up the spine toward the vaults
- **THEN** he sees Kerrigan standing with his back to the Specimen Vault's door on the east side and Pruitt to the
  Stalker Vault's on the west, and the spine clear between them

#### Scenario: Talking to a guard
- **WHEN** Josh presses [E] on Kerrigan twice
- **THEN** Kerrigan looks at him and says one turn-away line, then the other

### Requirement: The guards stop Josh at the vault doors
When Josh walks up to the vault doors carrying Batch 47, Kerrigan SHALL come after him and stop him, heading for
where Josh is at every moment (never a fixed spot), so a Josh who walks on is caught where he ends up: nobody goes north of the vaults
until the Director signs off. Pruitt SHALL joke ("Director's orders"); Josh SHALL say Voss is waiting; Kerrigan SHALL
tell him to wait and call it in on his radio. Movement SHALL be locked, with the look free, only from when Kerrigan reaches
him until Kerrigan has told him to wait; Kerrigan's walk back to his post and his radio call SHALL play with control returned.
The stop SHALL play once, and not before Batch 47 is made. The stop SHALL start only while Josh is at the vault doors:
walking past them before Batch 47 and then making it in the lab SHALL NOT start it from the lab.

#### Scenario: Reaching the vaults with Batch 47
- **WHEN** Josh, holding Batch 47, walks up to the vault doors
- **THEN** Kerrigan comes to him and the guards stop him, control returns when Kerrigan tells him to wait, and
  Kerrigan walks back to his post and calls it in while Josh can move

#### Scenario: Before Batch 47
- **WHEN** Josh walks past the guards before making Batch 47
- **THEN** the guards do not stop him

#### Scenario: Passing the guards on the way to the lab
- **GIVEN** Josh walked past the vault doors before making Batch 47
- **WHEN** he makes Batch 47 in the lab, and Neil and Voss speak
- **THEN** the stop does not start, nothing locks Josh or turns his view, and the stop starts when he next walks up to the
  vault doors

#### Scenario: Josh keeps walking
- **WHEN** Kerrigan has set off to stop Josh and Josh walks on up or down the spine
- **THEN** Kerrigan turns after him as he moves and stops beside him where he is, and only then is Josh held

### Requirement: Waiting at the vault doors
Once Kerrigan has called it in, the to-Lab-B objective SHALL complete, an objective to wait at the vaults SHALL be set,
the flag `wing_vaults_stopped` SHALL be set and a checkpoint taken. Pruitt SHALL grumble that the Director came down
with a case and sent them out of the observation room, and Kerrigan SHALL cut him short. When the conversation ends the
event `wing:vaults_waiting` SHALL be emitted, and loading a save taken after the stop SHALL emit it again once play
starts.

#### Scenario: After the call
- **WHEN** Kerrigan has called it in
- **THEN** the objective says to wait at the vaults, a checkpoint is taken, and after Pruitt's grumble the event
  `wing:vaults_waiting` fires

#### Scenario: Loading at the vaults
- **WHEN** a save taken at `cp_wing_vaults` is loaded from the title
- **THEN** Josh is at the vault doors with the guards, the lobby door is locked, and `wing:vaults_waiting` fires once play
  starts

### Requirement: The way north is shut in Josh's act
The spine's door into the security lobby, `D_W1_W2`, SHALL stay locked in Josh's act, so he cannot go north past the
vaults; the breach leaves it standing open, then sealed by the fire. No guard SHALL leave through it. The wing jumps
SHALL still open it.

#### Scenario: Trying the lobby door while waiting
- **WHEN** Josh walks to the spine's north end after the guards stop him
- **THEN** the lobby door stays shut and refuses him

#### Scenario: A guard goes north
- **WHEN** a guard leaves the vault doors during the alarm
- **THEN** he goes east toward the keeper's hatch and the lobby door stays locked

### Requirement: The papers in the observation room
A desk in the vault observation room SHALL hold two readable documents: the guard post's sign-in sheet, which lists the
guards' shift with their initials and "HALE, D. · DIRECTOR'S INSPECTION · VAULTS A/B" that morning with no time out; and
the Vault B specimen record, which names the creature as *Hadalophagus* sp. nov. "B-47" and gives containment notes in
TAG's passive voice, with nothing about what the creature is or where it came from. The room is open in both acts, so
Josh may read them first.

#### Scenario: Reading the papers
- **WHEN** Jay reads the clipboard and the papers on the observation room's desk
- **THEN** the sign-in sheet shows Hale's inspection of both vaults that morning, and the specimen record names
  *Hadalophagus* sp. nov. "B-47"

### Requirement: Dark vaults with their creatures
The Specimen Vault SHALL be pitch black but for one dim warm shadow-casting lamp hanging about 1.5 m over the
juggernaut's head, reaching no further than its shoulders and upper body, so from the observation room only the top of
its head and some of its body are made out. The juggernaut SHALL sit low on its haunches in the vault as a scenery
creature, head bowed, a few metres back from the glass, facing it, and roar now and then, muffled and deep, lifting its
head without getting up, while Josh is near the vaults, never over dialogue. The vault SHALL be lit by its own lamp
alone: no light of a neighbouring room (the spine, the offices, the observation room) and no fill of the room the
player watches from SHALL reach its walls, floor, door or creature, while the vault door's face in the spine stays lit
like the spine. The
Stalker Vault SHALL be lit only by one faint warm hanging lamp, and the stalker SHALL pace it as a scenery creature.
Each creature SHALL cast a shadow that follows its every move, and keep its whole body inside its vault: the
juggernaut at least 4 m (its reach, and a margin) from every wall, so no part of it shows through into the offices,
the spine or the observation room.

#### Scenario: At the observation glass
- **WHEN** the player looks into the Specimen Vault from the observation room
- **THEN** the vault is black, and a large shape sits still in it facing the glass, the lamp over it catching the top
  of its head and its shoulders, and no part of it passes through a wall

### Requirement: Story jump to the vault doors
With `?debug`, `research_wing` SHALL offer `josh_vaults`: Josh in the spine a few metres south of the vault doors,
facing north, with everything up to Batch 47 done, Batch 47 and the radio held and the objective north set. Walking up
to the guards SHALL start the stop.

#### Scenario: Jumping to the vaults
- **WHEN** the game opens with `jump=josh_vaults`
- **THEN** Josh stands in the spine facing the guards, holding Batch 47, and walking north starts their stop

### Requirement: The readings go wrong at the vaults
While Josh waits at the vault doors, the Specimen Vault's telemetry screen SHALL alarm 9 s after the wait began (or 1 s
after a paper is put down, though in Josh's act the papers are locked in the observation room). From the alarm, that
screen in the spine SHALL show a fault: its trace goes flat and its readout turns red with a lost-signal warning. It
SHALL stay that way for the rest of the act. As it alarms, Pruitt SHALL walk from his door to that screen, and
facing it SHALL say the Specimen Vault's readings have gone flat, and Kerrigan
SHALL send him round by the keeper's hatch to look. Pruitt SHALL jog east, through the vault observation room and its
door into the Keeper's Service Hall, which SHALL lock again behind him. An invisible wall SHALL stop Josh following a guard
through the keeper door while it stands open. Josh's movement SHALL NOT be locked while Pruitt leaves. Pruitt SHALL be
taken off stage only while Josh cannot see him. From the alarm on, the Specimen Vault SHALL be empty.

#### Scenario: Waiting without reading
- **WHEN** Josh waits at the vault doors
- **THEN** about 9 s after the guards fall quiet the telemetry screen beeps and its trace goes flat and red, Pruitt
  walks up to it and reads it out, and Kerrigan sends him east to the keeper's hatch

#### Scenario: Following Pruitt
- **WHEN** Josh walks after Pruitt toward the observation room's door
- **THEN** he can move freely, even into the observation room, but cannot pass through the keeper door after Pruitt,
  which shuts and locks behind him

#### Scenario: Pruitt never vanishes in view
- **WHEN** Josh watches Pruitt leave from anywhere in the spine
- **THEN** Pruitt is visible until a door or wall hides him, and is never removed while on screen

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream by a heavy thump from the juggernaut at the exact moment his voice stops. Josh is not on
that channel: Pruitt's lines SHALL come out of the radio on Kerrigan's chest, with a growl and the thump through it. The
growl and the thump SHALL also sound from the Specimen Vault, and the thump SHALL shake the view of a Josh near it.
Over the handheld, voice, growl and thump SHALL be clearly a radio and quiet beside Kerrigan's own voice. Kerrigan SHALL shout
for him. No body SHALL be shown in Josh's act.

#### Scenario: On air
- **WHEN** Pruitt has gone east to the keeper's hatch
- **THEN** his voice comes from Kerrigan's radio, fading with Josh's distance from Kerrigan, ends in a scream, a heavy thump cuts the scream off at
  the moment the voice stops, and Kerrigan shouts his name

### Requirement: The station alarm
When Pruitt is cut off, the spine's eleven red sirens SHALL start turning, the spine's, the lab's and the offices'
lights SHALL pulse red, an alarm SHALL sound, the PA SHALL report a containment breach in TAG's passive voice, and the
flag `wing_breach` SHALL be set.

#### Scenario: The alarm starts
- **WHEN** Kerrigan has shouted for Pruitt
- **THEN** the sirens turn, the lights pulse red and the PA says a containment breach has been reported

### Requirement: Two analysts in the research offices
The research offices SHALL match the synthesis lab and the docking bay (palette `dock`, painted concrete floor, panelled
walls, no white finish), lit by a few shadow-casting lights. A desk pod of two desks facing each other SHALL stand in the
middle with a third desk against the south wall, and open steel racks of spare hardware (`hardware_rack`: rack-mount
units with status lights, cartons, crates, cable coils, old monitors, drives, a toolbox) SHALL line the north wall and
one stand on the east wall. A ceiling vent SHALL be over the desks. Two TAG telemetry analysts SHALL sit at the pod in
Josh's act until the breach: Dr. Imogen Hartley (speaker `crew_hartley`, subtitles "Hartley") and Dr. Owen Petrakis
(`crew_petrakis`, "Petrakis"). Each SHALL stay in their own seat, never wandering to another spot (ambient life leaves
them alone), and nothing either says before the breach SHALL hint at something in the vent: the Stalker is still in
its vault.

#### Scenario: Looking into the offices
- **WHEN** Josh walks past the offices before the breach
- **THEN** through the glass he sees the two analysts at their desks among racks of hardware, in the lab's dim industrial look

### Requirement: The analysts ask Josh to leave
Before the breach Josh SHALL be able to overhear Petrakis and Hartley near their sealed office window. They SHALL address him only after physical entry. Their subtitled exchange SHALL continue across entry without repetition. They SHALL have no wordless crowd chatter. On exit the current line may finish, further talk SHALL end and the door SHALL lock once shut, even after a short visit. Once shut, the door SHALL stay locked until the breach. No new conversation SHALL start after the request to leave or the breach.

#### Scenario: At the glass
- **WHEN** Josh approaches the window from `josh_spine` and stays outside
- **THEN** the analysts talk to each other, muffled through the glass, about double shifts, the broken coffee machine, the Director's case and the vault readings until Hartley shuts the subject down
- **AND** nobody addresses Josh, he says nothing and the visit and lock remain available

#### Scenario: Crossing the doorway
- **WHEN** Josh physically enters from `josh_spine` before the alarm, including when his view crossed the doorway first
- **THEN** any remaining analyst dialogue plays once, Hartley notices him, Josh introduces himself, Petrakis welcomes him and Hartley asks him to leave the restricted office
- **AND** she reminds him once if he stays

#### Scenario: Asked out
- **WHEN** Josh walks into the offices, listens, and walks out after Hartley asks him to leave
- **THEN** the door locks behind him with a clunk and stays locked

#### Scenario: Walking out mid-talk
- **WHEN** Josh walks into the offices and walks out while Petrakis and Hartley are still talking
- **THEN** their talk stops after the line being said, and the door locks with a clunk once it has shut behind him

### Requirement: Josh hides in the synthesis lab
At the alarm Neil SHALL leave the synthesis lab unseen, and the analysts' talk can no longer start. Kerrigan SHALL order
Josh back to the synthesis lab and jog east after Pruitt the same way Pruitt went. He SHALL be taken off stage only
once Josh cannot see him. Josh's movement SHALL NOT be locked at any point of the alarm; the keeper door's wall keeps
him from following the guards.
The objective SHALL point to the lab and a checkpoint SHALL be taken. Josh SHALL walk there under his own control. When
he enters the lab its door SHALL lock behind him, the offices' door SHALL lock too, and neither SHALL offer the player
any way to unlock it until the scene unlocks the lab. While he stays there he SHALL hear:

1. The Stalker Vault's door forced and a snarl outside the lab door.
2. Something crawling through the duct over the lab and into the offices next door.
3. Petrakis whispering that something is in the vent, then the vent bursting, the office torn apart, both analysts
   screaming at the end, and Petrakis cut off mid-word.
4. The thing going back up the duct.
5. Neil on the radio saying something caught him in the corridor and took his leg, Josh answering from the lab in his
   own clear voice (he is the player, so only Neil is heard through the radio), and
   Neil saying he is going to hide in freight storage.
6. Kerrigan on the radio saying Pruitt is gone, telling him to keep quiet, and being cut off mid-line.
7. The Specimen Vault's door forced, the juggernaut's roar, and something dragged north up the spine and out through
   the lobby door, where the security desk is smashed with an electrical crack.

Through the lab's glass door he SHALL also see and hear the breach without ever seeing a creature's body or shadow:

- Before the duct, the lab's glass door SHALL rattle in its frame and a low snuffle SHALL be heard through it.
- While the juggernaut goes north, its roar (the louder second roar of Episode 1's ending) SHALL be heard loud and
  clear in the lab, at the same level wherever Josh stands, with a small shake of the view, and carts in the spine
  SHALL be thrown, tip over and roll.

The spine's lights SHALL fail to a flicker meanwhile. Then, after a quiet spell, the lab door SHALL unlock, the objective
SHALL point north along the blood, and a checkpoint SHALL be taken. Both vaults SHALL be empty from then on, and Neil
gone from the lab.

#### Scenario: Into the lab
- **WHEN** Josh walks into the synthesis lab after Kerrigan has gone
- **THEN** the door locks behind him, Neil is not there, and the sounds of the breach and the radio calls play in order

#### Scenario: Trying the door
- **WHEN** Josh looks at the lab door or the offices' door and presses the interact key while the breach plays
- **THEN** neither offers to unlock, neither opens, and he stays in the lab

#### Scenario: Something at the door
- **WHEN** Josh watches the lab's glass door from inside as the Stalker goes by
- **THEN** the glass rattles and he hears it snuffle at the door, and neither its body nor its shadow is seen

#### Scenario: Josh is never held still at the alarm
- **WHEN** Pruitt screams on his radio and Kerrigan orders Josh to the lab
- **THEN** Josh can move the whole time, and if he follows Kerrigan he is stopped at the keeper door

#### Scenario: Josh answers Neil in his own voice
- **WHEN** Josh answers Neil's radio call from the lab
- **THEN** Neil's lines sound through a radio and Josh's line is heard clearly, unfiltered

#### Scenario: Carts in the spine
- **WHEN** the juggernaut goes north up the spine while Josh watches through the lab door
- **THEN** he hears its roar loud and clear, the view shakes a little with it, and he sees carts thrown, tipping and
  rolling in the spine

#### Scenario: Kerrigan is cut off
- **WHEN** Kerrigan's last radio call plays
- **THEN** it breaks off mid-sentence with a roar and static, and he is not heard again

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the lab door unlocks, the objective points north and a checkpoint is taken

### Requirement: The analysts die in the breach
When the stalker drops into the offices, the flag `wing_office_dead` SHALL be set and the offices SHALL be left as it left
them, laid down while Josh is in the lab and so never seen changing: the vent's grate hanging open, both analysts'
bodies, bloodied, Petrakis slumped against the north wall and Hartley sprawled by the pod, their chairs tipped over,
pools and spatter of blood on the floor and the desks, several hundred blood marks over the walls, and the lights flickering. The window and the door's glass SHALL stay clean, with no painted blood on them; the blood is the dark photographic decals only, and none is bright red. The offices' door SHALL stay locked in Josh's act, so he sees all of it
only through the glass; in Jay's act it SHALL stand unlocked. Loading a save SHALL put it back the same.

#### Scenario: Past the offices after the breach
- **WHEN** Josh walks out of the lab after the breach and past the offices
- **THEN** through the clean glass he sees the open vent, the two bodies and the blood over every wall, and the door stays shut

#### Scenario: Jay at the offices
- **WHEN** Jay walks into the offices
- **THEN** the grate hangs open over the desks, and both analysts lie dead and bloodied where Josh's act left them

### Requirement: Two blood trails in the spine
Once the breach has passed the lab, the spine SHALL show two fresh blood trails, appearing only where Josh is not
looking: Neil's, narrow, from the lab door across the spine through the freight door and the freight entry hall to the
door into freight storage; and a wide drag trail from the Specimen Vault's forced door north to the lobby door, which
SHALL stand open, and on through the lobby, the decontamination room and the forced door into `R16c`, where it ends in
the dark west end. The Stalker Vault's and the Specimen Vault's doors SHALL stand forced partly open. No body SHALL be
shown in Josh's act but the two analysts', behind the offices' glass.

#### Scenario: Out of the lab
- **WHEN** Josh walks out of the synthesis lab
- **THEN** he sees Neil's trail leading to the freight door and the wide trail leading north to the open lobby door

### Requirement: The lobby fire behind the fire door
The lobby door SHALL be a fire door: a bulkhead with a wire-glass window. The fire SHALL be the juggernaut's doing: the
security desk it smashed on its way through SHALL be where the fire starts. Josh's movement and view SHALL NOT be locked
or turned at any point of the fire. While the trails are down, the objective SHALL tell Josh to get out north through
the lobby. When he walks north along the wide trail toward the open fire door, the fire SHALL flare up at the desk in
front of him, and the door SHALL drop shut and seal while he is still short of it. The fire SHALL then spread over the
lobby's furniture (the waiting area's sofa, bench and bin, and the desk), never on bare floor. Smoke SHALL fill the
lobby from the ceiling down over about twenty seconds after the fire starts, until the lobby above head height is lost
in dark smoke lit orange and flickering from the fires below. The fire SHALL be seen through the window and through the
service corridor's glass partition: flames low down, smoke and a flickering orange light, with a muffled roar of fire.
The PA SHALL report the fire and the sealed fire doors in TAG's passive voice, Josh SHALL say freight is the way, the
objective SHALL switch to freight, and the flag `wing_fire` SHALL be set.

#### Scenario: Following the wide trail
- **WHEN** Josh walks north up the spine past the vault doors after the breach
- **THEN** flames burst up at the lobby's desk ahead of him, the fire door drops and seals before he reaches it, and
  through its glass the lobby burns, while he keeps full control of movement and view

#### Scenario: Told where to go
- **WHEN** the lab door unlocks after the breach
- **THEN** the objective says to get out north through the lobby, and once the door has sealed and the PA has spoken it
  says to go to freight storage

#### Scenario: The smoke builds
- **WHEN** Josh keeps watching through the fire door's window after it seals
- **THEN** the lobby is clear at first but for the flames, and over about twenty seconds dark smoke banks down from the
  ceiling until the far wall is lost above head height

#### Scenario: From the service corridor during Heins's call
- **WHEN** Josh looks from `W7` or the service corridor through the glass partition into the lobby
- **THEN** the lobby is packed with dark smoke, the waiting area's furniture burns low down through a haze, and the
  smoke flickers orange over the fires

### Requirement: The way into freight opens after the fire
The spine's door into the freight entry hall SHALL be locked in Josh's act until the fire. After the fire it SHALL
unlock, the objective SHALL point to it, and a checkpoint SHALL be taken. Entering the freight entry hall SHALL complete
the objective and start freight storage's own scenes, unchanged.

#### Scenario: Before the fire
- **WHEN** Josh tries the freight door before the lobby fire
- **THEN** it stays shut

#### Scenario: Into freight
- **WHEN** Josh walks through the freight door after the fire
- **THEN** the objective completes and freight storage begins as it always has

### Requirement: The breach survives a load
Loading a save taken during or after the breach SHALL put the wing back as it was then: the sirens turning and red
lights; the guards gone; once Josh has hidden, Neil gone and the Stalker Vault's door forced; once the trails are there,
the Specimen Vault's door forced and, before the fire, the lobby door open and the lobby clear of smoke; after the fire,
the fire door sealed with the lobby burning behind it, its smoke at full density at once with no build-up, and the
freight door unlocked.

#### Scenario: Loading at the trails
- **WHEN** the save taken when the office door unlocked is loaded from the title
- **THEN** the sirens turn, both trails are there, the lobby door stands open, and walking north starts the fire

#### Scenario: Loading after the fire
- **WHEN** the save taken after the fire is loaded from the title
- **THEN** the fire door is sealed with the fire behind its glass and the freight door opens
- **AND** the lobby is already full of smoke the moment play starts

### Requirement: Jay's act shows the breach's aftermath
In Jay's act the wing SHALL show the breach's aftermath: the sirens turning, both blood trails, both vault doors forced
(the Specimen Vault's open far enough to walk through), no guards standing and no Neil, the lobby burnt out (scorched,
its fire out, its light failing) behind its jammed fire door, `R16c`'s door into the decontamination room forced, and
Josh's body against `R16c`'s wall. The `jay_r16c` jump SHALL land in the same state as the cut to Jay.

#### Scenario: Jay in the lobby
- **WHEN** Jay's act starts and he walks into the security lobby
- **THEN** its floor is scorched, nothing burns, its light flickers low, and the wide trail leads into the spine

#### Scenario: The jump and the cut agree
- **WHEN** the level is opened with `jump=jay_r16c`
- **THEN** Jay stands where the cut puts him, Josh's body where the cut leaves it, and the same doors open

### Requirement: Story jumps into the breach
The debug jump `josh_breach` SHALL land Josh just inside the synthesis lab with everything up to the alarm done (Batch 47 and
the radio held), so the hiding plays as he lands; `josh_trails` SHALL land him in the spine outside the office door
after the hiding, the trails there and the lobby door open, so walking north starts the fire. Both SHALL put the wing in
the state a load would.

#### Scenario: Jumping to the trails
- **WHEN** the level is opened with `jump=josh_trails`
- **THEN** Josh stands outside the office door with both trails in front of him, the sirens turning, and the objective
  pointing north

### Requirement: Out of freight into the service corridor
After the lobby fire, when Josh walks out of freight storage into the service corridor, the freight door SHALL lock
behind him, the service corridor and the decontamination room SHALL pulse red with sirens turning, the decontamination
room's door into the lobby SHALL be sealed, `D_W0_W6` SHALL stay locked until the `W7` comms post scene finishes, and `W0`'s door into `R16c` SHALL stand forced open wide enough to walk
through. The decontamination room SHALL NOT cycle. Josh SHALL say Batch 47 survived and that he is making for the
trains, the objective SHALL point into `W7` ("Sector Comms Post"), and checkpoint `cp_wing_service` SHALL be taken. Freight
jumps, which play freight without the breach, SHALL end at the vestibule as before.

#### Scenario: Out through the grille
- **WHEN** Josh walks from the freight exit vestibule into the service corridor after the fire
- **THEN** the door behind him locks, the corridor is red, `D_W0_W6` is locked, the objective points to `W7`, and `cp_wing_service` is taken

#### Scenario: The lobby door
- **WHEN** Josh tries the decontamination room's door into the lobby after `W7`
- **THEN** it stays sealed

### Requirement: The trail leads into a dark R16c
The juggernaut's wide drag trail SHALL go on from the lobby through the decontamination room and into `R16c`, ending in
`R16c`'s west end. In Josh's act after the power drop in `W7`, both `R16c` lights (`r16c_west` and `r16c_east`) SHALL be off (`black`), and stepping into `R16c` SHALL darken `W0` behind him so `R16c` is pitch black with only `D_R16b_R16c`'s panel visible. In Jay's act `R16c`'s dim light SHALL reveal the room and the drag trail.

#### Scenario: Through the forced door
- **WHEN** Josh walks from `W0` through the forced door into `R16c` with his flashlight disabled
- **THEN** `R16c` is pitch black with no ceiling or neighbour light illuminating the room, and only `D_R16b_R16c` is visible ahead

#### Scenario: Seeing the trail in Jay's act
- **WHEN** Jay's act starts in `R16c`
- **THEN** `R16c` is dimly lit and the drag trail runs from the forced `W0` door into the west end

### Requirement: The juggernaut kills Josh unseen
The end SHALL be heard and felt, never seen: when `D_R16b_R16c` unlocks and slides open onto pitch-black `R16b`, player control SHALL lock with Josh's view held on the open dark doorway; Josh SHALL voice a quiet breath of relief; the moment his line ends, cutting him off, the juggernaut's low growl (not its roar) SHALL sound close inside `R16c` on his left; his view SHALL turn left to it and hold there for one to two seconds before a hard cut to black. The growl SHALL play out in full over the black before silence. No strobe and no creature SHALL be drawn. The player SHALL take no damage: no death screen, no reload. Flag `wing_josh_dead` SHALL be set.

#### Scenario: The end
- **WHEN** `D_R16b_R16c` slides open onto pitch-black `R16b`
- **THEN** Josh's relief is cut off by the juggernaut's low growl on his left inside `R16c`, he turns toward it, and one to two seconds later the screen cuts to black with nothing of the creature seen

#### Scenario: Not a game over
- **WHEN** the screen cuts to black
- **THEN** no death screen or reload prompt appears

### Requirement: The cut to Jay
On the black, `D_R16b_R16c` SHALL close and lock again, normal player control (including the flashlight) SHALL be restored, and the level SHALL switch to Jay's act (`act_jay`): Jay's body and pistol. Jay SHALL stand inside `R16c`
facing into it with `D_R16b_R16c` shut behind him. The screen SHALL stay black through Jay's cut-off from the squad
(heard, never seen), then a black card SHALL read "ARRIVAL DISPATCH" with nothing beneath it,
then the view SHALL fade in on Josh's body slumped against the wall, bloodied, where the cut left him: one anchor for the
cut and the body, in Jay's view from his start and on neither door's threshold. Jay SHALL say one short line, and
checkpoint `cp_wing_jay` SHALL be taken.

#### Scenario: Freight stays behind Jay
- **WHEN** Jay walks down the service corridor to the freight door in Jay's act
- **THEN** `D_W6_freight` stays locked, and freight is as Josh escaped it, so nothing there plays Neil Ashby's death again

#### Scenario: The card
- **WHEN** the cut-off in the dark ends
- **THEN** the black card reads "ARRIVAL DISPATCH" with no "LATER" beneath it

#### Scenario: Fading in as Jay
- **WHEN** the card fades
- **THEN** the player is Jay with his pistol and working flashlight, `D_R16b_R16c` is shut and locked behind him, Josh's body lies slumped against the wall in front of him, and Jay says "Ah, hell... Poor bastard."

### Requirement: The death survives a load
Loading `cp_wing_service` SHALL put `W6` back as Josh entered it (freight door locked, corridor red, `D_W0_W6` locked, Heins waiting in `W7`). Loading `cp_wing_comms` SHALL put the post-call state back (Heins gone, `D_W7_perim` locked, `W7` on emergency backup, `D_W0_W6` unlocked, `R16c` and `R16b` pitch black, Josh's flashlight off and disabled), and walking into `R16c` SHALL play the end. Loading a save taken in Jay's act SHALL restore Jay's act with `D_R16b_R16c` locked, Josh's body where it lay, and Jay's flashlight enabled.

#### Scenario: Reloading in the corridor
- **WHEN** `cp_wing_service` is loaded from the title
- **THEN** Josh stands in the red service corridor and walking into `W7` starts the Heins scene

#### Scenario: Reloading after the comms call
- **WHEN** `cp_wing_comms` is loaded from the title
- **THEN** Josh stands in `W7` with his flashlight off and disabled, `D_W0_W6` unlocked, and walking through `W0` into `R16c` plays the pitch-black end

#### Scenario: Reloading as Jay
- **WHEN** `cp_wing_jay` is loaded from the title
- **THEN** the player is Jay in `R16c` with `D_R16b_R16c` locked, Josh's body against the wall, and the flashlight usable

### Requirement: A scene can lay down a body
The `spawn` step SHALL accept a pose, and whether the body is dead and bloodied, so a scene can leave a corpse that its
state scene puts back after a load.

#### Scenario: Josh's body after a load
- **WHEN** a save in Jay's act is loaded
- **THEN** Josh's body lies in its slumped pose, bloodied, with no idle motion

### Requirement: Story jumps out of freight
With `?debug`, `research_wing` SHALL offer `josh_service` (the service corridor just out of freight, Batch 47 and the radio held: the corridor's beat plays as he lands), `josh_comms` (just inside `W7` from `W6`, `wing_service` set, Heins at the desk: the Heins call scene starts as he lands), and `josh_r16c` (just inside pitch-black `R16c` from `W0`, `wing_comms_done` set, flashlight off and disabled, the objective pointing at `D_R16b_R16c`: approaching or using the door starts the end). Each SHALL put the wing in the state a load would.

#### Scenario: Jumping to the comms call
- **WHEN** the level is opened with `jump=josh_comms`
- **THEN** Josh stands at `W7`'s entrance and Heins challenges him before the rail-comms call plays

#### Scenario: Jumping into R16c
- **WHEN** the level is opened with `jump=josh_r16c`
- **THEN** Josh stands inside pitch-black `R16c` with his flashlight off and disabled, facing `D_R16b_R16c`, and approaching or using the door starts the end

### Requirement: Jay's goal
A few seconds after Jay's first line in `R16c`, Jay SHALL say that the concourse is locked down and that the research
wing has its own dock, and the objective SHALL become "Docking Bay: find the research wing's dock". Loading the save
taken at the cut, or jumping to `jay_r16c`, SHALL play the same; a later load SHALL keep the objective without
replaying the line.

#### Scenario: After the cut
- **WHEN** Jay has said "Ah, hell... Poor bastard."
- **THEN** about two seconds later he says the research wing has its own dock, and the objective points to the docking bay

### Requirement: Searching Josh's body
In Jay's act, Josh's body SHALL have two prompts at its hands: "Search the body", which opens Josh's provisional badge
(THALASSA DEEP, BURRILL, J., LAB B, a "PHOTO PENDING" box) as a readable page, after which Jay says one short line once;
and "Look at the vial", which opens the label of the Batch 47 vial, which lies cracked through beside him. Neither
prompt SHALL exist in Josh's act.

#### Scenario: The badge
- **WHEN** Jay searches the body and puts the badge down
- **THEN** he says "Burrill. Lab B. Didn't even get his photo taken.", and only the first time

#### Scenario: Josh's act
- **WHEN** Josh walks through `R16c` before his death
- **THEN** there is no prompt on the floor where the body will lie

### Requirement: The burnt lobby in Jay's act
In Jay's act the security lobby SHALL be burnt out: no flames; its furniture charred black where it burned (the waiting
area's sofa, bench, table and bin, the desk and its console, the vending machine), its screens and signs dead; soot on its
floor and walls; smoke rising thinly from smouldering heaps to the ceiling and a thin haze hanging under it; a low brown
failing light. The fire door into the spine SHALL be jammed about three quarters open, so Jay can walk under its leaf
into the spine.

#### Scenario: Through the fire door
- **WHEN** Jay crosses the lobby to the fire door
- **THEN** its leaf hangs jammed above head height and he walks under it into the spine

#### Scenario: Burnt furniture
- **WHEN** Jay walks into the lobby in Jay's act
- **THEN** the furniture that burned is charred black in the same places it stood, the desk's screens are dead, and a
  thin haze hangs under the ceiling

### Requirement: The papers survive in the observation room
In Jay's act the sign-in sheet and the specimen record SHALL lie on the observation room's desk, readable. The sirens
SHALL still turn and the spine stay red.

#### Scenario: At the observation room's desk
- **WHEN** Jay reaches the desk in the open observation room
- **THEN** the sign-in sheet still opens with the Director's 09:12 entry

### Requirement: The guards' fates
In Jay's act, until Jay triggers Kerrigan's return-trip ambush from `W8`, Kerrigan's static body SHALL lie inside the Specimen Vault (`W5b`), against its wall beside the forced door, in a corpse pose with blood and his left arm already missing. Once Kerrigan rises for the Spine ambush (or on loading a save where the ambush has already fired or cleared), the static corpse SHALL NOT be present. In Jay's act Pruitt's blood SHALL pool at the W10 keeper's hatch with spatter and a smear into the vault. His trail SHALL end in `R16c` with his body missing. Josh SHALL see neither body nor the hatch blood.

#### Scenario: Into the vault
- **WHEN** Jay walks in through the Specimen Vault's forced door with his flashlight on before taking the pass in `W8`
- **THEN** a guard in Jay's own uniform lies dead against the wall beside the door

#### Scenario: At the keeper's hatch
- **WHEN** Jay investigates the keeper's hatch in W10
- **THEN** he finds Pruitt's blood and the smear leading through the hatch into the vault

#### Scenario: Into the vault after Kerrigan rises
- **WHEN** Jay looks inside `W5b` after Kerrigan's ambush has fired
- **THEN** Kerrigan's static corpse is no longer against the wall

### Requirement: The vault observation room
The wing SHALL have a vault observation room off the spine's north-east corner, opposite the lobby door, with sealed
glass in its south wall looking into the Specimen Vault. Its door SHALL be unlocked: shut in Josh's act until he opens
it, and standing open in Jay's act. The glass SHALL be lined by a desk, the console and a second desk, each with its screen and keyboard and
facing the vault, a chair behind each; the papers lie on the east desk with its terminal, the case on the console.

#### Scenario: Josh at the door
- **WHEN** Josh tries the observation room's door
- **THEN** it opens, and he can walk in and look through the glass into the Specimen Vault

### Requirement: The case and Hale's directive
On the observation room's console, against the glass, SHALL lie the TAG case, open and empty, its tamper seal cut. The
console's screen SHALL show a message header, and reading it SHALL open TAG's directive to Hale: from no sender, re
"Delivery, Research Wing", in TAG's passive voice, saying that the contents are to be introduced to both specimens on
receipt and that staff are not to be informed, and signed "TAG appreciates you." Nothing SHALL name the contents.

#### Scenario: Reading the screen
- **WHEN** Jay reads the console's screen and puts it down
- **THEN** the flag `wing_case_found` is set, Jay says "Hale did this. On orders.", and a checkpoint is taken

### Requirement: The open Specimen Vault
In Jay's act the Specimen Vault's forced door SHALL stand open far enough to walk through, the vault SHALL be dark and
empty of its creature, and the observation room's glass onto it SHALL be cracked from inside.

#### Scenario: Passing the vault
- **WHEN** Jay walks the spine past the Specimen Vault
- **THEN** its door hangs open, nothing moves inside, and from the observation room its glass is cracked

### Requirement: The empty dock
In Jay's act the moon pool SHALL be empty. Entering the bay SHALL play Jay's line "Sub's gone. Course it is.", complete `obj_wing_jay_dock`, and take checkpoint `cp_wing_jay_dock`. The route SHALL continue from the dock. If Jay needs the pass, the objective SHALL point to the south berth terminal or directly to the pass if he already read the terminal.

#### Scenario: Reaching the dock
- **WHEN** Jay walks from the dock decontamination room into the bay
- **THEN** the pool is empty, Jay says the sub is gone, `obj_wing_jay_dock` completes, `obj_wing_jay_console` points directly to the south berth counter terminal, and `cp_wing_jay_dock` saves

### Requirement: Jay's pass survives a load
Loading a save in Jay's act SHALL restore the burnt lobby and jammed fire door, the open dark Specimen Vault with cracked glass, the open observation room and `D_W5c_keeper`, the forced `D_W5b_keeper`, the empty moon pool, and Josh's body in `R16c`. Loading SHALL restore Kerrigan's corpse before the ambush, powered Car B and unlocked `D_maint_R16a` after the switchboard, and Heins by the train after the reunion. Cleared encounters and completed scenes SHALL stay cleared or completed.

#### Scenario: Reloading after the reveal
- **WHEN** `cp_wing_jay_case` is loaded from the title
- **THEN** Jay stands in the observation room with the case open, the vault door open and the dock objective active, without repeating the reveal dialogue

#### Scenario: Restoring an unresolved ambush
- **WHEN** Jay restores a save recording the start of the ambush with Kerrigan still active
- **THEN** exactly one live Kerrigan can still attack, the corpse stays absent, and the opening stinger does not repeat

#### Scenario: Reloading after the Kerrigan ambush
- **WHEN** a save taken after Kerrigan was defeated is loaded from the title
- **THEN** Kerrigan's static body is absent from `W5b`, Kerrigan does not respawn, and no ambush music plays

#### Scenario: Reloading after the tunnel switchboard
- **WHEN** `cp_wing_jay_switch` is loaded from the title
- **THEN** Train Car B is lit ahead in `R16a`, `wing_jay_w13` is active and `D_maint_R16a` locked if the workers are still pending, the door is unlocked if they were cleared, and entering the platform triggers the Heins meeting

### Requirement: Story jumps through Jay's pass
With `?debug`, `research_wing` SHALL offer `jay_lobby` (the burnt lobby, facing the jammed fire door), `jay_vaults`
(the spine outside the open Specimen Vault, the observation room in reach), `jay_dock` (the dock decontamination room
facing the bay, the directive read), `jay_keeper` (inside `W10` facing `W5b`'s cut-seal hatch and `W11`), `jay_tunnel` (in `W12` at the CRT switchboard holding `track_maint_pass`), and `jay_r16a` (in `W13` facing unlocked `D_maint_R16a` with `wing_jay_switched` set). Each SHALL set the flags of everything before it and put the wing in the state a
load would; walking into the bay from `jay_dock` SHALL play the dock.

#### Scenario: Jumping to the vaults
- **WHEN** the level is opened with `jump=jay_vaults`
- **THEN** Jay stands in the spine facing the open Specimen Vault with the goal set, and the observation room's door
  stands open across the spine's north end

#### Scenario: Jumping to the R16a threshold
- **WHEN** the level is opened with `jump=jay_r16a`
- **THEN** Jay stands in `W13` facing unlocked `D_maint_R16a` with Train Car B lit, and opening the door triggers the Heins platform meeting

### Requirement: Sector Comms Post off the service corridor
The wing SHALL have a Sector Comms Post (`W7`, cells `16,13` and `17,13`) opening west off the service corridor (`W6`, door `D_W6_W7` at `18,13,w`), south of `R16c` and north of freight storage. Its west wall SHALL hold a script-locked perimeter security door (`D_W7_perim`) into a sealed stub (`W7a`, cell `15,13`), and the room SHALL hold a rail-comms desk and dark `R16` camera monitors. A wall of surveillance screens SHALL hang over the rail-comms desk, showing the wing's cameras with the `R16` cameras on static.

#### Scenario: Entering from the service corridor
- **WHEN** the player walks west through `D_W6_W7` from `W6`
- **THEN** they enter `W7` with the rail-comms desk, dark `R16` monitors, and `D_W7_perim` on the west wall

#### Scenario: The perimeter door stays shut to the player
- **WHEN** Josh or Jay tries `D_W7_perim`
- **THEN** it stays locked and refuses them

#### Scenario: Screens over Heins's desk
- **WHEN** Heins works the rail-comms desk and Josh looks at her
- **THEN** a bank of surveillance screens hangs on the wall above the desk, clear of the wall clock,
  showing wing camera views labelled by place, its `R16` tiles on static

### Requirement: Arrival Concourse and Track Dock in Episode 2's level
The `research_wing` level SHALL hold its own copies of `R16b` ("Arrival Concourse") and `R16a` ("Arrival Track Dock") on their station grid cells, joined to `R16c` through `D_R16b_R16c` in place of `W16b`, with Episode 1's `slice01` unchanged. Both rooms SHALL keep their lights off and tinted black during Josh's end, and `D_R16b_R16c` SHALL stay locked in Jay's act.

#### Scenario: Opening onto a pitch-black concourse
- **WHEN** `D_R16b_R16c` slides open during Josh's end in `R16c`
- **THEN** `R16b` beyond the threshold is pitch black with its lights off

#### Scenario: Episode 1's rooms stay untouched
- **WHEN** `slice01` is compared before and after the change
- **THEN** Episode 1's `R16a`, `R16b`, and `R16c` are unchanged

### Requirement: Josh meets Heins in the Sector Comms Post
When Josh enters `W7` after escaping freight storage following the lobby fire, Security Chief Katie Heins (`heins`, speaker `chief`) SHALL be at the comms desk and challenge him briefly before lowering her weapon. Josh SHALL be held still only while she stops him; he SHALL be free to walk and look about from the moment the train's call rings in. Until the `W7` scene finishes, `D_W0_W6` into the decontamination room SHALL stay locked so Josh enters `W7` first. In Jay's act Heins SHALL NOT be in `W7` and `D_W6_W7` SHALL stand open.

#### Scenario: Walking in from the service corridor
- **WHEN** Josh walks from `W6` into `W7` after the lobby fire
- **THEN** Heins turns at the comms desk, challenges him, and hears who he is

#### Scenario: Free once the call rings
- **WHEN** the rail-comms console rings after Heins has stopped Josh
- **THEN** Josh can walk and look about the room while she takes the call

#### Scenario: Trying decon before meeting Heins
- **WHEN** Josh tries `D_W0_W6` in `W6` before completing the `W7` scene
- **THEN** `D_W0_W6` stays locked

#### Scenario: Empty in Jay's act
- **WHEN** Jay walks into `W7` in Jay's act
- **THEN** Heins is gone and the comms console sits on emergency backup

### Requirement: Heins's transit call from inside the room
In `W7`, the rail-comms console SHALL chime as the lower rail bus comes online, and Heins SHALL hail Transit Car One locally in the room while Jay and Okafor answer out of the console itself (never in Josh's own ear), reusing the shipped Episode 1 recordings (`r15a_heins_01..04`, `r15a_jay_01..02`, `r15a_okafor_02`) with inverted channels. At the cut-off of `r15a_heins_04`, static and `trainPowerDown` SHALL play and `W7`'s overhead lights SHALL turn red on emergency backup.

#### Scenario: Hearing the call from Heins's side
- **WHEN** the rail-comms console chimes during Josh's meeting with Heins
- **THEN** Heins's four lines play spatially from her in `W7` on `local` while Jay's and Okafor's replies play on `radio`

#### Scenario: Power drops mid-sentence
- **WHEN** Heins's fourth line cuts off on "and—"
- **THEN** static and the traction power-down sound play and `W7`'s main light drops out

### Requirement: Heins leaves and Josh's flashlight is disabled
After the power drop in `W7`, Heins SHALL run out through `D_W7_perim`, which locks behind her once Josh is back in `W7` (if he followed her through it, he is never shut in behind it), having told Josh to stay put and wait for her call while she unlocks decon through to the Arrival Concourse. Josh has no flashlight in his act at all (see "Josh has no flashlight"), so nothing about it changes here. Once she has radioed that decon is open, `D_W0_W6` SHALL unlock, the objective SHALL point to `D_R16b_R16c`, and checkpoint `cp_wing_comms` SHALL save.

#### Scenario: Heins takes the perimeter door
- **WHEN** Heins finishes her order to Josh after the power drop
- **THEN** she runs west out through `D_W7_perim`, the door locks behind her, and after her two radio calls `D_W0_W6` unlocks and `cp_wing_comms` saves

#### Scenario: An invisible wall keeps Josh out
- **WHEN** Heins is through `D_W7_perim` (flag `wing_heins_past`)
- **THEN** an invisible wall (no mesh, collision only) across the doorway on the `W7` side stops Josh walking in after her, and it never stands in her way as she runs through

#### Scenario: Following her through the perimeter door
- **WHEN** Josh steps through `D_W7_perim` after Heins as she leaves
- **THEN** the door stays open until he is back in `W7`, then locks, and only then does her scene go on to her radio calls and `cp_wing_comms` save

#### Scenario: Flashlight stays off into R16c
- **WHEN** the player presses the flashlight key after Heins has left in Josh's act
- **THEN** no flashlight comes on

### Requirement: The concourse door opens onto darkness before the growl
In Josh's act after `cp_wing_comms`, `R16c` SHALL be pitch black with no room light spilling in, leaving only `D_R16b_R16c`'s lit door panel visible. Walking up to or using `D_R16b_R16c` SHALL lock player control where Josh stands (cutscene bars, no walking him anywhere), unlock and slide `D_R16b_R16c` open onto pitch-black `R16b`, play Josh's quiet relief, and then sound the juggernaut's low growl inside `R16c` on his left before a hard cut to black. Waiting in `R16c` away from the door SHALL start nothing.

#### Scenario: Reaching or using the concourse door
- **WHEN** Josh walks up to or uses `D_R16b_R16c` in pitch-black `R16c`
- **THEN** control locks, `D_R16b_R16c` slides open onto dark `R16b`, Josh breathes relief, the juggernaut growls inside `R16c`, and the screen cuts to black

#### Scenario: Waiting in pitch-black R16c
- **WHEN** Josh stands inside `R16c` without approaching the door
- **THEN** nothing happens until he walks up to it

### Requirement: Blood at the offices' door after the breach
Once `wing_office_dead` is set, the offices' door `D_W2_W4` SHALL be spattered with blood on both sides: on its
frame's jambs and the wall beside them, and on the floor at its threshold. Its glass SHALL stay clean, as the offices'
window does, and no blood SHALL lie across the 2 m opening, so nothing hangs in the air when the leaves slide away. It
SHALL be laid down unseen, like the rest of the offices. Before the breach the door SHALL be clean.

#### Scenario: From the spine after the breach
- **WHEN** Josh or Jay walks the spine past the offices after the breach
- **THEN** blood is spattered on the door's frame and the wall beside it and pooled at its threshold, and the glass is
  clean

#### Scenario: Jay opens the door
- **WHEN** Jay walks up to the offices' door in his act and it opens
- **THEN** the frame keeps its spatter, and nothing is left hanging in the doorway

#### Scenario: Before the breach
- **WHEN** Josh walks past the offices before the breach
- **THEN** the door is clean glass

### Requirement: The archive bookshelf falls in the breach
The research offices SHALL have a tall archive bookshelf of files against the south wall, west of the desk pod, standing
in Josh's act before the breach. Once `wing_office_dead` is set it SHALL lie toppled on the floor in its place, laid down
unseen, its files spilled around it. The fallen shelf SHALL block the player only as a low obstacle, never the door or
the way to the desks.

#### Scenario: Josh in the offices before the breach
- **WHEN** Josh steps into the offices while the analysts are at work
- **THEN** the archive bookshelf stands upright against the south wall, full of files

#### Scenario: Jay in the offices
- **WHEN** Jay walks into the offices
- **THEN** the bookshelf lies across the floor with folders and loose papers spilled around it, and he can walk around it
  to the desks and the racks

### Requirement: Three spilled TAG archive files
In Jay's act, three readable TAG folders SHALL lie together on clear floor in front of the fallen bookshelf's
spilled books, absent in Josh's act.
Each SHALL be written in TAG's passive voice and SHALL NOT explain what the bloom is or does. The three SHALL be:
the inter-site specimen custody ledger, the memorandum on the segregation of sample C-04, and the external acquisition
record for Project B-47 (their contents in the scenarios below).

#### Scenario: The custody ledger
- **WHEN** Jay reads the "SPECIMEN CUSTODY · INTER-SITE LEDGER" folder
- **THEN** it lists three earlier TAG sites: Kessler Deep with no live recoveries and a tissue archive retained; Anvil
  with one live blind acoustic specimen transferred to Thalassa Vault A; and Meridian with one live 5.1 m specimen
  designated "B-47" transferred to Thalassa Vault B; and its dates put both transfers before Lab B's culture work

#### Scenario: The C-04 memorandum
- **WHEN** Jay reads the "MEMORANDUM · SAMPLE C-04 SEGREGATION" folder
- **THEN** it says Trench Survey Core C-04 was recovered 14.8 °C above ambient, that the dive team was not recovered,
  that the core was routed to Lab B (Dr. L. Voss) for culture and kept apart from Vaults A and B, and it carries a
  telemetry note signed by O. Petrakis on 10 MAR that both vault specimens stopped feeding and stood pressed to their
  north bulkheads, facing Lab B, the morning Lab B's culture reached the coolant loop

#### Scenario: The B-47 acquisition record
- **WHEN** Jay reads the "EXTERNAL ACQUISITION · PROJECT B-47" folder
- **THEN** it records that Dr. J. Burrill's grant submissions to Halvard and the Northern Research Council were declined
  through affiliated review panels, so that his hydrothermal catalyst work could be acquired as "Batch 47" for the
  thermal stabilization of B-47 and C-04, and it names nothing in Hale's case

#### Scenario: Finding them
- **WHEN** Jay walks into the offices with the archive search active
- **THEN** the three folders lie together just inside the door, glowing in the optional-objective colour, and each stops
  glowing once read

#### Scenario: Josh's act
- **WHEN** Josh walks into the offices before the breach
- **THEN** no folder lies on the floor and no archive prompt exists

### Requirement: The Tokyo uplink on the offices' telemetry console
The offices SHALL have a telemetry console against the south wall in its east bay, clear of the wall's pilasters, under the "VAULT TELEMETRY · CLEARED STAFF ONLY" sign,
whose screen shows a status header. Reading it SHALL open a readable status page showing the surface distress relay as
"ADMINISTRATIVELY HELD" and the telemetry and CCTV uplink to Tokyo as "ACTIVE". It SHALL be readable in both acts.

#### Scenario: Reading the console
- **WHEN** the player aims at the console's screen and reads it
- **THEN** the page shows SURFACE DISTRESS RELAY: ADMINISTRATIVELY HELD and TELEMETRY & CCTV UPLINK (TOKYO): ACTIVE

### Requirement: The optional archive search
In Jay's act, the first time Jay enters the spine, the optional objective `opt_wing_archives`, "Research Offices: search
the spilled archive files", SHALL start, its marker on the three files. It SHALL complete once Jay has read all three archive
folders; Jay SHALL then say one quiet line once (`wing_jay_archives`), and checkpoint `cp_wing_jay_archives` SHALL be
taken. It SHALL never be required, never start in Josh's act, and never hold back the dock objective.

#### Scenario: Into the spine
- **WHEN** Jay walks from the burnt lobby into the spine for the first time
- **THEN** the optional objective to search the archive files appears alongside the dock objective

#### Scenario: Reading the last folder
- **WHEN** Jay puts down the third of the three folders, in any order
- **THEN** the optional objective completes, Jay says his line once, and a checkpoint is taken

#### Scenario: Leaving them
- **WHEN** Jay walks on to the dock without reading the folders
- **THEN** the dock plays as before and the optional objective stays open

### Requirement: The archives survive a load and the jumps
Loading a save in Jay's act SHALL put the offices back as they were: the door's frame and threshold bloodied, the shelf fallen with its files,
the optional objective in the state it was saved in, and Jay's line not replayed. Loading any save in Josh's act before
the breach SHALL show the shelf standing and the door clean. Every story jump SHALL forget the archive folders were read
and clear the objective; `jay_vaults` and `jay_dock` SHALL start it as the spine would have.

#### Scenario: Reloading after the line
- **WHEN** `cp_wing_jay_archives` is loaded from the title
- **THEN** Jay stands in the offices with the folders on the floor, the objective done, and nothing is said

#### Scenario: Jumping past the spine
- **WHEN** the level is opened with `jump=jay_vaults`
- **THEN** the optional archive objective is active and none of the folders is marked as read

### Requirement: PPE racks along the Research Spine
The Research Spine SHALL have upright PPE racks near dock decontamination and between the Specimen Vault and Research Offices. Both racks SHALL carry face shields and a supply case and leave adjacent doors and the aisle clear.

#### Scenario: Walking from dock decontamination to the vaults
- **WHEN** Josh or Jay walks north along the spine
- **THEN** they pass the two stocked racks along the walls with a clear route in either act.

### Requirement: Hallway equipment is overturned during the breach
The Research Spine SHALL have a PPE stand opposite the offices, a steel transfer cart beside Freight and commercial carts along its walls. While Josh is locked in Synthesis, he SHALL hear the stand topple, and see and hear carts thrown, tipped and rolled in the spine. Afterward the stand and the thrown carts SHALL lie where they came to rest, tipped, with a localized spill. The aftermath SHALL leave the doors, main aisle and blood trails clear and persist into Jay's act and across loads.

#### Scenario: Walking the spine before the alarm
- **WHEN** Josh passes the offices and the Freight door before the breach
- **THEN** the PPE stand and the carts are upright against the walls.

#### Scenario: Hiding in Synthesis
- **WHEN** the breach plays with Josh inside the locked lab
- **THEN** the impacts sound from different locations at different moments before the lab unlocks, and the thrown carts
  can be seen moving through the lab's glass door

#### Scenario: Physics off
- **WHEN** the breach plays with every physics feature switched off
- **THEN** the carts still tip and roll in a scripted tumble and come to rest at the same places

#### Scenario: Returning to the spine
- **WHEN** Josh leaves the lab after the breach, Jay later traverses the spine, or an aftermath save is loaded
- **THEN** the tipped stand, carts and spilled gear are in place with clear routes, and loading the aftermath makes no crash replay.

### Requirement: Wall-mounted furniture clears the wall's relief
The Sector Comms Post's rail-comms console (`W7`) and the Docking Bay's "BERTH W-1" sign (`W8`) SHALL stand clear of the wall panels and pilasters behind them, so no part of either is hidden inside the wall. The console SHALL stand 0.28 m further from the wall, with Heins's post and the console camera anchor moved to match, and the sign SHALL hang in front of the pilaster that reaches its back.

#### Scenario: Looking at the comms console and the berth sign
- **WHEN** the player looks at the rail-comms console in `W7` or the berth sign above the Docking Bay's console bank
- **THEN** neither clips into the wall, and the whole sign face is readable

### Requirement: Keeper's Service Hall and Cold Feed Prep
The wing SHALL have a Keeper's Service Hall (`W10`, cells `23..25,12` and `25,13`) off `W5c`'s north wall (`D_W5c_keeper` at `23,13,n`, locked in Josh's act and unlocked in Jay's), keeping `z <= 10, x >= 23` clear of rooms and placing no room behind the back of `W5b`. `W10` SHALL join `W5b` through `D_W5b_keeper` (`25,14,n`, cut `tamper_seal`, forced open in Jay's act), Cold Feed Prep (`W11`, `26..27,12..13`), and `D_keeper_tunnel` (`23,12,w`, requiring `track_maint_pass`).

#### Scenario: Josh in the observation room
- **WHEN** Josh enters `W5c` during Josh's act and tries `D_W5c_keeper`
- **THEN** `D_W5c_keeper` stays locked and refuses him

#### Scenario: Jay explores the keeper perimeter
- **WHEN** Jay opens `D_W5c_keeper` from `W5c`
- **THEN** he can enter `W10`, see the cut seal on `D_W5b_keeper` into `W5b`, enter `W11` Cold Feed Prep, and is refused at `D_keeper_tunnel` until holding `track_maint_pass`

### Requirement: Track Maintenance Pass at the empty dock
In Jay's act, `W8` Docking Bay SHALL hold a `track_maint_pass` key pickup on the south berth counter (`console_bank` under `BERTH W-1`, hidden and inactive in Josh's act). The pass objective (`obj_wing_jay_pass`) SHALL target the pass's counter location accurately (not `"room:W8"`). Taking `track_maint_pass` SHALL complete `obj_wing_jay_pass` (and `obj_wing_jay_console` if still open), add `track_maint_pass` to Jay's items, unlock `D_keeper_tunnel` when used (which otherwise stays red/locked), and set the objective to reach the transit tunnel via `D_keeper_tunnel`.

#### Scenario: Taking the pass at the dock
- **WHEN** Jay picks up `track_maint_pass` from the south berth counter in `W8`
- **THEN** `track_maint_pass` is added to his items, `obj_wing_jay_pass` completes, and the active objective points to `D_keeper_tunnel`

#### Scenario: Trying the tunnel door without the pass
- **WHEN** Jay approaches or uses `D_keeper_tunnel` before taking `track_maint_pass`
- **THEN** the door stays locked with its red indicator and refuses him

### Requirement: South berth routing terminal in the Docking Bay
In Jay's act, the south berth counter under `BERTH W-1` in `W8` SHALL have an `[E]` terminal screen that shows the Research Wing's exit status and transit route. Dismissing the map SHALL complete `obj_wing_jay_console` and, if Jay still needs the pass, direct him to it on the same counter.

#### Scenario: Using the berth routing terminal
- **WHEN** Jay walks up to the south berth counter in `W8` and presses `E` on its screen
- **THEN** a dark terminal map opens over the paused game and marks the Moon Pool empty, the Arrival Concourse sealed, and the route through Keeper's Service Hall, South Track Tunnel, and Track Maintenance to `R16a` as requiring the Track Maintenance Pass
- **AND** closing the map completes `obj_wing_jay_console` and points Jay to the pass beside the terminal if he needs it

#### Scenario: Taking the pass before reading the screen
- **WHEN** Jay takes the pass first and later dismisses the routing map
- **THEN** the pass stays in inventory, the completed counter steps stay complete, and the current onward objective is preserved

#### Scenario: Josh's act hides the terminal prompt
- **WHEN** Josh stands at the south berth counter in `W8` during Josh's act
- **THEN** no berth routing terminal `[E]` prompt is active on the counter

### Requirement: Pistol ammunition in Jay's pass
Jay's act SHALL include a pistol ammunition pickup (`ammo_pistol`, hidden in Josh's act) at the south berth counter in `W8` so a player carrying low ammunition from Episode 1 has enough rounds to fight Kerrigan and the `W13` workers.

#### Scenario: Passing the berth as Josh
- **WHEN** Josh passes within collection range of the ammo, later becomes Jay, and returns to the berth
- **THEN** the supply is still available to Jay, and collecting it once persists across reload

#### Scenario: Ammunition is available only in Jay's act
- **WHEN** `research_wing` loads in Josh's act vs. Jay's act
- **THEN** the pistol ammunition pickup is hidden and inactive in Josh's act and available to collect in Jay's act

### Requirement: South Track Tunnel at track level
West of `D_keeper_tunnel`, the South Track Tunnel (`W12`, cells `22,11..12`) SHALL have its floor at track level (`-0.6 m`), with each of its doors (`D_keeper_tunnel` and `D_tunnel_maint`) in a deck-level alcove with steps down to the track bed, so Jay crosses the dead track between them. A full-height see-through grille SHALL close the tunnel's north mouth into `R16a`, keeping Train Car B in view while keeping Jay off the platform.

#### Scenario: Crossing the tunnel
- **WHEN** Jay steps down from the `D_keeper_tunnel` alcove into `W12`
- **THEN** he can cross the rails and climb into the `D_tunnel_maint` alcove, and the grille stops him walking north up the track into `R16a`

### Requirement: Tunnel CRT switchboard
Completing the `wall_terminal` switchboard in `W12` SHALL restore traction power, visibly turn on Train Car B's lights up the tunnel, unlock `D_maint_R16a`, set `wing_jay_switched`, point the objective to `R16a`, and save `cp_wing_jay_switch`.

#### Scenario: Flipping the tunnel switchboard
- **WHEN** Jay completes the CRT switchboard in `W12` and the view fades back from black
- **THEN** Train Car B's cabin and parking lamps are lit ahead in `R16a`, `D_maint_R16a` is unlocked, and `cp_wing_jay_switch` saves

### Requirement: Track Maintenance Room and R16a reunion with Heins
West of `W12` (`D_tunnel_maint` at `22,11,w`), Track Maintenance (`W13`, `20..21,11` and `21,12`) SHALL open north via `D_maint_R16a` (`21,10,s`, `-0.6 m` steps in `R16a`) onto `R16a`'s platform. That door SHALL stay locked after the switchboard until the `W13` workers are cleared. Once it is unlocked, crossing into `R16a` through it SHALL bring Katie Heins (`heins`, `chief`) down toward Train Car B, complete the objective, and save `cp_wing_jay_train`. The reunion SHALL retire any remaining encounter enemies and lead into the Security Room ending after Heins's final line.

#### Scenario: Opening onto the R16a platform
- **WHEN** Jay opens the unlocked platform door and enters `R16a` from `W13`
- **THEN** Heins meets him on the `R16a` platform heading for the lit train and `cp_wing_jay_train` saves
- **AND** the player can resume from that checkpoint through the ordinary save flow

#### Scenario: Running past the workers
- **WHEN** Jay uses `D_maint_R16a` with workers still alive
- **THEN** the door refuses him, locked, and stays shut until the last worker is down (a worker removed as unreachable counts as down)

#### Scenario: Clearing Track Maintenance
- **WHEN** the last `W13` worker is killed
- **THEN** `D_maint_R16a` unlocks with an audible clunk and opens onto the platform as Jay approaches

#### Scenario: The reunion ends the episode
- **WHEN** Heins finishes `wing_heins_train_03` on the platform
- **THEN** she turns toward Car B, the episode cuts to the Security Room, and Episode 2 is recorded as completed

### Requirement: Kerrigan rises from Vault B on the return up the spine
When Jay returns north up the Research Spine with `track_maint_pass`, Kerrigan SHALL rise in Vault B and sprint after Jay through `D_W2_W5b` as an alerted `rusher`. The static corpse SHALL disappear as the ambush begins, and a horror music cue SHALL play as he comes through the door, not before, with a zombie growl and Jay's startled shout. If Jay kills him, Jay SHALL then recognise him and say he is sorry; if Jay gets away, the line SHALL NOT play. Risen Kerrigan SHALL wear his armored guard uniform, have 105 base HP before difficulty scaling, and appear with one arm missing and moderate blood spatter.

#### Scenario: Returning north up the spine with the pass
- **WHEN** Jay holds `track_maint_pass` and walks north up `W2` past the offices toward the Specimen Vault
- **THEN** Kerrigan's static corpse is gone from `W5b`, scary ambush music starts, and one-armed blood-spattered Kerrigan sprints out of `D_W2_W5b` to attack Jay

#### Scenario: First walk south to the dock
- **WHEN** Jay walks south down `W2` toward `W8` before taking `track_maint_pass`
- **THEN** Kerrigan's static corpse remains slumped inside `W5b` and the ambush does not fire

#### Scenario: The pass arms the return crossing
- **WHEN** Jay has crossed the trigger outbound and takes the pass at the berth
- **THEN** the dock stays quiet while he remains there
- **AND** his return crossing starts one sustained running approach through the vault doorway into melee range if Jay holds position

#### Scenario: Defeating Kerrigan
- **WHEN** Jay kills risen Kerrigan
- **THEN** the ambush music fades out, the encounter group is marked cleared, and reloading a later save does not respawn him

### Requirement: Risen workers guard Track Maintenance after power returns
When Jay completes the CRT switchboard in `W12`, two or three risen workers SHALL spawn in `W13` between `D_tunnel_maint` and `D_maint_R16a`. Each worker SHALL use a regular human crew body, soaked in blood, with milky-white eyes. The workers SHALL be absent in Josh's act and before the switchboard completes.

#### Scenario: Entering Track Maintenance after restoring traction power
- **WHEN** Jay completes the `W12` switchboard and walks through `D_tunnel_maint` into `W13`
- **THEN** 2–3 blood-soaked, white-eyed regular-crew workers confront him in `W13` on the way to `D_maint_R16a`

#### Scenario: Before the switchboard completes
- **WHEN** Jay enters `W13` before completing the `W12` switchboard
- **THEN** no risen workers have spawned in `W13`

### Requirement: The security lobby is a screening point
The security lobby (`W1`) SHALL read as the wing's screening point: a security desk with its console, screens and sign
on the north wall; staff gates and a walk-through metal detector on the way from the decontamination door (`D_W0_W1`)
toward the spine; and a waiting area in the south half (sofa, bench, plant, low table, bin, notice board, vending
machine). A walking route SHALL stay clear from `D_W0_W1` through the gates to the fire door (`D_W1_W2`).

#### Scenario: Before the fire
- **WHEN** the lobby door stands open after the breach and Josh looks into the lobby from the spine
- **THEN** he sees an intact screening lobby: the desk and its console, the gates and metal detector, and the waiting
  area's furniture

#### Scenario: The route through the lobby
- **WHEN** Jay walks from the fire door to the decontamination door in Jay's act
- **THEN** he passes the gates without climbing over furniture or squeezing between props

#### Scenario: The waiting area in both views
- **WHEN** the player looks into the lobby through the fire door's window or through the service corridor's glass
  partition
- **THEN** the waiting area's furniture is in view

### Requirement: Jay is cut off from the squad in the dark
Between Josh's cut to black and the card, the screen SHALL stay black while the player hears Jay run from the platform. Giles's pistol fire and the juggernaut's steps sound behind him. Okafor and Giles shout to him in person ("It's coming towards you, Jay!"), and concourse metal tears as the creature comes between them. Jay does not shout back. Jay gets through `D_R16b_R16c`, which slams and locks. The creature strikes it once from the far side, then goes quiet. Nothing is drawn. The run SHALL be quick, with no long silences between its beats.

#### Scenario: Hearing the split
- **WHEN** the screen cuts to black after Josh turns to the growl
- **THEN** after a moment of silence the player hears Jay running, Giles's pistol shots, the juggernaut, and Okafor and Giles shouting to Jay, with no shout from Jay, and nothing appears on screen until the card

#### Scenario: The door holds
- **WHEN** Jay is through `D_R16b_R16c`
- **THEN** the door slams and locks, one heavy blow hits it from the `R16b` side, and the creature makes no further sound

#### Scenario: Not the train car
- **WHEN** the creature tears metal during the run
- **THEN** the sound places it on the concourse, and no line or sound says the train car was damaged

### Requirement: The squad's last radio check from Dispatch
After the door holds, Jay SHALL call Giles and Okafor on the radio. Giles SHALL say they are up the concourse stairs and the creature is not following yet. Jay SHALL say he is in Dispatch and can't get back to them. Okafor's answer SHALL break off into static. From then until the `R16a` platform, Giles and Okafor SHALL say nothing in Jay's act.

#### Scenario: The channel drops
- **WHEN** Okafor says "Then don't try. We'll find another way round—"
- **THEN** the line breaks into static and the card follows

#### Scenario: Silence in the wing
- **WHEN** Jay crosses the wing after the cut
- **THEN** no line from Giles or Okafor plays until the squad's radio call on the `R16a` platform

### Requirement: The cut-off can be skipped once watched
The cut-off in the dark SHALL be skippable with the cutscene skip hold only once it has been watched to the end in that save slot. Skipping it SHALL go to the card or the fade-in with Jay's act state exactly as if it had played. Josh's end before the black SHALL NOT become skippable by this.

#### Scenario: First time through
- **WHEN** the cut-off plays in a slot where it has never been watched
- **THEN** no skip prompt shows and holding the skip input does nothing

#### Scenario: Skipping a replay
- **WHEN** the cut-off plays again in a slot where it was watched, and the player holds the skip input for the skip hold time
- **THEN** the dark scene ends at once, and the player is Jay in `R16c` with `D_R16b_R16c` locked, Josh's body against the wall, and `cp_wing_jay` taken

#### Scenario: Loading after the cut
- **WHEN** `cp_wing_jay` is loaded from the title
- **THEN** the cut-off in the dark does not play again

### Requirement: The squad's radio call at the train
On the `R16a` platform, Heins SHALL arrive down from `R16b` relieving her fear that Jay was lost in the concourse (`wing_heins_train_01`) and asking after Burrill, whom she sent through decon into Dispatch (`wing_heins_train_02`). Jay SHALL answer that Burrill is in Dispatch and didn't make it (`wing_jay_heins`). Between Jay's answer and Heins's closing order (`wing_heins_train_03`), the radio SHALL squelch back into range for a call with Giles and Okafor: they are climbing the main stairwell past the dead lift to the surface distress relay, Jay says TAG is holding it, and Okafor asks Katie to keep him alive. Heins SHALL close the exchange by answering Okafor, telling Jay they are running Car B back to Departure, and noting they need a full-access card from Security to open the rest of the compound. Giles and Okafor SHALL NOT come to the platform.

#### Scenario: Back in range
- **WHEN** Heins meets Jay on `R16a`, asks about Burrill, and Jay says "He's in Dispatch, Chief. He didn't make it."
- **THEN** a radio squelch sounds, Okafor calls Jay on the radio, and the exchange with Giles, Okafor, Heins and Jay plays before Heins answers Tomas and orders Jay onto Car B back to Departure for a full-access card in Security

#### Scenario: They head up, not to the train
- **WHEN** the call ends
- **THEN** Giles and Okafor have said they are climbing the main stairwell to the surface distress relay, neither appears on the platform, and Jay stays on the platform with Heins alone

#### Scenario: Reloading at the train
- **WHEN** `cp_wing_jay_train` is loaded from the title
- **THEN** the radio call does not play again

### Requirement: Episode 2 is playable from the main menu

Episode 2 SHALL be playable from New Game, starting in the Research Wing after its cold open and Sub Descent cinematic. The authored route SHALL run continuously from Josh's dock arrival through the cut to Jay and on to the Train Car B reunion.

#### Scenario: New Game starts on the dock after the opening

- **WHEN** the player starts a new Episode 2 game from the main menu
- **THEN** its cold open plays before Sub Descent, and the cinematic hands off to Josh's arrival at the dock

#### Scenario: Playing through the Research Wing

- **WHEN** the player follows the story from the dock through synthesis, the vaults, Freight, and Arrival Dispatch
- **THEN** the game cuts to Jay and he can reach the Train Car B reunion by obtaining the maintenance pass and restoring traction power

#### Scenario: Continuing from Episode 1

- **WHEN** the player continues from Episode 1's credits or the corresponding end-of-episode save
- **THEN** Episode 2 begins at Josh's dock arrival in the same slot and at the same difficulty, with the carried loadout, health, and items, without replaying either opening scene

### Requirement: Episode 2 dialogue ships with verified voice recordings
Every story dialogue line in `src/data/episodes/ep02/dialogue/*.json` SHALL reference an existing voice recording in `public/assets/vo/` generated on its speaker's pinned Gemini TTS model (or an intentional shared clip such as Episode 1's `r15a_*.mp3` call clips or credited reaction pools), with no line left at `"audio": null`. Spoken recordings SHALL match their subtitle text without TTS-dropped opening words, including Heins's `wing_heins_split_02` opening with `"You"`.

#### Scenario: No Episode 2 dialogue line is missing audio
- **WHEN** all dialogue files under `src/data/episodes/ep02/dialogue/` are inspected
- **THEN** every line has a non-null `audio` path (or array of paths) pointing to existing `.mp3` files under `public/`

#### Scenario: Heins's decon order speaks "You"
- **WHEN** `wing_heins_split_02` plays in `W7`
- **THEN** the recording begins with `"You"` matching its subtitle (`"You - through decon into Dispatch..."`) rather than dropping the opening word

### Requirement: Decontamination stands open during the emergency
From the breach on, in Josh's act and in Jay's, both decontamination rooms (`W0` and `W9`) SHALL be plain open
passages. No cycle, spray, bolt or decontamination PA SHALL run in them, and their doors SHALL stand open. The only
exceptions are the doors the story itself shuts: `W0`'s fire door into the burning lobby in Josh's act, and `D_W0_W6`
until the `W7` call has played.

#### Scenario: Josh after the breach
- **WHEN** Josh reaches either decontamination room after the alarm
- **THEN** its doors stand open apart from the sealed lobby door and, before the `W7` call, `D_W0_W6`, and nothing cycles

#### Scenario: Jay's act
- **WHEN** Jay walks through `W0` or `W9` in any direction
- **THEN** every door of the room stands open and nothing cycles

#### Scenario: After a load
- **WHEN** a checkpoint after the breach is loaded and the player walks into either decontamination room
- **THEN** the doors stand open as they did before the load

### Requirement: The Sector Comms Post is lit until the call cuts
When Josh walks into `W7` in his act, its overhead lights SHALL be on at full, white power, with no red light or lamp
in the room, however he got there: through freight storage (whose power-down left the rest of the station on backup)
or by a jump or load. Only the cut-off of Heins's call SHALL turn the overhead lights red, flooding the whole room so it reads as red
emergency light, never as pitch black. After the cut, the room SHALL stay red for the rest of Josh's act and in Jay's.

#### Scenario: Played through from freight
- **WHEN** Josh comes out of freight storage after its power-down and walks into `W7`
- **THEN** the room is lit white with no red light, and at the "and—" of Heins's fourth line its overhead lights turn
  red and light the whole room

#### Scenario: Reloading after the call
- **WHEN** `cp_wing_comms` is loaded
- **THEN** `W7`'s overhead lights are red

### Requirement: Josh's body rests on the floor
Josh's body in `R16c` SHALL lie in the same slumped corpse pose as Priya's body in Episode 1's medbay: seated on the
floor against the wall, with the head dropped and the arms hanging loose. No part of it SHALL pass through the floor or
the wall.

#### Scenario: Jay fades in on the body
- **WHEN** the view fades in on Josh's body as Jay
- **THEN** he sits slumped against the wall with his arms limp at his sides, his legs resting on the floor and not
  through it

#### Scenario: Walking around the body
- **WHEN** Jay walks around Josh's body and looks at it from the side
- **THEN** no limb is buried in the floor or raised stiffly into the air

### Requirement: Heins greets Jay as he arrives on the platform
When Jay steps onto the `R16a` platform after the switchboard, Heins SHALL appear at the top of the platform's west
steps, turn to face him, and start her first line within about a second of his arrival. She SHALL then run down the
steps to Train Car B at a jog (about 3 m/s), not a walk, and the rest of the reunion SHALL play once she is there.

#### Scenario: Stepping onto the platform
- **WHEN** Jay opens `D_maint_R16a` and walks onto the `R16a` platform
- **THEN** Heins faces him and says "Jay! You made it off the car..." right away, and runs down to the train while
  she speaks or straight after

### Requirement: Wing dressing clears the walls behind it
The research wing's wall dressing SHALL sit clear of the wall it hangs on. The research offices' (`W4`) blood on the
north and south walls SHALL stay visible up close. The South Track Tunnel's (`W12`) "TRACK MAINTENANCE →" sign SHALL
hang clear of the wall's trim rail. The Port Transfer Vestibule's status console SHALL stand clear of the wall pilasters
behind it, with nothing running through its monitor.

#### Scenario: The offices' blood up close
- **WHEN** Jay walks up to the blood on `W4`'s south wall by Hartley's body, or the north wall behind Petrakis's
- **THEN** the blood stays on the wall the whole way and does not vanish into the panels

#### Scenario: The track sign
- **WHEN** Jay looks at the "TRACK MAINTENANCE →" sign in the South Track Tunnel
- **THEN** no bar or rail crosses its face

#### Scenario: The vestibule console
- **WHEN** Josh walks past the console in the Port Transfer Vestibule
- **THEN** no pole or pilaster passes through it

#### Scenario: The synthesis lab's walls
- **WHEN** Josh looks along the synthesis lab's walls
- **THEN** no pilaster passes through the console's monitor, the freezer or the TAG poster, and no gauge is cut off by the
  east wall

### Requirement: The train checkpoint leads to the ending
Loading `cp_wing_jay_train` SHALL put Jay on the `R16a` platform with Heins by the train, play none of the reunion's
lines or the radio call again, and then play Heins's turn and the cut that end Episode 2 (security-room-scene spec).
A load at any earlier checkpoint SHALL NOT end the episode before the reunion's last line.

#### Scenario: Loading at the train
- **WHEN** `cp_wing_jay_train` is loaded from the title
- **THEN** within a few seconds of the load, Heins turns toward Car B and the picture cuts to the Security Room, with no line repeated

#### Scenario: Loading at the switchboard
- **WHEN** `cp_wing_jay_switch` is loaded and the player has not yet opened `D_maint_R16a`
- **THEN** the episode does not end until the reunion has played through `wing_heins_train_03`

### Requirement: A debug jump to Episode 2's ending
With `?debug`, a story jump SHALL start Jay on the `R16a` platform with Heins by the train, as if the reunion's lines had
just played, so the ending can be watched without playing the episode.

#### Scenario: Watching the ending
- **WHEN** the debug jump to the ending is taken
- **THEN** Heins turns for Car B, the radio comes in, and the picture cuts to the Security Room and on into Episode 2's credits

### Requirement: Josh's story scenes never talk over each other
Episode 2's scenes that lock the player's movement or speak story lines SHALL never run at the same time. A scene that
would start while another of them is running SHALL wait and start when that one ends, if its flags still allow it.

#### Scenario: Batch 47 while a call is playing
- **WHEN** a story scene is running and another story scene's trigger arrives
- **THEN** the second scene starts only after the first has ended, and no two scenes' lines are heard together

### Requirement: The analysts take cover at the alarm
When the PA reports the containment breach, Hartley and Petrakis SHALL get up from their chairs in a panic and take cover
crouched behind their desks, heads down, and stay there until the breach reaches them. Seen through the offices' glass
from the spine, they SHALL read as hiding, not seated at work. Loading a save taken after the alarm and before their
deaths SHALL put them back in cover.

#### Scenario: At the PA
- **WHEN** the breach PA plays while Josh is in the spine
- **THEN** through the glass he sees both analysts leave their seats and crouch behind the desks

#### Scenario: Loading during the breach
- **WHEN** the save taken at the alarm (`cp_wing_breach`) is loaded from the title
- **THEN** the analysts are crouched behind their desks, not sitting

### Requirement: The analysts' deaths are heard clearly through the wall
While Josh hides in the synthesis lab, the analysts' last lines, their screams and the kill's sounds SHALL be heard as
one scene through the wall: muffled alike, loud enough that every line and the destruction are clearly heard, and no
kill sound unmuffled. After the vent bursts and the creature roars, the office SHALL be torn apart for 6–8 s, louder as
it goes: several overlapping destruction sounds from different places in the offices (furniture smashed and flipped,
monitors bursting, metal racks and shelves falling, glass breaking). Both analysts' screams SHALL come at the end of it,
followed by the kill and then silence.

#### Scenario: Hiding in the lab
- **WHEN** the stalker drops into the offices while Josh is in the lab
- **THEN** Petrakis's "Get back!", the room being torn apart from several places at once, both analysts' screams at the
  end and Petrakis's last words are all clearly heard, all of them muffled as if through the wall

#### Scenario: The order of the kill
- **WHEN** the office kill plays
- **THEN** the destruction starts before either scream and grows louder, and the screams are the last voices heard
  before the silence

### Requirement: The juggernaut wrecks the security desk
When the juggernaut forces the lobby door during the breach, the sounds from the lobby SHALL include the security desk
being smashed with a crackle of shorting electrics, before its roar. From then until the fire, the lobby's light SHALL
flicker as if its wiring were shorting.

#### Scenario: From the lab
- **WHEN** the juggernaut goes through the lobby door while Josh hides
- **THEN** he hears a heavy smash and an electrical crackle from the lobby, then the roar

### Requirement: The keeper door is blocked to Josh while it stands open
In Josh's act, whenever `D_W5c_keeper` stands open, including while a guard jogs through it, an invisible wall that
stops only the player SHALL stand across the doorway on the observation room's side, so the guards pass and Josh cannot.

#### Scenario: Following a guard
- **WHEN** Josh runs after Pruitt or Kerrigan into the observation room while the keeper door is open
- **THEN** he is stopped at the doorway, and the guard runs through it unhindered
### Requirement: The Track Maintenance workers are revealed with a hit and give chase
The first time `D_tunnel_maint` opens on the active workers, the `labB` score SHALL play its ambush cue with a stab stinger and the workers SHALL turn on Jay at once. While they are active, `D_keeper_tunnel` SHALL be held open so they can follow Jay through `W12` into the Keeper's Service Hall (`W10`).

#### Scenario: The door opens on them
- **WHEN** `D_tunnel_maint` opens for the first time with the workers active, whether Jay or a worker opens it
- **THEN** a stinger hits as the door opens, the ambush cue rises, and the workers turn and come for Jay
- **AND** restoring a checkpoint with the workers still active starts the ambush cue without the stinger

#### Scenario: Backing off into the hall
- **WHEN** Jay retreats from `W13` through `W12` into `W10` with workers still active
- **THEN** the workers follow him down and up the tunnel stairs and through the held-open `D_keeper_tunnel`, and none is removed as unreachable

### Requirement: A warm lamp over Hale's arrival
The docking bay SHALL have a warm pendant lamp hanging over the spot where Director Hale waits on the dock, so he
stands in warm light when the arrival fades in.

#### Scenario: The arrival fades in
- **WHEN** the arrival fades in from black on the dock
- **THEN** Hale stands under a warm lamp, his face and the case lit warmly against the bay's cold light

### Requirement: Josh has no flashlight
Josh's act SHALL have no flashlight at all: it is off whenever his act is in force, the flashlight key does nothing,
and no prompt teaches it, however he got there (new game, jump or load). Jay's act SHALL keep his flashlight.

#### Scenario: Pressing the flashlight key as Josh
- **WHEN** the player presses the flashlight key anywhere in Josh's act
- **THEN** no light comes on and no click is heard

#### Scenario: Loading into Josh's act with the light on
- **GIVEN** a save whose flashlight was on
- **WHEN** it is loaded into Josh's act
- **THEN** the flashlight is off

#### Scenario: Jay's act
- **WHEN** the player presses the flashlight key in Jay's act
- **THEN** the flashlight toggles as usual

### Requirement: The offices lock at the alarm
When the containment-breach alarm sounds in Josh's act, the research offices' door SHALL lock at once if Josh is not
inside, with Hartley and Petrakis taking cover behind their desks; if he is inside, it SHALL lock once he has left and
it has shut behind him.

#### Scenario: At the alarm
- **WHEN** the breach PA plays while Josh is in the spine
- **THEN** the offices' door is locked and the analysts crouch behind their desks, seen through the glass

### Requirement: Petrakis carries nothing
Dr. Owen Petrakis SHALL hold nothing in his hands: the syringe his body model carries SHALL NOT be drawn, on him or on
any other body wearing that model.

#### Scenario: Looking at Petrakis
- **WHEN** Josh looks at Petrakis at his desk, in cover or dead
- **THEN** no syringe or needle is in his hand

### Requirement: The juggernaut roars over the cart throw
When the juggernaut throws the cart and the cases in the spine during the breach, its louder second roar, the one heard
at the end of Episode 1, SHALL sound from up the spine where it stands, carried down the spine to the synthesis lab.
The cart's and the cases' impacts SHALL be clearly louder than the spine's other breach sounds around them.

#### Scenario: The throw
- **WHEN** Josh, hiding in the synthesis lab, hears the juggernaut go north up the spine
- **THEN** the throw comes with Episode 1's ending roar from up the spine, and the cart crashing down is loud and
  heavy

### Requirement: Heins opens the lab over the radio
After the juggernaut has gone and the spine has been quiet a moment, Katie Heins SHALL come on the radio to anyone
left in the research wing: she is overriding the locks, has unlocked what doors she can, and anyone left should get
out through the north door. Only after her line SHALL the lab door unlock and the objective point north. No codename
of a room SHALL be spoken.

#### Scenario: The lab unlocks
- **WHEN** the spine has gone quiet after the juggernaut has left north
- **THEN** Heins's voice comes over Josh's radio telling anyone left to get out through the north door, and only then
  does the lab door unlock and the north objective show

### Requirement: The lobby fire bursts out of the doorway
As the lobby fire starts and before the fire door drops shut, an explosion SHALL sound from the lobby, the view SHALL
shake hard with a rumble, and debris and sparks SHALL be blown out of the open fire doorway into the spine toward
Josh. The debris SHALL never hurt him. Loading a save after the fire SHALL NOT replay the explosion or the debris.

#### Scenario: Walking north to the lobby
- **WHEN** Josh walks north up the spine toward the open fire door after the breach
- **THEN** an explosion booms in the lobby, the view shakes, debris and sparks fly out of the doorway, and then the fire
  door drops and seals

#### Scenario: Loading after the fire
- **WHEN** a checkpoint taken after the lobby fire is loaded
- **THEN** the door is sealed and the lobby burns, with no explosion, shake or debris

### Requirement: Josh waits for Heins's call
In the Sector Comms Post after the power drop, Heins SHALL tell Josh to stay put and wait for her call while she unlocks decon through to the Arrival Concourse, and Josh SHALL answer. Once she has gone, with `D_W0_W6` still locked, she SHALL radio that she is almost there, then that decon is open and he must go now. Only then SHALL `D_W0_W6` unlock. No line SHALL speak a room's codename.

#### Scenario: Waiting in the comms post
- **WHEN** Heins has run out through the perimeter door
- **THEN** Josh stays shut in with the comms post, Heins radios "Almost there... hold on.", then that decon is open
  and to go, and the decon door unlocks with the objective pointing to the concourse door
