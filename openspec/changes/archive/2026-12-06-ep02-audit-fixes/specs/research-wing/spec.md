# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Neil meets Josh and shows him the bio-synthesizer
When Josh first enters the synthesis lab after decontamination, the objective SHALL move on to the BS-03 at once and
the BS-03 SHALL be ready. Once Voss's first call has finished, Neil SHALL walk over and greet him, walk to the
bio-synthesizer (BS-03), say in two lines what it does and how long he has been failing to make this batch with it,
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
- **WHEN** Neil explains the BS-03 at the machine
- **THEN** he describes a three-chamber equilibrium that has to match to the line and says he has been at this batch
  for weeks, and no line he says names a number of moves or tries

#### Scenario: Josh is free during the meeting
- **WHEN** Neil greets and explains while Josh walks about the lab or operates the BS-03
- **THEN** Josh's movement and view are never locked or turned, and Neil's lines play on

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

### Requirement: The analysts ask Josh to leave
The first time Josh walks into the offices before the breach, the analysts SHALL be talking to each other: Petrakis
grumbles about double shifts and the broken coffee machine, Hartley sends him back to work, and Petrakis wonders aloud about the Director's case
and the vault readings after it, until Hartley shuts the subject down. Then Hartley SHALL notice Josh, Josh SHALL
introduce himself, Petrakis SHALL welcome him, and Hartley SHALL tell him the office is for cleared staff and ask him
to leave. If he stays she SHALL ask once more. Whenever Josh steps back out into the spine in his act, the conversation SHALL end (a line
already started plays out, nothing more is said), and once the office door has shut behind him it SHALL lock and stay
locked, whether or not he was asked to leave, so he can cut the talk short by walking out. The analysts SHALL NOT have the wordless background chatter of crowd NPCs: every word they say is a
subtitled line. Nothing SHALL play once Josh has been asked, or after the breach.

#### Scenario: Asked out
- **WHEN** Josh walks into the offices, listens, and walks out after Hartley asks him to leave
- **THEN** the door locks behind him with a clunk and stays locked

#### Scenario: Walking out mid-talk
- **WHEN** Josh walks into the offices and walks out while Petrakis and Hartley are still talking
- **THEN** their talk stops after the line being said, and the door locks with a clunk once it has shut behind him

### Requirement: Heins leaves and Josh's flashlight is disabled
After the power drop in `W7`, Heins SHALL run out through `D_W7_perim`, which locks behind her once Josh is back in `W7` (if he followed her through it, he is never shut in behind it), ordering Josh to go through decontamination into Arrival Dispatch (`R16c`), turn his light off, and wait at `D_R16b_R16c` until she unseals it. Josh has no flashlight in his act at all (see "Josh has no flashlight"), so nothing about it changes here; `D_W0_W6` SHALL unlock, the objective SHALL point to `D_R16b_R16c`, and checkpoint `cp_wing_comms` SHALL save.

#### Scenario: Heins takes the perimeter door
- **WHEN** Heins finishes her order to Josh after the power drop
- **THEN** she runs west out through `D_W7_perim`, the door locks behind her, `D_W0_W6` unlocks, and `cp_wing_comms` saves

#### Scenario: An invisible wall keeps Josh out
- **WHEN** Heins is through `D_W7_perim` (flag `wing_heins_past`)
- **THEN** an invisible wall (no mesh, collision only) across the doorway on the `W7` side stops Josh walking in after her, and it never stands in her way as she runs through

#### Scenario: Following her through the perimeter door
- **WHEN** Josh steps through `D_W7_perim` after Heins as she leaves
- **THEN** the door stays open until he is back in `W7`, then locks, and only then does her scene finish and `cp_wing_comms` save

#### Scenario: Flashlight stays off into R16c
- **WHEN** Heins tells Josh to kill his light and the player presses the flashlight key afterwards in Josh's act
- **THEN** no flashlight comes on

### Requirement: The Sector Comms Post is lit until the call cuts
When Josh walks into `W7` in his act, its main lights SHALL be on at full, white power, and its red emergency light
SHALL be off, however he got there: through freight storage (whose power-down left the rest of the station on backup)
or by a jump or load. Only the cut-off of Heins's call SHALL drop the main lights out and light the emergency light, a strong red that
floods the whole room so it reads as red emergency light, never as pitch black.
After the cut, the room SHALL stay on emergency backup for the rest of Josh's act and in Jay's.

#### Scenario: Played through from freight
- **WHEN** Josh comes out of freight storage after its power-down and walks into `W7`
- **THEN** the room is lit white with no red light, and at the "and—" of Heins's fourth line its white lights die and
  the whole room is lit red by the emergency light

#### Scenario: Reloading after the call
- **WHEN** `cp_wing_comms` is loaded
- **THEN** `W7` is on its red emergency light with its main lights out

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
