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
hall 8 m wide and 36 m long running south from the lobby, two specimen vaults facing each other across the spine near its north end, offices and a
synthesis lab off the spine's east side, the freight entry hall off its west side, and at its south end a second decontamination room and, through it, the
docking bay.

#### Scenario: Walking the spine from the lobby
- **WHEN** the player walks the spine from the lobby to the dock
- **THEN** they pass the two vaults, then the offices and the freight entry hall, then the synthesis lab, and pass
  through the dock decontamination room into the docking bay

#### Scenario: Room sizes
- **WHEN** the wing's rooms are measured
- **THEN** each has the size the design's grid gives it, to the cell

### Requirement: Vaults seen through observation glass
Each vault SHALL have a shut vault door onto the spine and observation glass, from floor to ceiling and one cell wide,
in its wall onto the spine. The juggernaut's vault SHALL be 8 m tall.

#### Scenario: Looking into a vault
- **WHEN** the player stands in the spine between the vault doors
- **THEN** they can see into both vaults through their glass, and cannot walk into either

### Requirement: Docking bay with the moon pool
The docking bay SHALL have a moon pool opening in its floor, 8 x 4 m, reached from the spine only through the dock
decontamination room, with a stand-in for the docked personnel sub, about 8 x 3 m, standing in the opening until the sub's model replaces it.

#### Scenario: Judging the bay's scale
- **WHEN** the player enters the docking bay from its decontamination room
- **THEN** the pool opening and the sub stand-in are in front of them, and the player cannot fall into the opening

### Requirement: The freight route returns to R16c
The freight hall's entry SHALL open off the spine, and its exit SHALL lead through a service corridor and the
decontamination room into `R16c`, without passing through the spine or the lobby.

#### Scenario: Through freight and out
- **WHEN** the player goes from the spine into the freight entry hall, through the hall, and out of its exit
- **THEN** the service corridor brings them into the decontamination room, and its door brings them into `R16c` with
  `D_R16b_R16c` in view

### Requirement: A sterile white wing
Every wing room SHALL be finished in clean white: walls, ceilings, trim, pipes, doors and their frames, and the dock's
pool rail, with white tile floors. The two specimen vaults SHALL be the exception inside the wing: dark containment
rooms (palette `control`), dimly lit, so each creature is only just seen through the glass. Freight storage, inside the
wing, SHALL keep the docking ring's dark industrial look, and no Episode 1 room SHALL change.

#### Scenario: Pure white
- **WHEN** the player stands in a lit wing room
- **THEN** its walls, ceiling, floor and doors read white, not grey, and carry no texture pattern

#### Scenario: Walking from the spine into freight
- **WHEN** the player walks from the white spine into the freight entry hall
- **THEN** the spine and its door are white, and the freight hall beyond is dark and industrial as before

#### Scenario: Looking into a vault
- **WHEN** the player looks through either vault's observation glass from the white spine
- **THEN** the vault beyond is dark, and its pacing creature reads only as a shape

### Requirement: The spine is a padded round tunnel
The spine SHALL be a round tunnel lined with white quilted pads, its crown above the hall's centre line, with a padded
opening in front of every door and window along it, and red siren lights set evenly down both walls, off until a later
change switches them on.

#### Scenario: Walking the spine
- **WHEN** the player walks the spine from the lobby toward the dock
- **THEN** the walls and ceiling are one padded tube, and every door and window along it stands in a padded opening

#### Scenario: Sirens waiting
- **WHEN** the wing is entered
- **THEN** six unlit red sirens stand on each tunnel wall, evenly spaced, and turn only when the wing's siren event fires

### Requirement: Windows into the wing's rooms
Each wing room that shares a free wall with a walkable room SHALL have a sealed glass window in it, so the offices, the
synthesis lab, the dock decontamination room and the security lobby can be seen into from next door. Freight storage
SHALL have no window onto the white wing.

#### Scenario: Looking into the offices
- **WHEN** the player walks the spine past the offices and the synthesis lab
- **THEN** they see into each through glass beside its door, and cannot walk through the glass

#### Scenario: Seeing the dock before entering it
- **WHEN** the player stands at the spine's south end
- **THEN** they see through the dock decontamination room's two windows into the docking bay

### Requirement: Episode 1's door to the wing is a dead end
In Episode 1, `D_R16b_R16c` SHALL stay shut as it always has, and Episode 1's `R16c` SHALL be unchanged. In
`research_wing`, `D_R16b_R16c` SHALL lead to no room and stay shut; Jay's act starts inside `R16c` with it behind him.

