# Spec Delta

## MODIFIED Requirements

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
SHALL open every wing door so the whole wing can be walked from it, and SHALL count the arrival as played, so no part of
it replays and Hale is not on the dock. Wing and freight jumps SHALL play in Josh's act.

#### Scenario: Jumping to the dock
- **WHEN** the game opens with `?debug&level=research_wing&jump=wing_dock`
- **THEN** the player stands in the docking bay facing the pool, as Josh, with no Hale and no arrival scene, and can
  walk the spine to the lobby and into `R16c`

#### Scenario: Freight jumps still work
- **WHEN** the game opens with a freight jump such as `jump=freight_booth`
- **THEN** the player lands at the freight booth in its new place, with the encounter's state set as that jump sets it,
  as Josh with no gun

## ADDED Requirements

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
