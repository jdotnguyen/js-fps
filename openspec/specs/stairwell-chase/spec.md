# stairwell-chase Specification

## Purpose
Defines Episode 3’s climb to Deck 9. Giles sprints ahead and fires as the Stalker charges up Flight 8B. The flight collapses, the Stalker falls to its death on 4B, and the broken edge stays open.

## Requirements

### Requirement: Playable 8-deck open-grate switchback stairwell

The expanded Deck 1 lobby SHALL connect to the 12 m x 12 m tower, its 7 m x 9 m shaft, 16 walkable open-grate flights and signed Deck 9 exit at 32 m. LIFT 01 SHALL stay sealed throughout the tower. Step rise SHALL stay at or below 0.35 m and headroom at or above 2 m. The playable lobby SHALL match the film's door, beacon, lift panel, desk and route upstairs.

#### Scenario: Seamless climb across all 8 decks
- **WHEN** the player walks and sprints up the released route from Lobby (`/?level=stairwell&debug&slot=scratch&nosplash`) to Deck 9
- **THEN** all flights and turns are traversable without snags, overhead clipping or falls through rails, with the decks below visible through the grating

#### Scenario: Lift 01 stays permanently sealed
- **WHEN** the player approaches any tower lift entrance, including after restoring car lighting
- **THEN** the doors stay shut and the car cannot be entered

#### Scenario: Cutscene props persist into Deck 1 play
- **WHEN** Lobby begins
- **THEN** the player can identify the desk, reach it and both lock positions, see the height of the climb and find Giles working at the same lift panel as in the film

#### Scenario: Finding the next flight
- **WHEN** the player turns from the outer stairs onto any landing from Deck 2 through Deck 8
- **THEN** the painted deck number is visible on the approach and again on the steel support beside the next flight
- **AND** the amber conduit runs and yellow rails stand out against the worn steel, with no new obstructions in the route

### Requirement: Per-deck angled down-and-across dynamic lighting

Each of the eight decks SHALL have its own switchable circuit. Caged teal lamps on Decks 2 through 8 SHALL illuminate the route with angled pools of light and warm accents on the turns. The lamps SHALL retain visible guards without glare obscuring the next flight on High or Low. High SHALL retain open-grate shadows.

#### Scenario: Lower decks plunge into darkness when cut
- **WHEN** a riser fails during the ascent
- **THEN** both the local lighting and the visible lamp glass go dark on the affected circuits while the red fault LED remains visible
- **AND** the lamps on the still-powered flights keep their light

#### Scenario: Reading the shaft across decks
- **WHEN** the player looks through the grates and across the inspection bays from `stairwell_secured` and `stairwell_climb` on High and Low in the browser
- **THEN** the lamp guards, steelwork and yellow return rails remain distinct against the haze and the moving light picks out the Stalker's shoulders through the failing circuits

#### Scenario: Culling a shadow pass
- **WHEN** a lamp reaches only part of a combined shaft mesh
- **THEN** the shadow pass retains every part intersecting its view, including long pipes spanning several landings
- **AND** the next light uses its own range and the ordinary colour pass draws the complete mesh

### Requirement: Rapier power-appliance destruction triggers floor-by-floor blackout
Odd-numbered stairwell riser columns overhanging the `7 m x 9 m` shaft SHALL mount separable trunk riser boxes alongside loose landing maintenance props. When the chasing Stalker strikes a riser box, its separable parts SHALL launch over the inner shaft edge as loose rigid bodies with metallic impact audio (or deterministic trajectories when `?physics=off`), knocking out power to the upstream decks above it so the flights ahead of the player go pitch black.

#### Scenario: Stalker smashes a deck transformer during the chase
- **WHEN** the Stalker strikes an inner-column riser box during the chase with physics enabled in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** sparks burst from the column, detached metal doors and coils hurl into the open vertical shaft with metallic impacts without blocking player or NPC movement, loose landing props scatter on contact, and the upstream deck circuits above that riser go pitch black