#### Scenario: Episode 1 at the arrival concourse
- **WHEN** Episode 1 reaches `R16b`
- **THEN** `D_R16b_R16c` is shut as before, and Episode 1's level contains no wing room

#### Scenario: Episode 2's R16c
- **WHEN** the player stands in `research_wing`'s `R16c`
- **THEN** the door into `W0` is in its east end, and `D_R16b_R16c` in its north wall stays shut

### Requirement: Debug jumps into the wing
With `?debug`, the `research_wing` level SHALL offer a jump into each part of the wing: the dock, the synthesis lab, the
offices, the vaults, the lobby, both decontamination rooms, the service corridor and `R16c`. A wing jump SHALL land inside its room facing into it,
SHALL open every wing door so the whole wing can be walked from it, and SHALL count the arrival and the lab meeting as
played, so no part of them replays, Hale is not on the dock, Neil is at his bench and the bio-synthesizer is ready.
Wing and freight jumps SHALL play in Josh's act.

#### Scenario: Jumping to the dock
- **WHEN** the game opens with `?debug&level=research_wing&jump=wing_dock`
- **THEN** the player stands in the docking bay facing the pool, as Josh, with no Hale and no arrival scene, and can
  walk the spine to the lobby and into `R16c`

#### Scenario: Jumping to the lab
- **WHEN** the game opens with `jump=wing_lab`
- **THEN** the player stands in the synthesis lab, Neil works at his bench with no greeting, and the bio-synthesizer
  shows its prompt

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
- **THEN** the player is Josh on the dock beside the sub stand-in, with Josh's body under the camera and no gun

#### Scenario: Jay's act
- **WHEN** the flag `act_jay` is set
- **THEN** the player has Jay's body and the pistol

### Requirement: Josh arrives and hands Hale the case
Josh's act SHALL open on the dock with a short fade from black, Josh holding the sealed case (`tag_case`). Director
Hale SHALL be waiting on the dock and ask for the case before anything else; the player SHALL hand it over at a prompt
on Hale's held-out hand (or Hale takes it after a wait), and it SHALL leave the player's items. Hale SHALL then hand
Josh a station radio (`station_radio`) the same way, say that Voss cannot meet him because Lab B is under quarantine,
point him to the synthesis lab, and walk off north into the dock decontamination room. He SHALL go through it and up
the spine and be taken off-stage once out of the player's view. Movement SHALL be locked, with the look free, until
Hale is inside the decontamination room.

#### Scenario: Handing over the case
- **WHEN** Hale has asked for the case and the player uses the "Hand over the case" prompt on him
- **THEN** the case is no longer among the player's items, and Hale goes on to the radio

#### Scenario: Ignoring the prompt
- **WHEN** the player does nothing for 30 s after Hale asks
- **THEN** Hale takes the case anyway and the scene goes on

#### Scenario: Hale leaves
- **WHEN** Hale's last line ends
- **THEN** he walks north into the dock decontamination room, which cycles for him while its dock door refuses Josh,
  then leaves up the spine, and is gone from the level once out of view

### Requirement: The dock decontamination room cycles
When Josh steps into the middle of the dock decontamination room after Hale has gone, both its doors SHALL lock, its
light SHALL turn violet with a hiss for about 4 s, and then its light SHALL return to white and the spine door SHALL
open. An objective SHALL then point to the synthesis lab, and a checkpoint SHALL be taken.

#### Scenario: Walking through decontamination
- **WHEN** Josh walks from the dock into the decontamination room after Hale has left
- **THEN** the doors shut behind and ahead of him, the room turns violet and hisses, and the spine door opens after,
  with the objective "find the synthesis lab" set

### Requirement: Voss's first call
When Josh first enters the spine after decontamination, Voss SHALL call him on the radio from Lab B: she welcomes him,
apologises for not meeting him at the dock, and asks him to start Batch 47 in the synthesis lab and bring it to Lab B.
Josh SHALL answer once. The call SHALL play once.

#### Scenario: Entering the spine
- **WHEN** Josh steps from the dock decontamination room into the spine
- **THEN** Voss's three radio lines play, unpositioned with the radio's squelch, with Josh's reply after the first

