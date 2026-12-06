# flooded-tunnel Specification

## Purpose
Defines the flooded maintenance tunnel (R09) and the pump room (R10): how the sump holds its water, what the player finds
and fights there, and how turning the valve seals the tunnel off for good in a staged cutscene before the creature in it
pries its way back through.

## Requirements

### Requirement: The tunnel is a sunken sump
R09's floor SHALL sit 1.2 m below the floor of the doors at both ends, with stairs down from the R07 door and stairs up
to the R10 door. Both doors SHALL stand on dry landings above the waterline. The water surface SHALL be 0.45 m below
deck level, about 0.75 m deep over the sump floor.

#### Scenario: Walking in from R07
- **WHEN** Jay walks through the R07 door into R09
- **THEN** he stands on a dry landing and walks down stairs into the water, getting deeper step by step

#### Scenario: Water stays in the sump
- **WHEN** either door of R09 is open
- **THEN** the waterline stays below the door's threshold, and no water shows on the floor beyond it

#### Scenario: No climbing out over the side
- **WHEN** Jay jumps from the sump floor toward a landing edge
- **THEN** he cannot get onto it, because it is more than his jump reach above the sump floor, and he must use the stairs

### Requirement: The flood has a visible source
R09 SHALL show where its water comes from: a burst pipe at the low point pours into the sump, and drips fall from the
pipe runs overhead. The pouring pipe SHALL be audible from where it is and SHALL keep the surface churning around it.

#### Scenario: Finding the leak
- **WHEN** Jay rounds the L-bend
- **THEN** he sees and hears the burst pipe pouring into the water, with the surface disturbed around it

### Requirement: The tunnel looks long-flooded
R09 SHALL show signs that the water has stood for a while:
- a tide mark on the walls above the current waterline
- darker, glossier wet materials near the water
- a thin mist on the surface
- floating junk (paper, a hard hat, a glove, cups, oil sheen)
- objects visible under the surface through the murk

#### Scenario: Looking along the wall
- **WHEN** Jay looks at an R09 wall
- **THEN** a grimy tide mark runs above the waterline, and the wall below it is darker and wetter than the wall above

#### Scenario: Floating junk
- **WHEN** the water is disturbed near a piece of floating junk
- **THEN** the junk bobs on the surface rather than sitting still

### Requirement: Failing lights and sparks in the tunnel
R09's ceiling tubes SHALL use the slow failing-tube pattern, with at least one tube hanging loose and swaying. A broken
fixture SHALL throw sparks when its tube stutters, and sparks that reach the water SHALL hiss and leave a small ring.

#### Scenario: A tube fails
- **WHEN** a failing tube in R09 goes dark and stutters back on
- **THEN** its broken neighbour throws sparks, and the sparks that fall into the water hiss as they land

### Requirement: The pickup on the wedged case
The R09 pistol-ammo pickup SHALL sit on a steel equipment case wedged against a pipe support in the water. The case top
SHALL stand above the waterline and within Jay's jump reach from the sump floor, and the pickup SHALL be collectable
from the case top.

#### Scenario: Jumping onto the case
- **WHEN** Jay jumps from the sump floor toward the case
- **THEN** he lands on its top and can pick up the ammo there

### Requirement: Tunnel encounters use the water
In R09, enemies of the tunnel group that spawn from the floor SHALL rise up out of the water, and the tunnel's
play-dead corpses SHALL lie face down in the water. Enemies wading anywhere in R09 SHALL disturb the water and be
audible from around the L-bend before they're visible.

#### Scenario: A shambler rises
- **WHEN** a floor spawn of the tunnel group activates in the sump
- **THEN** the shambler breaks the surface with a splash and stands up with water running off it

#### Scenario: Heard before seen
- **WHEN** a shambler wades toward Jay from beyond the L-bend
- **THEN** its sloshing and wake reach him before it comes into view

### Requirement: The pump room overlooks the sump
R10 SHALL be a pump room with pump machinery, moving pressure gauges, the valve and a grated overlook through which the
R09 stairs and water are visible.

