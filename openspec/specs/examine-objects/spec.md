# examine-objects Specification

## Purpose

Lets the player pick up an object and handle it in the live world: turn it, press, twist, slide and open its parts, notice
its wear, and take what it hides, without the game pausing.

## Requirements

### Requirement: Examining holds the object in the live world
Using an examinable SHALL lower the held weapon and bring the object up in front of the camera, without hands, while the
world keeps running: enemies, scenes, sound and lines go on. The game SHALL NOT pause or fade, and the object SHALL carry a
faint light of its own so it reads in a dark room while the room stays dark.

#### Scenario: Opening an object in a dark room
- **WHEN** the player uses an examinable with the flashlight off in an unlit room
- **THEN** the weapon lowers, the object rises into view readable, and the room around it stays dark
- **AND** checked in `sandbox/examine.html` and in `kit_test` (`?level=kit_test&debug&slot=scratch`)

#### Scenario: The world keeps running
- **WHEN** an enemy is walking toward the player as he opens an object
- **THEN** the enemy keeps walking and its footsteps keep sounding while the object is held

### Requirement: Putting the object away raises the weapon
Aim, any movement input, interact, pause, controller B, a hit taken and death SHALL end examining. The object SHALL go
down and the weapon SHALL come back up through its normal draw, so the weapon is ready no later than its draw time after
the input.
Fire SHALL NOT end examining; it acts on the targeted part.

#### Scenario: Aiming out of an examination
- **WHEN** the player presses aim while holding the release capsule
- **THEN** the capsule goes down and the rifle is ready to fire within its draw time

#### Scenario: A hit while examining
- **WHEN** a shambler hits the player while the padlock is held with one dial turned
- **THEN** the padlock goes down, the weapon comes back up through its draw, and the turned dial stays as it was set

#### Scenario: Death while examining
- **WHEN** the player dies with an object held
- **THEN** the object is gone at once and the restore starts with no object held

### Requirement: The player stands still while examining
While examining, the player SHALL NOT move, crouch, sprint, jump, fire the weapon, reload or switch weapons. Mouse and
right-stick look SHALL turn the object instead of the camera.

#### Scenario: Mouse look turns the object
- **WHEN** the player moves the mouse to the right while holding an object
- **THEN** the object turns about its vertical axis and the camera does not move

### Requirement: The screen-centre dot targets a part
The part whose surface lies under the screen centre SHALL be the targeted part, the same for mouse and controller. Only a
part that can act now SHALL be targeted. When the part under the centre cannot act, the part that can act, shows the
camera an unoccluded surface facing the eye, and lies nearest the screen centre within 15% of the screen's height SHALL
be targeted. It SHALL show a rim light and a one-word verb: Press, Twist, Slide, Open or Take.

#### Scenario: Turning a button under the dot
- **WHEN** the player turns the ID holder until its back stud sits under the screen centre
- **THEN** the stud shows a rim light and the word "Press"

#### Scenario: An off-centre part near the dot
- **WHEN** the ID holder's back faces the camera with its stud about 14% of the screen's height from the centre
- **THEN** the stud shows a rim light and the word "Press" without the holder being turned further

#### Scenario: A part that cannot act yet
- **WHEN** the dial-gated slide of the release capsule is under the dot while the cap is not yet aligned
- **THEN** no rim light or verb shows for it

### Requirement: Acting on parts
Fire (left click), controller RT or A SHALL act on the targeted part: a press part sinks and springs back or latches, a
slide part runs its track, a hinge part swings open, a take part comes free. The wheel or controller LB/RB SHALL turn a
targeted twist part one notch either way, and fire SHALL turn it one notch forward.

#### Scenario: Twisting a dial
- **WHEN** a padlock dial is targeted and the player scrolls the wheel one step
- **THEN** the dial turns exactly one notch and a ratchet tick sounds

