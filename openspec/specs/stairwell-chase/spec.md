# stairwell-chase Specification

## Purpose
Defines Episode 3's playable Main Stairwell (Beats 2-3): the 8-deck open-grate switchback climb as Okafor with Giles,
the false-relief door hold, the Stalker's chase up the shaft that blacks out the decks one by one, and the Flight 8B
collapse that drops it back into the dark.

## Requirements

### Requirement: Playable 8-deck open-grate switchback stairwell
Episode 3's playable Main Stairwell SHALL mount the canonical `12 m x 12 m`, 8-deck open metal-grate switchback tower with walkable collision across all 16 flights, always-closed `LIFT 01` doors on every deck, a `7 m x 9 m` open vertical shaft, Deck 1's sealed concourse pressure bulkhead, warning beacon, and surveillance terminal, and a signed Deck 9 exit bulkhead (`y = 32 m`). Step rise SHALL stay within `0.35 m` and vertical headroom SHALL stay at least `2.0 m`.

#### Scenario: Seamless climb across all 8 decks
- **WHEN** the player walks and sprints from Deck 1 (`y = 0 m`) up all 16 open-grate flights to Deck 9 (`y = 32 m`) in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** the player climbs continuously without snagging on step ledges, clipping overhead structures, or falling through open railings, while seeing straight down through the metal grating into the lower decks

#### Scenario: Lift 01 stays permanently sealed
- **WHEN** the player approaches `LIFT 01` on Deck 1 or any upper deck landing in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** its brushed-steel double doors remain tightly closed and non-enterable

#### Scenario: Cutscene props persist into Deck 1 play
- **WHEN** gameplay begins on Deck 1 in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** the player faces into the Deck 1 lobby with an active HUD climb objective, and the sealed concourse bulkhead door, overhead red warning beacon, and wall surveillance terminal are present on the west wall

### Requirement: Per-deck angled down-and-across dynamic lighting
Each of the 8 stairwell decks SHALL be lit by its own switchable circuit of baffled, angled down-and-across dynamic spotlights with tight distance falloff and dark room ambient so lit decks cast crisp open-grate shadows on High while de-energized decks plunge into pure flashlight-only pitch blackness, leaving only a tiny non-illuminating red fault LED on dead riser boxes.

#### Scenario: Lower decks plunge into darkness when cut
- **WHEN** a stairwell deck circuit loses power during the climb in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** that deck drops to pure flashlight-only pitch blackness with zero washout from other decks, leaving only a tiny non-illuminating red fault LED visible on the destroyed riser box

### Requirement: Rapier power-appliance destruction triggers floor-by-floor blackout
Odd-numbered stairwell riser columns overhanging the `7 m x 9 m` shaft SHALL mount separable trunk riser boxes alongside loose landing maintenance props. When the chasing Stalker strikes a riser box, its separable parts SHALL launch over the inner shaft edge as loose rigid bodies with metallic impact audio (or deterministic trajectories when `?physics=off`), knocking out power to the upstream decks above it so the flights ahead of the player go pitch black.

#### Scenario: Stalker smashes a deck transformer during the chase
- **WHEN** the Stalker strikes an inner-column riser box during the chase with physics enabled in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** sparks burst from the column, detached metal doors and coils hurl into the open vertical shaft with metallic impacts without blocking player or NPC movement, loose landing props scatter on contact, and the upstream deck circuits above that riser go pitch black

#### Scenario: Physics-off parity
- **WHEN** the stairwell chase runs with `/?level=stairwell&debug&slot=scratch&nosplash&physics=off`
- **THEN** smashed riser parts still detach visually along deterministic tracks down the shaft, upstream deck circuits shut off identically, and the chase completes without errors

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse
Play SHALL hand off from the opening cinematic with the player inhabiting Dr. Tomas Okafor, zero duplicate Okafor NPC in the scene, and August Giles sprinting ahead up the stairs. After the Stalker breaches Deck 1 below, it SHALL pursue continuously up all 8 decks without a mid-climb teleport skip until Okafor clears onto Deck 9, where a brief camera turn SHALL frame `Flight 8B` shearing beneath the Stalker and domino-collapsing `Flights 7B`, `6B`, and `5B` in sequential spark bursts before vanishing into pitch darkness.