### Requirement: Story jumps for each act
With `?debug`, `research_wing` SHALL offer `josh_dock` (the arrival from its first frame), `josh_spine` (the spine
just past decontamination, with everything before it done and Voss's call starting as the player lands) and
`jay_r16c` (Jay's act from its start in `R16c`, every wing door open). Each SHALL set the flags of everything before
it.

#### Scenario: Josh at the spine
- **WHEN** the game opens with `jump=josh_spine`
- **THEN** the player is Josh in the spine facing north, holding the radio, the synthesis-lab objective set, and Voss's
  call plays

#### Scenario: Jay in R16c
- **WHEN** the game opens with `jump=jay_r16c`
- **THEN** the player is Jay with his pistol, in `R16c` facing into the room with `D_R16b_R16c` shut behind him

### Requirement: Neil Ashby works in the synthesis lab
The synthesis lab SHALL hold Neil Ashby at his bench: the same NPC, body and voice as the scientist of freight's
Cutscene 1 (`freight_sci_a`, speaker `crew_freight_sci`), whose subtitles name him "Neil".

#### Scenario: Neil's subtitles
- **WHEN** Neil speaks, in the lab or in freight's Cutscene 1
- **THEN** his subtitle starts "Neil:"

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, and once Voss's first call has finished, Neil SHALL
walk over and greet him, walk him to the bio-synthesizer (BS-03), say in two lines how it works, and go back to his
bench. Movement SHALL be locked, with the look free, until Neil has gone back. Then the BS-03 SHALL be ready and an
objective SHALL point at it. The meeting SHALL play once.

#### Scenario: Walking into the lab
- **WHEN** Josh walks into the synthesis lab for the first time
- **THEN** the "find the synthesis lab" objective completes, Neil greets him, they walk to the BS-03, Neil explains it
  and goes back to his bench, and the BS-03 shows "Operate the bio-synthesizer"

#### Scenario: During Voss's call
- **WHEN** Josh walks into the lab while Voss is still talking on the radio
- **THEN** Neil looks up but waits for the call to end before greeting him

### Requirement: Josh makes Batch 47
When Josh solves the BS-03 in the synthesis lab, he SHALL receive Batch 47 (`batch47`), flag `wing_batch47_done` SHALL
be set and a checkpoint (`cp_wing_batch47`) taken. Neil SHALL react, Josh SHALL tell Voss on the radio, and Voss SHALL
answer on the radio that he should bring it straight up to Lab B and that the train is north. An objective SHALL then
point north up the spine to the stretch between the vault doors.

#### Scenario: Solving the synthesizer
- **WHEN** the batch equalizes and the synthesis finishes
- **THEN** Batch 47 is among Josh's items, Neil congratulates him, Voss answers on the radio, and the objective points
  north up the spine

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
The spine SHALL have a white guard desk beside the vault doors, on the east side just south of the Specimen Vault's
door, leaving the tunnel walkable past it: the desk with a monitor, two chairs, a mug, the sign-in clipboard and a
spread of papers. Two vault guards in Jay's body model SHALL be at it: Dale Kerrigan, the senior officer, standing at
the desk, and Theo Pruitt seated behind it. Their subtitles SHALL name them "Kerrigan" and "Pruitt".

#### Scenario: Walking up the spine
- **WHEN** Josh walks north up the spine toward the vaults
- **THEN** he sees the desk against the east wall with Kerrigan standing at it and Pruitt in a chair behind it, and can
  walk past it on the west side

### Requirement: The guards stop Josh at the vault desk
When Josh walks up to the desk carrying Batch 47, Kerrigan SHALL step out and stop him: nobody goes north of the vaults
until the Director signs off. Pruitt SHALL joke ("Director's orders"); Josh SHALL say Voss is waiting; Kerrigan SHALL
tell him to wait and call it in on his radio. Movement SHALL be locked, with the look free, until Kerrigan has called
it in. The stop SHALL play once, and not before Batch 47 is made.

#### Scenario: Reaching the desk with Batch 47
- **WHEN** Josh, holding Batch 47, walks up to the vault desk
- **THEN** Kerrigan steps into his path and the guards stop him, Kerrigan calls it in, and control returns

#### Scenario: Before Batch 47
- **WHEN** Josh walks past the desk before making Batch 47
- **THEN** the guards do not stop him

### Requirement: Waiting at the vault desk
Once Kerrigan has called it in, the to-Lab-B objective SHALL complete, an objective to wait at the desk SHALL be set,
the flag `wing_vaults_stopped` SHALL be set and a checkpoint taken. Pruitt SHALL grumble that the Director came down
with a case and sent them out of the observation room, and Kerrigan SHALL cut him short. When the conversation ends the
event `wing:vaults_waiting` SHALL be emitted, and loading a save taken after the stop SHALL emit it again once play
starts.

#### Scenario: After the call
- **WHEN** Kerrigan has called it in
- **THEN** the objective says to wait at the desk, a checkpoint is taken, and after Pruitt's grumble the event
  `wing:vaults_waiting` fires

#### Scenario: Loading at the desk
- **WHEN** a save taken at `cp_wing_vaults` is loaded from the title
- **THEN** Josh is at the desk with the guards, the lobby door is locked, and `wing:vaults_waiting` fires once play
  starts

### Requirement: The way north is shut in Josh's act
The spine's door into the security lobby, `D_W1_W2`, SHALL stay locked in Josh's act, so he cannot go north past the
vaults; scenes MAY open it for others and lock it again, and the breach leaves it standing open, then sealed by the
fire. The wing jumps SHALL still open it.

#### Scenario: Trying the lobby door while waiting
- **WHEN** Josh walks to the spine's north end after the guards stop him
- **THEN** the lobby door stays shut and refuses him

#### Scenario: A guard goes north
- **WHEN** a guard leaves north during the breach
- **THEN** the door opens for him and locks again behind him

### Requirement: The papers on the vault desk
The vault desk SHALL hold two readable documents: the guard post's sign-in sheet, which lists the guards' shift with
their initials and "HALE, D. · DIRECTOR'S INSPECTION · VAULTS A/B" that morning with no time out; and the Vault B
specimen record, which names the creature as *Hadalophagus* sp. nov. "B-47" and gives containment notes in TAG's
passive voice, with nothing about what the creature is or where it came from.

#### Scenario: Reading the desk
- **WHEN** Josh reads the clipboard and the papers on the vault desk
- **THEN** the sign-in sheet shows Hale's inspection of both vaults that morning, and the specimen record names
  *Hadalophagus* sp. nov. "B-47"

### Requirement: Dim vaults with their creatures pacing
Both vaults SHALL be lit dimly. The juggernaut SHALL pace the Specimen Vault and the stalker the Stalker Vault as
scenery creatures, each only just seen as a moving shape through its observation glass. The juggernaut SHALL roar now
and then, muffled and deep, while Josh is near the vaults, never over dialogue.

#### Scenario: At the glass
- **WHEN** Josh looks through either vault's glass from the spine
- **THEN** the vault is dim, and a large shape walks slowly back and forth inside it

### Requirement: Story jump to the vault desk
With `?debug`, `research_wing` SHALL offer `josh_vaults`: Josh in the spine a few metres south of the vault desk, facing
north, with everything up to Batch 47 done, Batch 47 and the radio held and the objective north set. Walking up to the
desk SHALL start the stop.

#### Scenario: Jumping to the vaults
- **WHEN** the game opens with `jump=josh_vaults`
- **THEN** Josh stands in the spine facing the desk, holding Batch 47, and walking north to it starts the guards' stop

### Requirement: The readings go wrong at the vault desk
While Josh waits at the vault desk, the desk monitor SHALL alarm 2 s after he puts down a paper from the desk, or 20 s
after the wait began, whichever comes first. Pruitt SHALL say the Specimen Vault's readings have gone flat, Kerrigan
SHALL send him round by the keeper's hatch to look, and Pruitt SHALL leave north through the lobby door, which SHALL
lock again behind him. From the alarm on, the Specimen Vault SHALL be empty.

#### Scenario: Waiting without reading
- **WHEN** Josh waits at the desk and reads nothing
- **THEN** about 20 s after the guards fall quiet the monitor beeps, Pruitt reads it out, and Kerrigan sends him north

#### Scenario: Reading a paper
- **WHEN** Josh reads the sign-in sheet while waiting
- **THEN** the monitor beeps about 2 s after he puts it down

#### Scenario: Following Pruitt
- **WHEN** Josh walks after Pruitt as he goes through the lobby door
- **THEN** Josh cannot move until the door has shut and locked behind Pruitt

### Requirement: Pruitt is killed on the radio
Pruitt SHALL report on the radio that the keeper's hatch is open with its seal cut, Kerrigan SHALL tell him not to go
in, and Pruitt SHALL report the vault empty, then be cut off mid-scream with the juggernaut's roar. Kerrigan SHALL shout
for him. No body SHALL be shown.

#### Scenario: On air
- **WHEN** Pruitt has gone north
- **THEN** his voice comes over the radio wherever Josh stands, ends in a scream cut off by a roar, and Kerrigan shouts
  his name

### Requirement: The station alarm
When Pruitt is cut off, the spine's twelve red sirens SHALL start turning, the spine's, the lab's and the offices'
lights SHALL pulse red, an alarm SHALL sound, the PA SHALL report a containment breach in TAG's passive voice, and the
flag `wing_breach` SHALL be set.

#### Scenario: The alarm starts
- **WHEN** Kerrigan has shouted for Pruitt
- **THEN** the sirens turn, the lights pulse red and the PA says a containment breach has been reported

### Requirement: Josh hides in the offices
After the alarm Kerrigan SHALL order Josh into the research offices and run north through the lobby door, which SHALL
lock behind him; the objective SHALL point to the offices and a checkpoint SHALL be taken. Josh SHALL walk there under
his own control. When he enters the offices their door SHALL lock behind him, and while he stays there he SHALL hear,
and not see: the Stalker Vault's door forced; Neil on the radio saying something got into the lab and took his leg,
Josh answering, and Neil saying he is going to hide in freight storage; Kerrigan on the radio saying Pruitt is gone and
telling him to keep quiet; the Specimen Vault's door forced, the juggernaut's roar and something dragged north up the
spine and out through the lobby door. The spine's lights SHALL fail to a flicker meanwhile. Then, after a quiet spell,
the office door SHALL unlock, the objective SHALL point north along the blood, and a checkpoint SHALL be taken. Both
vaults SHALL be empty from then on, and Neil gone from the lab.

#### Scenario: Into the offices
- **WHEN** Josh walks into the offices after Kerrigan has gone
- **THEN** the door locks behind him and the radio calls and sounds of the breach play in order

#### Scenario: It goes quiet
- **WHEN** the dragging has gone north and the spine has been quiet a few seconds
- **THEN** the office door unlocks, the objective points north and a checkpoint is taken

### Requirement: Two blood trails in the spine
Once the breach has passed the offices, the spine SHALL show two fresh blood trails, appearing only where Josh is not
looking: Neil's, narrow, from the lab door across the spine through the freight door and the freight entry hall to the
door into freight storage; and a wide drag trail from the Specimen Vault's forced door north to the lobby door, which
SHALL stand open, and on into the lobby. The Stalker Vault's and the Specimen Vault's doors SHALL stand forced partly
open. No body SHALL be shown.

#### Scenario: Out of the offices
- **WHEN** Josh walks out of the offices
- **THEN** he sees Neil's trail leading to the freight door and the wide trail leading north to the open lobby door

### Requirement: The lobby fire behind the fire door
The lobby door SHALL be a fire door: a bulkhead with a wire-glass window. When Josh walks north along the wide trail
toward it, a fire SHALL break out in the lobby, his movement locked and his view turned to the door, and the door SHALL
drop shut and seal. The fire SHALL be seen through the window: flames, smoke and a flickering orange light, with a
muffled roar of fire. The PA SHALL report the fire and the sealed fire doors in TAG's passive voice, Josh SHALL say
freight is the way, and the flag `wing_fire` SHALL be set.

#### Scenario: Following the wide trail
- **WHEN** Josh walks north up the spine past the vault doors after the breach
- **THEN** flames burst up in the lobby, the fire door drops and seals, and through its glass the lobby burns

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
the Specimen Vault's door forced and, before the fire, the lobby door open; after the fire, the fire door sealed with
the lobby burning behind it and the freight door unlocked.

#### Scenario: Loading at the trails
- **WHEN** the save taken when the office door unlocked is loaded from the title
- **THEN** the sirens turn, both trails are there, the lobby door stands open, and walking north starts the fire

#### Scenario: Loading after the fire
- **WHEN** the save taken after the fire is loaded from the title
- **THEN** the fire door is sealed with the fire behind its glass and the freight door opens

### Requirement: Jay's act shows the breach's aftermath
In Jay's act the wing SHALL show the breach's aftermath: the sirens turning, both blood trails, both vault doors forced,
no guards and no Neil, and the lobby burnt out: scorched, its fire out, its light failing.

#### Scenario: Jay in the lobby
- **WHEN** Jay's act starts and he walks into the security lobby
- **THEN** its floor is scorched, nothing burns, its light flickers low, and the wide trail leads into the spine

### Requirement: Story jumps into the breach
The debug jump `josh_breach` SHALL land Josh just inside the offices with everything up to the alarm done (Batch 47 and
the radio held), so the hiding plays as he lands; `josh_trails` SHALL land him in the spine outside the office door
after the hiding, the trails there and the lobby door open, so walking north starts the fire. Both SHALL put the wing in
the state a load would.

#### Scenario: Jumping to the trails
- **WHEN** the level is opened with `jump=josh_trails`
- **THEN** Josh stands outside the office door with both trails in front of him, the sirens turning, and the objective
  pointing north
