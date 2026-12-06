## ADDED Requirements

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

## MODIFIED Requirements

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
