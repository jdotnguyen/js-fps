# research-wing Specification Delta

## ADDED Requirements

### Requirement: Sector Comms Post off the service corridor
The wing SHALL have a Sector Comms Post (`W7`, cells `16,13` and `17,13`) opening west off the service corridor (`W6`, door `D_W6_W7` at `18,13,w`), south of `R16c` and north of freight storage. Its west wall SHALL hold a script-locked perimeter security door (`D_W7_perim`) into a sealed stub (`W7a`, cell `15,13`), and the room SHALL hold a rail-comms desk and dark `R16` camera monitors.

#### Scenario: Entering from the service corridor
- **WHEN** the player walks west through `D_W6_W7` from `W6`
- **THEN** they enter `W7` with the rail-comms desk, dark `R16` monitors, and `D_W7_perim` on the west wall

#### Scenario: The perimeter door stays shut to the player
- **WHEN** Josh or Jay tries `D_W7_perim`
- **THEN** it stays locked and refuses them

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
In `W7`, the rail-comms console SHALL chime as the lower rail bus comes online, and Heins SHALL hail Transit Car One locally in the room while Jay and Okafor answer over the console's radio channel, reusing the shipped Episode 1 recordings (`r15a_heins_01..04`, `r15a_jay_01..02`, `r15a_okafor_02`) with inverted channels. At the cut-off of `r15a_heins_04`, static and `trainPowerDown` SHALL play and `W7`'s lights SHALL drop to emergency backup.

#### Scenario: Hearing the call from Heins's side
- **WHEN** the rail-comms console chimes during Josh's meeting with Heins
- **THEN** Heins's four lines play spatially from her in `W7` on `local` while Jay's and Okafor's replies play on `radio`

#### Scenario: Power drops mid-sentence
- **WHEN** Heins's fourth line cuts off on "and—"
- **THEN** static and the traction power-down sound play and `W7`'s main light drops out

### Requirement: Heins leaves and Josh's flashlight is disabled
After the power drop in `W7`, Heins SHALL run out through `D_W7_perim`, which locks behind her once Josh is back in `W7` (if he followed her through it, he is never shut in behind it), ordering Josh to go through decontamination into Arrival Dispatch (`R16c`), turn his light off, and wait at `D_R16b_R16c` until she unseals it. Josh's flashlight SHALL switch off and stay disabled (`flashlight: false`) for the rest of his act, `D_W0_W6` SHALL unlock, the objective SHALL point to `D_R16b_R16c`, and checkpoint `cp_wing_comms` SHALL save.

#### Scenario: Heins takes the perimeter door
- **WHEN** Heins finishes her order to Josh after the power drop
- **THEN** she runs west out through `D_W7_perim`, the door locks behind her, `D_W0_W6` unlocks, and `cp_wing_comms` saves

#### Scenario: Following her through the perimeter door
- **WHEN** Josh steps through `D_W7_perim` after Heins as she leaves
- **THEN** the door stays open until he is back in `W7`, then locks, and only then does her scene finish and `cp_wing_comms` save

#### Scenario: Flashlight stays off into R16c
- **WHEN** Heins tells Josh to kill his light and the player presses the flashlight key afterwards in Josh's act
- **THEN** the flashlight turns off and does not switch back on

### Requirement: The concourse door opens onto darkness before the growl
In Josh's act after `cp_wing_comms`, `R16c` SHALL be pitch black with no room light spilling in, leaving only `D_R16b_R16c`'s lit door panel visible. Walking up to or using `D_R16b_R16c` SHALL lock player control where Josh stands (cutscene bars, no walking him anywhere), unlock and slide `D_R16b_R16c` open onto pitch-black `R16b`, play Josh's quiet relief, and then sound the juggernaut's low growl inside `R16c` on his left before a hard cut to black. Waiting in `R16c` away from the door SHALL start nothing.

#### Scenario: Reaching or using the concourse door
- **WHEN** Josh walks up to or uses `D_R16b_R16c` in pitch-black `R16c`
- **THEN** control locks, `D_R16b_R16c` slides open onto dark `R16b`, Josh breathes relief, the juggernaut growls inside `R16c`, and the screen cuts to black

#### Scenario: Waiting in pitch-black R16c
- **WHEN** Josh stands inside `R16c` without approaching the door
- **THEN** nothing happens until he walks up to it

## MODIFIED Requirements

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
facing into it with `D_R16b_R16c` shut behind him. A black card SHALL read "ARRIVAL DISPATCH" with "LATER" beneath,
then the view SHALL fade in on Josh's body slumped against the wall, bloodied, where the cut left him: one anchor for the
cut and the body, in Jay's view from his start and on neither door's threshold. Jay SHALL say one short line, and
checkpoint `cp_wing_jay` SHALL be taken.

#### Scenario: Freight stays behind Jay
- **WHEN** Jay walks down the service corridor to the freight door in Jay's act
- **THEN** `D_W6_freight` stays locked, and freight is as Josh escaped it, so nothing there plays Neil Ashby's death again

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

### Requirement: Story jumps out of freight
With `?debug`, `research_wing` SHALL offer `josh_service` (the service corridor just out of freight, Batch 47 and the radio held: the corridor's beat plays as he lands), `josh_comms` (just inside `W7` from `W6`, `wing_service` set, Heins at the desk: the Heins call scene starts as he lands), and `josh_r16c` (just inside pitch-black `R16c` from `W0`, `wing_comms_done` set, flashlight off and disabled, the objective pointing at `D_R16b_R16c`: approaching or using the door starts the end). Each SHALL put the wing in the state a load would.

#### Scenario: Jumping to the comms call
- **WHEN** the level is opened with `jump=josh_comms`
- **THEN** Josh stands at `W7`'s entrance and Heins challenges him before the rail-comms call plays

#### Scenario: Jumping into R16c
- **WHEN** the level is opened with `jump=josh_r16c`
- **THEN** Josh stands inside pitch-black `R16c` with his flashlight off and disabled, facing `D_R16b_R16c`, and approaching or using the door starts the end

## REMOVED Requirements

### Requirement: The concourse door stays shut to Josh
**Reason**: Replaced by the pitch-black `R16c` staging where Heins unseals `D_R16b_R16c` onto dark `R16b` right before the juggernaut growls inside `R16c`.
**Migration**: Covered by `The concourse door opens onto darkness before the growl` and `The juggernaut kills Josh unseen`.