#### Scenario: Physics-off parity
- **WHEN** the stairwell chase runs with `/?level=stairwell&debug&slot=scratch&nosplash&physics=off`
- **THEN** smashed riser parts still detach visually along deterministic tracks down the shaft, upstream deck circuits shut off identically, and the chase completes without errors

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse

The player SHALL be unarmed Okafor with a single Giles. Giles SHALL sprint at full speed from the first flight to Deck 9 without pacing himself to Okafor. The Stalker SHALL pursue from Deck 1 via the flights. Once both men clear Flight 8B and the Stalker reaches it, Flight 8B SHALL shear beneath the Stalker, followed by 7B, 6B and 5B in separate showers of sparks. The player SHALL retain control of movement and view throughout.

#### Scenario: Single Okafor cast and Giles leading the climb
- **WHEN** the player leaves the secured Lobby in the `stairwell_climb` browser check
- **THEN** there is no duplicate medic, Giles runs ahead immediately, and his light leads up the flights without walking or stopping between runs
- **AND** his fastest strides slow to a running cadence without changing his ground speed, with footsteps timed to foot contact

#### Scenario: Chase climax collapses the top flight
- **WHEN** both men clear the last flight and the Stalker reaches Flight 8B in Chase (Lobby with `&jump=stairwell_climb`)
- **THEN** Giles fires down the flight, the wounded Stalker catches the rail, strains against it and falls as it bends
- **AND** Giles checks the drop by torchlight and steps clear of the opening pressure lock
- **AND** reloading `cp_stairwell_top` preserves the dead Stalker on 4B, dark shaft, bent rail and missing spans without replaying the fall

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** reduced flashing is enabled in the `stairwell_climb` browser check
- **THEN** each circuit dims smoothly with no more than three brightness changes per second

### Requirement: Station PBR material parity and zero coplanar z-fighting
All structural walls, floors, ceilings, beams, railings, signs, and grates in the Main Stairwell SHALL use the station's PBR material library and maintain non-coplanar surface separation (`>= 4 mm`) with exterior hull generation suppressed so shining the shadow-casting flashlight produces zero flickering or z-fighting.

#### Scenario: Flashlight sweep across stairwell walls and Deck 1 floor
- **WHEN** the player shines the flashlight across Deck 1's walls, floor, corners, and landings while moving in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** surfaces render with normal-mapped PBR materials matching the rest of the station and exhibit zero coplanar polygon clipping, exterior hull bleed, or shadow-acne flicker

### Requirement: Pre-warmed Stalker locomotion, voice-bark surge, and lethal catch
The Stalker model and its materials SHALL be pre-warmed during level loading so breaching causes zero mid-play shader compilation warnings. During the climb, the Stalker SHALL plant limbs along the true stair slope, surge faster with an alert shriek when Giles or Okafor shouts a chase bark, and lethally catch the player with a checkpoint restart if the player stalls rather than passing harmlessly by or collapsing the top stairs early.

#### Scenario: Zero mid-play shader compilation on Stalker breach
- **WHEN** `/?level=stairwell&debug&slot=scratch&nosplash` runs from Deck 1 into the Stalker breach
- **THEN** the console logs zero `[shaders] compiled during play` warnings

#### Scenario: Stalling on the stairs triggers a lethal catch instead of a softlock
- **WHEN** the player stops climbing during the active stairwell chase and allows the Stalker to close within catch reach
- **THEN** the Stalker catches the player, presents the Episode 3 death and checkpoint-restart screen, and never runs past the player or collapses `Flight 8B` while the player is below Deck 9

#### Scenario: Waiting off the stairs
- **WHEN** the player waits on a lift bridge or in an inspection bay during pursuit
- **THEN** the Stalker follows onto the landing and catches them within reach
- **AND** if the player escapes, the Stalker returns to the climb and continues striking the remaining risers in order

### Requirement: The bulkhead door is torn off at the breach

Only after both locks fail SHALL the door tear free, strike Flight 1A and fall flat clear of the route. The rip and impact SHALL carry to the upper landings. Reloading a pre-breach checkpoint SHALL return the leaf to its frame.

