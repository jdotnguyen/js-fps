# wound-stitching Specification

## Purpose

Defines the full-screen scene in which Dr. Okafor cleans and stitches a wound: its steps and input, why it cannot be
failed, how it is skipped, how it looks with reduced gore, and the sounds behind the player that follow its progress.

## Requirements

### Requirement: The wound fills the screen while the world goes on
Starting the scene SHALL close the picture to black around one lit wound and lock the player's movement, look and weapon.
The game SHALL NOT pause: voices and sounds in the room go on. The pause menu SHALL still open and SHALL hold the scene
where it is.

#### Scenario: Starting to stitch
- **WHEN** the player begins treating Mina
- **THEN** the room disappears into black, only the lit wound is seen, and Mina keeps talking (browser check: `?jump=signals_patient`)

#### Scenario: Pausing half way
- **WHEN** the player pauses after the second stitch and then resumes
- **THEN** the scene continues with two stitches done, and no sound or line has advanced while paused

### Requirement: The steps run in a fixed order
The scene SHALL run in order: wipe the blood away, pinch the bleed, five stitches, tie off. A step SHALL be playable only
once the one before it is done. Each step SHALL show what to do without words the player has to remember.

#### Scenario: Stitching too early
- **WHEN** the player tries to place a stitch before the bleed is pinched
- **THEN** no stitch is placed and the bleed stays marked as the next task

#### Scenario: A first-time player
- **WHEN** someone who has not seen the scene plays it in `sandbox/wound-stitching.html`
- **THEN** they finish it without being told what to do

### Requirement: The screen says what to do now
One panel low on the screen SHALL show the step and its count, one plain sentence of what to do, and, while a stitch waits
to be pulled, whether to pull now or wait for her breath out. At the start it SHALL say how to move the hand with the input
in use. Marks on the wound SHALL be large and bright, each success SHALL be marked by a short glow and a sound, and after a
flinch the panel SHALL say why it happened. Nothing else SHALL be added on screen.

#### Scenario: Waiting to pull
- **WHEN** a stitch is through and she is breathing in
- **THEN** the panel reads "Stitch 3 of 5" and shows the breath bar on "Wait", and it turns to "Pull now" as she breathes out

#### Scenario: After a flinch
- **WHEN** the player pulls while she breathes in
- **THEN** the panel says she flinched because the pull came on her breath in, and to place the stitch again

#### Scenario: Playing with a controller
- **WHEN** the scene starts and the controller was the last input used
- **THEN** the panel names the stick and button, not the mouse

### Requirement: The stitching cannot be failed
A stitch pulled at the wrong moment SHALL make Mina flinch and SHALL have to be placed again. There SHALL be no time limit
and no score, and no mistake SHALL harm Mina, end the scene or undo a finished stitch.

#### Scenario: Pulling against her breath
- **WHEN** the player pulls the third stitch while she breathes in
- **THEN** she flinches, the third stitch has to be placed again, and the first two stay

#### Scenario: Doing nothing
- **WHEN** the player leaves the scene alone for two minutes
- **THEN** nothing is lost and the same step is still waiting

### Requirement: Mouse, keyboard and controller
The scene SHALL be playable from start to finish with the mouse, with the keyboard alone and with a controller alone. The
pointer SHALL stay locked throughout when the mouse is used.

#### Scenario: Controller only
- **WHEN** the player does the whole scene with a controller
- **THEN** every step can be completed and play goes on without a click

### Requirement: The stitching can be skipped
The scene SHALL be skippable with the hold-to-skip control. Skipping SHALL leave the same state as finishing it: the wound
closed, the checkpoint saved and the friend risen.

#### Scenario: Skipping at the first step
- **WHEN** the player skips while wiping the blood
- **THEN** the wound is closed, `cp_signals_friend` is saved and the friend is on his feet

### Requirement: Reduced gore
With reduced gore on, the wound SHALL be drawn as a clean cut without blood, and every step SHALL still be playable.

#### Scenario: Reduced gore on
- **WHEN** the scene is opened with reduced gore on in `sandbox/wound-stitching.html`
- **THEN** no blood is drawn, the first step is still clear, and the scene can be finished

### Requirement: Sounds behind the player follow the stitching
The scene SHALL be able to cue sounds and lines in the room by its progress and not by time. Each cue SHALL play once, in
order, whatever the player's speed.

#### Scenario: A slow player and a fast one
- **WHEN** one player takes 40 s and another three minutes
- **THEN** both get every cue in the same order, the last one after the fourth stitch

#### Scenario: A mistake does not repeat a cue
- **WHEN** a stitch that has already cued a sound has to be placed again
- **THEN** the sound does not play a second time

#### Scenario: Subtitles on
- **WHEN** subtitles are on and a wordless sound behind the player is cued
- **THEN** a caption names it, such as "[a long breath out]"