### Requirement: Parts depend on other parts
A part MAY require other parts to be in given states before it can act or be seen (for example a slide that moves only
when a dial reads 7, a button hidden until a lid is open). An object's parts SHALL form no cycle of requirements, and every
take part SHALL be reachable from the object's start state.

#### Scenario: Validating a cyclic object
- **WHEN** an object definition makes part A require part B and part B require part A
- **THEN** loading fails with a validation error naming the object and both parts

#### Scenario: Every take part can be reached
- **WHEN** each test object is solved from its start state by a search over its parts' actions
- **THEN** every take part is reached

### Requirement: Nothing fails
Examining SHALL have no timer, no wrong answer that locks or breaks an object, and no reset. A wrong twist SHALL simply
leave the dial where it is.

#### Scenario: Wrong combination
- **WHEN** the player sets the padlock to a wrong combination and tries its shackle
- **THEN** the shackle stays shut, the dials stay as set, and the player can keep turning them

### Requirement: A glint hints at the next part
After a period without progress while examining, the next part on a solving path SHALL catch a soft glint until the player
makes progress. On Story the period SHALL be shorter than on Standard and Survival.

#### Scenario: Stuck on the capsule
- **WHEN** the player holds the release capsule without acting on any part for the hint period
- **THEN** the next part to act on glints

### Requirement: Noticing wear speaks a line once
A notice part SHALL be a face of the object with a cone. When that face has been turned toward the camera within its cone
for 0.6 s, Jay SHALL say its line, once per object per save. Notice lines SHALL play at bark priority, giving way to audible
story lines.

#### Scenario: Turning the capsule cap toward the camera
- **WHEN** the worn cap faces the camera for 0.6 s
- **THEN** Jay says the cap's notice line, and turning it away and back does not say it again

#### Scenario: A story line is playing
- **WHEN** a notice is due while Priya's lure line is audible
- **THEN** the notice line does not start over it

### Requirement: Taking gives the reward
Acting on a take part SHALL remove that part from the object and give its result: a key item, a flag, or both. A key item
SHALL show the usual pickup toast and open whatever `requires` it. When an object has no more parts to act on, it SHALL go
down by itself and its examinable SHALL no longer offer to be used.

#### Scenario: The locker key from the ID holder
- **WHEN** the player takes the key from the open ID holder
- **THEN** the key item is held, the toast names it, and the holder goes down without another input

### Requirement: Progress is kept
Every part's state SHALL be saved with the game. Putting an object away and using it again SHALL show it as it was left,
and a checkpoint restore SHALL restore the states saved with that checkpoint.

#### Scenario: Leaving mid-solve
- **WHEN** the player twists the capsule cap to its mark, puts the capsule away and uses it again
- **THEN** the cap is still at its mark

#### Scenario: Restore
- **WHEN** a checkpoint saved with the cap at its mark is restored
- **THEN** the cap is at its mark

### Requirement: The examining player sees nothing
While examining, every check of whether the player sees a body or a point SHALL report that he does not. Enemies and scenes
that choose where he is not looking SHALL treat him as looking at nothing.

#### Scenario: Priya chooses a door
- **WHEN** Priya picks a Plant Room door while Jay is examining an object facing one of them
- **THEN** every door counts as unseen

### Requirement: Examinables are placed in room data
A room SHALL be able to place an examinable from the object definitions by id, at a position, with an optional flag that
hides it. An unknown object id or a duplicate examinable id SHALL fail loading.

#### Scenario: Unknown object
- **WHEN** a room places the examinable object `no_such_object`
- **THEN** loading fails with an error naming the room and the id

### Requirement: Test objects
The ID holder, the release capsule and the three-dial padlock SHALL be built in code and textured from the game's own
textures, each with a wear map whose rubbed and polished marks point at its solution. The padlock's three right digits
SHALL be worn so it can be solved from the object alone.

#### Scenario: Reading the padlock by its wear
- **WHEN** the player turns the padlock in `sandbox/examine.html` and looks at the dials
- **THEN** the worn digit on each dial is plain to see, and setting them opens the shackle