#### Scenario: The door goes
- **WHEN** the second lock gives way during the ascent from Lobby
- **THEN** the player hears the tear and landing from above, and the detached door lies clear of the stairs as seen in Chase

### Requirement: One riser box faults at a time
From the breach exactly one riser box SHALL fault at a time, from Deck 1 upward: its amber warning light pulsing and its fault alarm sounding at the box, the one the Stalker goes for next. Smashing it SHALL put out its light and alarm and fault the next box up. A reset, a collapse or an abandoned hold SHALL leave none faulting.

#### Scenario: One box at a time
- **WHEN** the Stalker climbs from the breach
- **THEN** the Deck 1 box alarms until it is smashed, then the Deck 3, Deck 5 and Deck 7 boxes in turn, never two at once

#### Scenario: Nothing faults after a reset
- **WHEN** the level resets or a restore lands past the collapse
- **THEN** no box's light or alarm is on

### Requirement: Deck 9's open edge is railed
Deck 9's south edge over the shaft SHALL carry a rail with a collider from the bridge to the centre rail. The head of Flight 8B SHALL stay passable during the climb. The head of 8B SHALL remain open when the flight falls, without a rising cable or a substitute collision barrier.

#### Scenario: The top landing
- **WHEN** the player backs towards the shaft during the collapse or after loading the top checkpoint
- **THEN** only the existing fixed rail blocks movement along its actual span and the player can walk off the missing flight edge
- **AND** restarting at the secured foot leaves the flight open for the next ascent

#### Scenario: An open drop
- **WHEN** the player turns back as 8B gives way or inspects the gap from `stairwell_top` (browser checks from `stairwell_climb` and `stairwell_top`)
- **THEN** no rope rises across the opening, the damaged side rail remains and the view down the gap stays clear

#### Scenario: Falling off
- **WHEN** Tomas steps through the gap and falls below the broken landing
- **THEN** a single fall death permits a normal safe checkpoint retry without a creature catch or stranded player
- **AND** approaching the lip or walking down intact steps never trips that failure

### Requirement: The player sees Flight 8B fall
From the landing, the player SHALL be able to watch the Stalker catch the yellow outer rail with one hand, lose its grip as the rail bends, then fall to its death on Flight 4B. The four spans SHALL fail in order with separate impacts and sparks. The rail and the Stalker SHALL remain readable on every quality tier.

#### Scenario: Stopping on the landing
- **WHEN** the player reaches Deck 9 and turns to face the flight in the `stairwell_climb` browser check
- **THEN** a loud snap and steel creak precede the Stalker's lunge for the handrail and its fall onto Flight 4B, the first intact span
- **AND** Giles braces at the intact rail and aims his light down as the body falls and settles lifeless on the grating and stays there for the rest of the episode
- **AND** the last impact gives way to ringing near-silence before Giles speaks

#### Scenario: Sprinting on
- **WHEN** the player keeps sprinting on arrival from `stairwell_climb` (browser check)
- **THEN** the pressure lock stays shut through the fall and the impacts carry across the landing even if the player faces away
- **AND** the player can turn around and walk back to the rail at any time
- **AND** the way into the lock opens during recovery

#### Scenario: Reduced flashing and motion
- **WHEN** either accessibility setting is enabled in the `stairwell_climb` browser check
- **THEN** reduced flashing softens the sparks and suppresses strobing, and reduced motion removes the impact shake

#### Scenario: Interrupted fall
- **WHEN** the player restarts or loads a checkpoint during the collapse
- **THEN** Giles drops his bracing pose and no pending shot, impact or line continues into the restored game

#### Scenario: Hanging from the rail
- **WHEN** the player looks down at the catch during the `stairwell_climb` browser check
- **THEN** the fingers curl around the bending rail, the other arm hangs loose and the Stalker looks up towards the player's eyes
- **AND** the light catches wet muscle, exposed patches of scalp and sparse black hair that swings clear of the snarling mouth, with dark blood on the lower teeth, lips and neck

