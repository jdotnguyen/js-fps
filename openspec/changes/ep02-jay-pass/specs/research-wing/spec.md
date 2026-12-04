# Spec Delta

## ADDED Requirements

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
In Jay's act the security lobby SHALL be burnt out: no flames, soot on its floor and walls, smoke rising thinly from
smouldering heaps to the ceiling, a low brown failing light. The fire door into the spine SHALL be jammed about three
quarters open, so Jay can walk under its leaf into the spine.

#### Scenario: Through the fire door
- **WHEN** Jay crosses the lobby to the fire door
- **THEN** its leaf hangs jammed above head height and he walks under it into the spine

### Requirement: The wrecked guard desk
In Jay's act the guard desk SHALL be wrecked: both chairs over, the mug gone. Its sign-in sheet and specimen record SHALL
stay on the desk and readable. The sirens SHALL still turn and the spine stay red.

#### Scenario: At the desk
- **WHEN** Jay reaches the guard desk
- **THEN** the chairs lie tipped over, and the sign-in sheet still opens with the Director's 09:12 entry

### Requirement: The guards' fates
In Jay's act Kerrigan's body SHALL lie inside the Specimen Vault, against its wall beside the forced door, in a corpse
pose with blood. Pruitt SHALL NOT be found: his drag trail ends in `R16c`'s dark west end. Neither body SHALL be shown in
Josh's act.

#### Scenario: Into the vault
- **WHEN** Jay walks in through the Specimen Vault's forced door with his flashlight on
- **THEN** a guard in Jay's own uniform lies dead against the wall beside the door

### Requirement: The vault observation room
The wing SHALL have a vault observation room off the spine's north-east corner, opposite the lobby door, with sealed
glass in its south wall looking into the Specimen Vault. Its door SHALL stay locked in Josh's act and SHALL stand open in
Jay's act.

#### Scenario: Josh at the door
- **WHEN** Josh tries the observation room's door
- **THEN** it is locked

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
empty of its creature, and its observation glass onto the spine SHALL be cracked from inside.

#### Scenario: Passing the vault
- **WHEN** Jay walks the spine past the Specimen Vault
- **THEN** its glass is cracked, its door hangs open, and nothing moves inside

### Requirement: The empty dock
In Jay's act the docking bay SHALL be empty: no sub in the moon pool. Walking into the bay SHALL play Jay's line "Sub's
gone. Course it is.", complete his objective, and take checkpoint `cp_wing_jay_dock`. Nothing SHALL follow it: the
episode SHALL NOT end here, and `episode.json` SHALL stay `comingSoon`.

#### Scenario: Reaching the dock
- **WHEN** Jay walks from the dock decontamination room into the bay
- **THEN** the pool is empty, Jay says the sub is gone, the objective completes, and a checkpoint is taken

### Requirement: Jay's pass survives a load
Loading any save in Jay's act SHALL restore his pass's state: the lobby burnt out and its fire door jammed, the desk
wrecked, the Specimen Vault open, dark, its glass cracked and Kerrigan's body in it, the observation room open, the
sub gone, and Josh's body in `R16c`. A scene already played SHALL NOT replay.

#### Scenario: Reloading after the reveal
- **WHEN** `cp_wing_jay_case` is loaded from the title
- **THEN** Jay stands in the observation room with the case open, the vault door open and the objective still the dock,
  and nothing is said

### Requirement: Story jumps through Jay's pass
With `?debug`, `research_wing` SHALL offer `jay_lobby` (the burnt lobby, facing the jammed fire door), `jay_vaults`
(the spine outside the open Specimen Vault, the observation room in reach) and `jay_dock` (the dock decontamination room
facing the bay, the directive read). Each SHALL set the flags of everything before it and put the wing in the state a
load would; walking into the bay from `jay_dock` SHALL play the dock.

#### Scenario: Jumping to the vaults
- **WHEN** the level is opened with `jump=jay_vaults`
- **THEN** Jay stands in the spine facing the open Specimen Vault with the goal set, and the observation room's door
  stands open across the spine's north end

## MODIFIED Requirements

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

### Requirement: Vaults seen through observation glass
Each vault SHALL have a vault door onto the spine and observation glass, from floor to ceiling and one cell wide, in its
wall onto the spine. The juggernaut's vault SHALL be 8 m tall and SHALL also be seen from the vault observation room
through that room's glass. In Josh's act both vault doors SHALL stay shut until the breach forces them, and neither vault
can be walked into.

#### Scenario: Looking into a vault
- **WHEN** the player stands in the spine between the vault doors in Josh's act
- **THEN** they can see into both vaults through their glass, and cannot walk into either

### Requirement: Docking bay with the moon pool
The docking bay SHALL have a moon pool opening in its floor, 8 x 4 m, reached from the spine only through the dock
decontamination room, with a stand-in for the docked personnel sub, about 8 x 3 m, standing in the opening in Josh's act
until the sub's model replaces it. In Jay's act the opening SHALL be empty.

#### Scenario: Judging the bay's scale
- **WHEN** the player enters the docking bay from its decontamination room in Josh's act
- **THEN** the pool opening and the sub stand-in are in front of them, and the player cannot fall into the opening

### Requirement: Debug jumps into the wing
With `?debug`, the `research_wing` level SHALL offer a jump into each part of the wing: the dock, the synthesis lab, the
offices, the vaults, the lobby, both decontamination rooms, the service corridor and `R16c`. A wing jump SHALL land inside its room facing into it,
SHALL open every wing door but the two vault doors and the observation room's, so the whole wing can be walked from it,
and SHALL count the arrival and the lab meeting as played, so no part of them replays, Hale is not on the dock, Neil is
at his bench and the bio-synthesizer is ready. Wing and freight jumps SHALL play in Josh's act.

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

### Requirement: Story jumps for each act
With `?debug`, `research_wing` SHALL offer `josh_dock` (the arrival from its first frame), `josh_spine` (the spine
just past decontamination, with everything before it done and Voss's call starting as the player lands) and
`jay_r16c` (Jay's act from its start in `R16c`, in the state the cut to Jay leaves, his goal following as after the
cut). Each SHALL set the flags of everything before it.

#### Scenario: Josh at the spine
- **WHEN** the game opens with `jump=josh_spine`
- **THEN** the player is Josh in the spine facing north, holding the radio, the synthesis-lab objective set, and Voss's
  call plays

#### Scenario: Jay in R16c
- **WHEN** the game opens with `jump=jay_r16c`
- **THEN** the player is Jay with his pistol, in `R16c` facing into the room with `D_R16b_R16c` shut behind him, and a
  few seconds later he names the dock and the objective is set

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