#### Scenario: Single Okafor cast and Giles leading the climb
- **WHEN** Episode 3 starts in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** no AI medic clone of Okafor is visible anywhere in the level, and Giles immediately sprints ahead of Okafor up the switchback flights toward Deck 9 with his light sweeping the grating above

#### Scenario: Chase climax collapses the top flight
- **WHEN** Okafor steps onto the Deck 9 landing ahead of the pursuing Stalker in `/?level=stairwell&debug&slot=scratch&nosplash`
- **THEN** the view briefly frames the outer stair column as `Flight 8B` shears loose in sparks beneath the Stalker and crashes successively through `Flight 7B`, `Flight 6B`, and `Flight 5B` with spark flashes before dropping into pitch darkness, and reloading `cp_stairwell_top` preserves the four collapsed flights and dark shaft

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** `reducedFlashing` is enabled during the stairwell blackout cascade
- **THEN** each killed deck's lights ramp smoothly off without rapid strobing, never exceeding 3 brightness changes per second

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

### Requirement: The bulkhead countdown and the sound of the climb
While the player is on Deck 1 before the breach, the bulkhead SHALL start at 80% integrity and lose 20% with each Stalker hit until it breaks at 0%. Each hit SHALL be heard as a deep boom with debris crumbling down the wall around the door and a small camera rumble that reduced motion removes, and the breach SHALL be the loudest. Red alarm lights, an alarm and station PA announcements SHALL run on Deck 1 through the hold. The player's, Giles's and the Stalker's footsteps SHALL be heard on the stairs, and the Stalker SHALL stay visible as a dimly lit shape below the player in the dark decks.

#### Scenario: The door counts down to the breach
- **WHEN** the player stays on Deck 1 after the opening scene
- **THEN** the terminal reads 80, 60, 40 and 20% with a boom, falling debris and a PA announcement at each hit, the red alarm lights turn on Deck 1, and the door breaks at the fifth reading as the Stalker comes through

#### Scenario: Climbing early still breaks the door
- **WHEN** the player climbs onto Deck 2 before the countdown ends
- **THEN** the bulkhead breaks at once and the chase begins

#### Scenario: Footsteps on the grate
- **WHEN** the player, Giles or the Stalker climbs a flight
- **THEN** each one's steps are heard on the metal grate

#### Scenario: The Stalker below in the dark
- **WHEN** the player looks down the shaft at the Stalker climbing through decks whose power it has cut
- **THEN** its body is dimly lit and readable, and its light was in the scene from load so no shader compiles in play

### Requirement: The bulkhead door is torn off at the breach
At the breach the bulkhead's leaf SHALL be torn off and thrown across Deck 1 to strike Flight 1A and fall flat, with a rip and a slam heard from Deck 2, where the player is when it breaks. A checkpoint restart SHALL stand it back in its frame.

#### Scenario: The door goes
- **WHEN** the player reaches Deck 2 before the countdown ends, or the countdown runs out
- **THEN** the door is heard ripping off and slamming down across Deck 1, and lies flat on the deck clear of the stairs (checked in the `stairwell_climb` playtest jump)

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
When Flight 8B shears loose, play SHALL turn the player's view onto the flight for the fall and hand control back
afterwards, whether the player stops on the Deck 9 landing or keeps sprinting. The falling span and the Stalker SHALL be
lit by sparks against the dark shaft on every quality tier, and a moment of near-silence SHALL follow before Giles
speaks.

#### Scenario: Stopping on the landing
- **WHEN** the player reaches Deck 9 and stops on the landing as Flight 8B shears
- **THEN** the view turns onto the flight, the spark-lit span and the Stalker are seen to fall, control returns, and near-silence follows before Giles speaks

#### Scenario: Sprinting on
- **WHEN** the player is still sprinting when they reach Deck 9
- **THEN** the span is seen to fall from the landing, not through the vestibule doorway

#### Scenario: Reduced flashing
- **WHEN** Flight 8B falls with `reducedFlashing` on
- **THEN** the same shot plays with the light ramping smoothly and no strobing

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player on the Deck 9 landing in the post-collapse state, with Flight 8B
gone, the lower decks dark and the vestibule door ahead.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** the player stands on the Deck 9 landing at `cp_stairwell_top`, the chase is in `collapsed`, and the vestibule door is reachable