#### Scenario: Hearing the fall from the landing
- **WHEN** Flight 8B shears during the `stairwell_climb` browser check
- **THEN** the bracket snap, hand strike, slip and distant impact on 4B arrive in sequence
- **AND** the low drone recedes during the ringing and returns with Giles's line even with speech muted

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player at `cp_stairwell_top`. The unobstructed head of 8B, bent rail, missing four spans and dark shaft SHALL match the end of the live collapse.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** Giles stands clear of the reachable vestibule door, the Stalker lies on Flight 4B and the game does not replay the fall, sounds or dialogue

### Requirement: Physical surveillance console

The physical desk SHALL use Motion on Camera 02 as its reference for the hooded enamel console, illuminated screen and four numbered controls. A visible selector SHALL track the viewed channel.

Changing channels SHALL depress and illuminate the selected key with audible feedback and keep the desk clear of hand overlays. Leaving or interrupting desk use SHALL release the view without waiting for the animation.

#### Scenario: Interrupting a button press
- **WHEN** a player switches rapidly and exits during a key press
- **THEN** the last selected feed and key agree until exit and the input lock and feed clear on exit

#### Scenario: Viewing the desk up close
- **WHEN** the player changes channels
- **THEN** the selected number agrees with the feed and controls remain readable without obscuring the picture

### Requirement: Check the lift for passengers

The first objective SHALL lead to the surveillance desk. The player SHALL be able to select CAM 01 car interior, CAM 02 concourse approach, CAM 03 shaft and CAM 04 Deck 9, then leave and return using keyboard and mouse or controller. Checking the dim interior SHALL prompt Okafor to ask for light. With a working feed, only viewing the lit, empty car SHALL complete the passenger check.

#### Scenario: The engineer restores the light
- **WHEN** the player selects the car in Lobby
- **THEN** Giles works at the panel, light reveals the obscured corner and abandoned luggage, and Okafor can confirm the car is empty

#### Scenario: Exploring in any order
- **WHEN** the player visits other views first or leaves while Giles is working
- **THEN** the early concourse view is empty, the shaft shows the suspended car, Deck 9 is quiet, and returning to the car allows confirmation without repeating the request

### Requirement: The player witnesses the approach

After confirmation, a rumble SHALL prompt Giles's reassurance about the concourse and Okafor's reply about Lab B. The desk SHALL signal motion on CAM 02. The Stalker SHALL charge down the initially empty approach only when the player watches that feed after the alert. The feed SHALL break up and return the player to the nearby impact in first person, with the powered lock damaged and the leaf still seated.

#### Scenario: Discovery at the desk
- **WHEN** the player watches the alerted feed in Lobby
- **THEN** Giles joins them, recognises a different creature, and the charge, signal loss and blow against the adjacent door form one continuous event

#### Scenario: Looking away
- **WHEN** the player is away at the alert or leaves the feed before seeing the charge
- **THEN** the alert remains discoverable and viewing the feed again completes the reveal once without losing control or duplicating the impact

#### Scenario: A required feed fails to load
- **WHEN** the player inspects a failed car or approach channel at the relevant step
- **THEN** a fault indication and a captioned report from Giles substitute for the unavailable picture and allow the same next action

### Requirement: Two people secure the door

Giles SHALL take one mechanical lock and direct Okafor to the other. The player SHALL physically operate their handle with Use while Giles works under a second blow. The blows SHALL dislodge debris around the door. Both locks SHALL engage before the route opens. An additional impact SHALL leave the door secure, with distinct mechanical and readable confirmation. After a short pause the Stalker SHALL resume striking the door. No hidden deadline, integrity countdown or percentage PA SHALL run.

#### Scenario: Interrupting the operation
- **WHEN** the player delays, cancels an unfinished interaction or tries Giles's side
- **THEN** no breach occurs, completed work is retained and the player's side can still be operated

#### Scenario: Success in Lobby
- **WHEN** both locks seat
- **THEN** the player sees both handles latched and a secure indication, hears the final blow resisted and can follow Giles towards the Conservatory without an active alarm or chase score

### Requirement: The locks hold for several decks