#### Scenario: Looking back from the pump room
- **WHEN** Jay stands at R10's overlook
- **THEN** he can see down the R09 stairs to the water below

### Requirement: Turning the valve starts the flood cutscene
Turning the R10 valve SHALL start a sequence that puts Jay on rails with the letterbox bars, holsters his weapon and
holds his view on the turning wheel. While his view is held there, Giles and Okafor SHALL be placed in R10 behind him,
out of his view, wherever they were before.

#### Scenario: Squadmates left behind
- **WHEN** Jay turns the valve while Okafor is still in R09
- **THEN** after the view turns around, Okafor is standing in R10 with Giles, and Jay never saw either appear

### Requirement: A red beacon turns the view around
During the flood cutscene, after the wheel has turned, a red beacon behind Jay SHALL switch on with a klaxon. Its light
SHALL visibly sweep the wall and wheel in front of him before his view turns to face the R09 door and overlook.

#### Scenario: The beacon comes on
- **WHEN** the wheel finishes turning
- **THEN** red light sweeps across the wheel, the klaxon sounds, and the view then turns around to the door

### Requirement: A far scream opens the charge
After the beacon has turned the view to the open R09 door, the creature's scream SHALL be the first sound of the charge, very loud and heard from where it stands far down the R09 hall with the tunnel's echo, before any squad line starts. The creature SHALL already be in place there, beside the ammo crate.

#### Scenario: Scream before speech
- **WHEN** the view has turned to the open door
- **THEN** the scream plays, sounding distant down the hall, and no squad line has started yet

#### Scenario: The scream is seen
- **WHEN** the scream plays
- **THEN** the creature rears down the hall with its blades raised and its jaw open, facing the pump room, for as long as it stays standing there

#### Scenario: Scream into charge
- **WHEN** the creature starts to charge
- **THEN** it drops out of the scream into its run with no standing pause and no snap between the two

### Requirement: Jay runs to the doors on the scream
The scream SHALL send Jay on a short scripted run from the wheel toward the R09 and R11 doors, with his view on the open door and the straight stretch of R09 beyond it and his weapon still holstered. The run SHALL end well short of the ambush trigger area, so control never returns with Jay inside it.

#### Scenario: Running on the scream
- **WHEN** the scream plays
- **THEN** Jay runs toward the doors without player input and stops outside the ambush trigger area

#### Scenario: Not already in the trigger
- **WHEN** the cutscene returns control to Jay
- **THEN** he is standing outside the ambush trigger area, so the ambush does not start until he walks into it

### Requirement: The charge is lit and framed
While the creature waits and screams, Jay's view SHALL be held on it and his flashlight SHALL be switched on when he reaches the end of his run, whatever the controls allow, and the hall light over the creature SHALL burn steady from the scream, so the creature can be seen from the pump room.

#### Scenario: Seeing it from the stop
- **WHEN** Jay's run ends
- **THEN** his flashlight is on, his view is on the creature at the far end of the hall, and it is visible through the open door

### Requirement: The view is freed at the slam
The cutscene SHALL give Jay back control and release his view as the door seals. The pounds, the creature walking back down and Giles's "Is it gone?" SHALL play with Jay free to look and move.

#### Scenario: Free for the pounds
- **WHEN** the leaves meet
- **THEN** Jay can already look and move while the creature pounds on the door and walks away

### Requirement: The ambush cuts off any talking and starts at once
When Jay walks into the ambush trigger area, any line being spoken or queued SHALL be silenced and the pry SHALL start immediately, even if the valve cutscene's pounds or Giles's "Is it gone?" are still playing. The valve cutscene's state (the valve done, the objective moved on, the Valve Room checkpoint) SHALL already be in place by then.

#### Scenario: Walking in during the aftermath
- **WHEN** Jay walks into the trigger area while the creature is still pounding or Giles is speaking
- **THEN** the speech stops, the pounding stops, and the pry starts on that frame

#### Scenario: Nothing lost by cutting in
- **WHEN** the ambush cuts the aftermath short
- **THEN** the objective, the checkpoint and the music have still reached the same end state as a full watch

