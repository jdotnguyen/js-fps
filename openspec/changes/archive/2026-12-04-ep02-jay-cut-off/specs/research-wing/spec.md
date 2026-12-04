# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Jay is cut off from the squad in the dark
Between Josh's cut to black and the card, the screen SHALL stay black while the player hears Jay run from the platform. Giles's pistol fire and the juggernaut's steps sound behind him. Okafor and Giles shout to him in person ("It's coming towards you, Jay!"), and concourse metal tears as the creature comes between them. Jay gets through `D_R16b_R16c`, which slams and locks. The creature strikes it once from the far side, then goes quiet. Nothing is drawn.

#### Scenario: Hearing the split
- **WHEN** the screen cuts to black after Josh turns to the growl
- **THEN** after a moment of silence the player hears Jay running, Giles's pistol shots, the juggernaut, Okafor and Giles shouting to Jay and him shouting back that it's between them, and nothing appears on screen until the card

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
On the `R16a` platform, between Jay telling Heins that Burrill didn't make it and her "Then we stop waiting...", the radio SHALL squelch back into range for a call with Giles and Okafor: they are climbing the main stairwell past the dead lift to the surface distress relay, Jay says TAG is holding it, and Okafor asks Katie to keep him alive. Giles and Okafor SHALL NOT come to the platform.

#### Scenario: Back in range
- **WHEN** Jay has said "He's lying in the concourse, Chief. He didn't make it."
- **THEN** a radio squelch sounds, Okafor calls Jay on the radio, and the exchange with Giles, Okafor, Heins and Jay plays before Heins's "Then we stop waiting. Car B's lit and its doors are open. Move."

#### Scenario: They head up, not to the train
- **WHEN** the call ends
- **THEN** Giles and Okafor have said they are climbing the main stairwell to the surface distress relay, neither appears on the platform, and Jay boards with Heins alone

#### Scenario: Reloading at the train
- **WHEN** `cp_wing_jay_train` is loaded from the title
- **THEN** the radio call does not play again