Waiting on Deck 1, approaching the first flight early or climbing through Decks 2 and 3 SHALL never cause a breach. Quiet climbing banter SHALL play only while the pair are close enough to hear one another. Reaching the Deck 4 landing SHALL start two separate failures below, audible without looking down. The breach SHALL follow once, even if the player stops or doubles back.

#### Scenario: A player tries to leave early
- **WHEN** the player approaches the stairs before both locks hold
- **THEN** the route makes the unfinished task clear and the player can return to it without skipping the investigation or triggering pursuit

#### Scenario: The Stalker keeps hitting the door
- **WHEN** Tomas climbs, waits or turns back before reaching the Deck 4 landing, including after restoring the secured checkpoint
- **THEN** repeated blows against the closed bulkhead carry up the shaft even when Giles is out of earshot
- **AND** the blows give way to the two lock failures on Deck 4

#### Scenario: The locks give way
- **WHEN** the player reaches Deck 4 from Lobby in the `stairwell_climb` browser check
- **THEN** the two secure indicators fail in succession and the door gives way below before the chase music and first breaker fault

#### Scenario: August gets ahead
- **WHEN** August runs beyond Deck 4 while Tomas remains on the lower stairs
- **THEN** no lock fails until Tomas reaches Deck 4 and no interrupted conversation resumes over the breach

### Requirement: Follow the chase by sound and light

The player SHALL hear their own, Giles's and the Stalker's distinct footsteps on the grate. A dim light SHALL keep the pursuer discernible in the blacked-out shaft. Reduced motion SHALL remove impact shake and reduced flashing SHALL suppress rapid changes at the desk, beacon and locks. The stairwell dialogue, HUD and death text SHALL leave the creature's blindness unexplained.

#### Scenario: Hearing the pursuit
- **WHEN** the player runs in Chase and glances down into the shaft
- **THEN** the footsteps carry through the steel and a dim moving shape is visible below

#### Scenario: Reviewing the impacts
- **WHEN** both reductions are enabled in Lobby
- **THEN** impacts and status changes remain legible through sound, motion of the door and text without view shake or strobing

### Requirement: Restart at the last safe stairwell state

The initial checkpoint SHALL restore the quiet investigation. A checkpoint at the foot after securing both locks SHALL restore the climb objective, open route and intact door without replaying the investigation. Death restart and title load SHALL agree. Later checkpoints SHALL keep the stairwell encounter finished.

#### Scenario: A failed climb
- **WHEN** the Stalker catches the player after the door has failed and the player restarts
- **THEN** both locks hold again, Giles is ready to climb, the lights and risers are intact and Deck 4 can trigger one fresh breach

#### Scenario: Top and later saves
- **WHEN** loading Top (Lobby with `&jump=stairwell_top`) or any later checkpoint
- **THEN** the collapse persists and no desk interaction, lobby objective, alarm or breach restarts

### Requirement: August covers the last flight

August SHALL turn to cover Flight 8B as soon as he reaches Deck 9 and shoot the Stalker as soon as it is running up that flight with a clear line of fire. He SHALL fire once per approach in a single volley before the span shears. The fall SHALL kill the pursuer. No later scene SHALL revive it.

#### Scenario: August arrives first
- **WHEN** August reaches the landing before the pursuer is on 8B
- **THEN** he holds aim without firing into empty stairs and shoots at the first clear opportunity on the charge, without waiting for Tomas to trigger the collapse

#### Scenario: A delayed runner
- **WHEN** the pursuer is already on 8B when August clears the flight
- **THEN** he fires immediately on acquiring the target, before the collapse, even if both thresholds are crossed in one update
- **AND** neither man can lose the flight beneath his feet and a lagging Tomas remains vulnerable to a catch

#### Scenario: Witnessing the hit
- **WHEN** Tomas looks back at 8B from `stairwell_climb` (browser check)
- **THEN** August's pistol points past Tomas at the ascending creature, the shot and recoil coincide with a visible hit, and the creature is still alive when it grabs the rail

#### Scenario: Interrupted volley
- **WHEN** a death, load, restart or disposal interrupts August's aim or shots
- **THEN** no shot leaks into another state, a new climb can trigger fire again and a top or later restore keeps the body dead without replay