### Requirement: The door seals in the creature's face
In the cutscene the R09–R10 door SHALL stand open when the view turns, so the stairs are seen through it. R09's water SHALL
NOT rise. The creature SHALL be the elite (the hero-tier body with blade arms). Once Jay's run has ended, it SHALL run from
where it screamed, at the far end of the straight part of R09 that can be seen through the door, the length of it, toward and up the
stairs. The door SHALL slam shut just before it arrives and stay sealed. It SHALL pound on the door, then walk back down out
of sight, so the danger seems past. After the cutscene, R09 SHALL be unreachable for the rest of the playthrough.

#### Scenario: The door seals
- **WHEN** the elite reaches the top of the stairs
- **THEN** the door has just slammed shut in front of it, it pounds on it, and the tunnel's water stays at its authored level

#### Scenario: Seen running down the hall
- **WHEN** Jay's run has ended and the elite starts to charge
- **THEN** Jay can see it run toward the door along the R09 hall through the open door

#### Scenario: A creature's charge
- **WHEN** the elite runs toward the door
- **THEN** it charges low with long strides and its blades out, its feet on the stairs and floor, not walking like a person

#### Scenario: It tears through the water
- **WHEN** the elite charges through R09's standing water
- **THEN** every footfall throws a large spray of water and churns the surface, and every foot pulled out of the water throws more, much larger than a person wading, at any depth

#### Scenario: Enemies left in the tunnel
- **WHEN** Jay turns the valve with two tunnel shamblers still alive
- **THEN** neither is left in play after the cutscene, and the group's fight counts as over

### Requirement: The cutscene's lines and music follow the slam
The squad's panic lines SHALL be spoken after the scream and before the door seals, and the call to seal it SHALL end as the leaves meet. No
line about the door or the charge SHALL start after the door has sealed. A music stinger SHALL land a single hit on the
slam. The score SHALL keep playing from the alarm through the pounds and the last line, then fade out.

#### Scenario: The call to seal it
- **WHEN** Okafor shouts to seal the door
- **THEN** the door starts closing during the line and the leaves meet as it ends

#### Scenario: Nothing is said too late
- **WHEN** the door has sealed
- **THEN** the only line still to come is Giles's quiet "Is it gone?" after the pounding, spoken with the view free

#### Scenario: The hit lands on the slam
- **WHEN** the leaves meet
- **THEN** the stinger's single hit and the slam sound land together, and the music carries on under the pounding

### Requirement: The elite pries its way back through at the R11 door
After the valve, when Jay first walks into the ambush trigger area in R10 beside the R09–R10 and R10–R11 doors, a
jump-scare sting SHALL play and the view SHALL whip round to the R09–R10 door. The elite's blade arms SHALL stab into the
seam between the door's leaves, clamp together, and wrench the leaves apart from the middle. During the pry, Jay SHALL
keep his weapons usable and retain slow movement and clamped look after the initial turn rather than a full hard lock.
The door SHALL then slam shut on its arms, shearing both forearms off into the pump room, and full player control SHALL
return immediately at the slam and sever. The arms SHALL reach through the doorway well into the pump room before the
door slams. The ambush SHALL happen once per save, in a fully lit R10.

#### Scenario: The ambush
- **WHEN** Jay walks into the trigger area beside the two doors after the valve cutscene
- **THEN** blades force the door open from the middle and reach in past it, the door slams back on them, and the severed forearms drop onto the pump-room floor

#### Scenario: Weapons and control during and after the pry
- **WHEN** the R10 door-pry ambush plays
- **THEN** Jay can still fire his weapon during the pry and regains full unrestricted movement and look as soon as the door slams and shears off the forearms, without waiting for Okafor's aftermath line to finish

#### Scenario: Triggers soon after control returns
- **WHEN** Jay walks from where the cutscene left him toward the R11 bulkhead
- **THEN** the ambush starts as he enters the area beside the two doors, before he reaches the bulkhead

#### Scenario: The door never opens fully
- **WHEN** the elite wrenches the leaves apart
- **THEN** the gap is wider than before but stays too narrow to pass, and the door stays sealed throughout

