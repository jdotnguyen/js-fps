# stairwell-chase Specification

## Purpose
Defines Episode 3's playable Main Stairwell (Beats 2-3): the 8-deck open-grate switchback climb as Okafor with Giles,
the false-relief door hold, the Stalker's chase up the shaft that blacks out the decks one by one, and the Flight 8B
collapse that drops it back into the dark.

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

### Requirement: Rapier power-appliance destruction triggers floor-by-floor blackout
Odd-numbered stairwell riser columns overhanging the `7 m x 9 m` shaft SHALL mount separable trunk riser boxes alongside loose landing maintenance props. When the chasing Stalker strikes a riser box, its separable parts SHALL launch over the inner shaft edge as loose rigid bodies with metallic impact audio (or deterministic trajectories when `?physics=off`), knocking out power to the upstream decks above it so the flights ahead of the player go pitch black.

#### Scenario: Stalker smashes a deck transformer during the chase
- **WHEN** the Stalker strikes an inner-column riser box during the chase with physics enabled in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** sparks burst from the column, detached metal doors and coils hurl into the open vertical shaft with metallic impacts without blocking player or NPC movement, loose landing props scatter on contact, and the upstream deck circuits above that riser go pitch black

#### Scenario: Physics-off parity
- **WHEN** the stairwell chase runs with `/?level=stairwell&debug&slot=scratch&nosplash&physics=off`
- **THEN** smashed riser parts still detach visually along deterministic tracks down the shaft, upstream deck circuits shut off identically, and the chase completes without errors

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse

The player SHALL be unarmed Okafor with a single Giles. After the lobby, both SHALL climb continuously to Deck 9. Giles SHALL lead at a conversational pace until the locks fail, then run ahead. The Stalker SHALL pursue from Deck 1 via the flights. Once both men clear Flight 8B and the Stalker reaches it, the view SHALL frame an approximately eight-second sequence from the landing. Flight 8B SHALL shear beneath the Stalker, followed by 7B, 6B and 5B in separate showers of sparks.

#### Scenario: Single Okafor cast and Giles leading the climb
- **WHEN** the player leaves the secured Lobby
- **THEN** there is no duplicate medic, Giles takes the stairs with Okafor, and his light leads the way once he runs

#### Scenario: Chase climax collapses the top flight
- **WHEN** both men clear the last flight and the Stalker reaches Flight 8B in Chase (Lobby with `&jump=stairwell_climb`)
- **THEN** the player sees the Stalker catch the rail, strain against it and fall as it bends
- **AND** Giles checks the drop by torchlight during the ringing silence, steps clear of the opening pressure lock and leaves the player in control
- **AND** reloading `cp_stairwell_top` preserves the dark shaft, bent rail and missing spans without replaying the fall

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** reduced flashing is enabled in Chase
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
Deck 9's south edge over the shaft SHALL carry a rail with a collider from the bridge to the centre rail, leaving Flight 8B's head open.

#### Scenario: The top landing
- **WHEN** the player walks along Deck 9's south edge after the collapse
- **THEN** the rail stops them falling into the shaft, and Flight 8B's sheared head stays open

### Requirement: The player sees Flight 8B fall
Once both men have cleared Flight 8B and the Stalker reaches it, play SHALL hold the view on the landing for about eight seconds. The view SHALL follow the Stalker catching the yellow outer rail with one hand, losing its grip as the rail bends, then falling into the shaft. The four spans SHALL fail in order with separate impacts and sparks. The rail and the Stalker SHALL remain readable on every quality tier.

#### Scenario: Stopping on the landing
- **WHEN** the player reaches Deck 9 and stops on the landing
- **THEN** the camera turns in time to see the shear and the hand catch, tracks the drop, then turns to Giles as he braces at the intact rail and aims his light down
- **AND** the last impact gives way to ringing near-silence before Giles speaks, steps clear of the pressure lock and leaves the player in control

#### Scenario: Sprinting on
- **WHEN** the player keeps sprinting on arrival
- **THEN** the pressure lock stays shut through the fall so the player sees it from the landing
- **AND** the way into the lock opens during recovery

#### Scenario: Reduced flashing and motion
- **WHEN** either accessibility setting is enabled
- **THEN** reduced flashing softens the sparks and suppresses strobing, and reduced motion eases the turn and removes the impact shake

#### Scenario: Interrupted fall
- **WHEN** the player restarts or loads a checkpoint during the shot
- **THEN** the camera and movement lock release, Giles drops his bracing pose, and no pending impact or line continues into the restored game

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player at `cp_stairwell_top` with control restored. The bent rail, missing four spans and dark shaft SHALL match the end of the live collapse.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** Giles stands clear of the reachable vestibule door and the game does not replay the shot, sounds or dialogue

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

Giles SHALL take one mechanical lock and direct Okafor to the other. The player SHALL physically operate their handle with Use while Giles works under a second blow. The blows SHALL dislodge debris around the door. Both locks SHALL engage before the route opens. An additional impact SHALL leave the door secure, with distinct mechanical and readable confirmation, then quiet. No hidden deadline, integrity countdown or percentage PA SHALL run.

#### Scenario: Interrupting the operation
- **WHEN** the player delays, cancels an unfinished interaction or tries Giles's side
- **THEN** no breach occurs, completed work is retained and the player's side can still be operated

#### Scenario: Success in Lobby
- **WHEN** both locks seat
- **THEN** the player sees both handles latched and a secure indication, hears the final blow resisted and can follow Giles towards the Conservatory without an active alarm or chase score

### Requirement: The locks hold for several decks

Waiting on Deck 1, approaching the first flight early or climbing through Decks 2 and 3 SHALL never cause a breach. After securing the door the player SHALL hear quiet conversation on the ascent. Reaching the Deck 4 landing SHALL start two separate failures below, audible without looking down. The breach SHALL follow once, even if the player stops or doubles back.

#### Scenario: A player tries to leave early
- **WHEN** the player approaches the stairs before both locks hold
- **THEN** the route makes the unfinished task clear and the player can return to it without skipping the investigation or triggering pursuit

#### Scenario: The calm ends
- **WHEN** the player reaches Deck 4 from Lobby
- **THEN** Giles reacts to the first crack, the two secure indicators fail in succession and the door gives way below before the chase music and first breaker fault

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