#### Scenario: Only once
- **WHEN** Jay walks away from the trigger area and back again, or reloads after the ambush
- **THEN** the ambush does not play again

### Requirement: The flood cutscene can be skipped once seen
The flood cutscene SHALL be skippable with the hold-to-skip control only once the player has watched it through in this
save. Skipping SHALL leave the same state as watching to the end: Giles and Okafor in R10, the door sealed, the beacon on,
the tunnel enemies gone, the valve lines played and the Valve Room checkpoint saved.

#### Scenario: First time
- **WHEN** the player turns the valve for the first time in a save
- **THEN** holding the skip key does not skip the cutscene

#### Scenario: Skipped on a replay
- **WHEN** the player has already watched the cutscene and skips it partway through
- **THEN** the end state matches a full watch

### Requirement: Checkpoints restore the right water
Restoring the Flooded Tunnel checkpoint SHALL bring back R09 at its authored water level with the R09–R10 door closed
but openable. Restoring the Valve Room checkpoint SHALL bring back R09 at the same authored level, the R09–R10 door
sealed and the beacon on, with Giles and Okafor in R10.

#### Scenario: Dying after the valve
- **WHEN** Jay dies after the valve cutscene and restarts from the Valve Room checkpoint
- **THEN** R09's water is at its authored level behind the sealed door, and the cutscene does not play again

### Requirement: The tunnel's enemies are in place before its door opens
The R09 tunnel group SHALL spawn before the R07–R09 door first opens, so no enemy of the group appears in Jay's view
when he looks or walks into the tunnel. A restart or load after the door opened and before the valve is turned SHALL
spawn the group as play resumes, unless the saved game records it as cleared. When the group has not spawned in the
current run, entering R09 for the first time SHALL spawn it, so a debug jump into the tunnel still meets it.

#### Scenario: First time through the door
- **WHEN** Okafor opens the R07–R09 door with the biometric panel
- **THEN** the tunnel group's enemies are already standing in the water before the door starts to open
- **AND** looking down the stairs from the doorway shows the first zombie where it stays as Jay walks in

#### Scenario: Walking into the tunnel after the door opened
- **WHEN** Jay crosses into R09 after the door was opened in the same run
- **THEN** no further tunnel-group enemies appear and nothing is warned about

#### Scenario: A restart at the tunnel checkpoint
- **WHEN** Jay dies after reaching `cp_flooded` and before turning the valve, and the game restarts there
- **THEN** the tunnel group is spawned again as play resumes and Jay meets it in the tunnel
- **AND** this holds whether he died on the landing or further in, early or late in the visit

#### Scenario: A debug jump to the tunnel
- **WHEN** the game is opened with the `r09` debug jump
- **THEN** the tunnel group spawns when Jay is placed in R09

### Requirement: The maimed elite escapes into the vents
After the R10 door slams on the elite's arms and Okafor's line about them, the elite SHALL leave the R09 side of the door and be removed once Jay cannot see it. It SHALL never vanish in his view. A short trail of duct bangs and vent-crawl scrabbling SHALL then be heard moving away from R10 through R09's ceiling ducts. The elite SHALL NOT come back for the rest of the episode, through any save, load or restart.

#### Scenario: It gets away
- **WHEN** the ambush's sever has played and Okafor has spoken
- **THEN** the elite moves off out of Jay's view through the porthole, and within a few seconds bangs and scrabbling in the ducts start near the R09–R10 door and fade off toward the far end of R09

#### Scenario: Never seen to vanish
- **WHEN** Jay watches the porthole after the sever
- **THEN** the elite is not removed while he can see it

#### Scenario: Gone for good
- **WHEN** the ambush has finished
- **THEN** the elite is no longer in the level, and nothing of it is drawn, heard or hit-tested in R09 or R10

#### Scenario: Loads and restarts
- **WHEN** a save or checkpoint from the valve onward is loaded, `cp_valve` and `cp_r11_powered` included
- **THEN** the elite is in the level only while the ambush plays and is removed again at its end. If the ambush does not play, the elite is absent from the start
