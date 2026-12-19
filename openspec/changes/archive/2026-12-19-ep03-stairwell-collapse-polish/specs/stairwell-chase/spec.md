## MODIFIED Requirements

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

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse

The player SHALL be unarmed Okafor with a single Giles. After the lobby, both SHALL climb continuously to Deck 9. Giles SHALL lead at a conversational pace until the locks fail, then run ahead. The Stalker SHALL pursue from Deck 1 via the flights. Once both men clear Flight 8B and the Stalker reaches it, Flight 8B SHALL shear beneath the Stalker, followed by 7B, 6B and 5B in separate showers of sparks. The player SHALL retain control of movement and view throughout.

#### Scenario: Single Okafor cast and Giles leading the climb
- **WHEN** the player leaves the secured Lobby in the `stairwell_secured` browser check
- **THEN** there is no duplicate medic, Giles takes the stairs with Okafor, and his light leads the way once he runs

#### Scenario: Chase climax collapses the top flight
- **WHEN** both men clear the last flight and the Stalker reaches Flight 8B in Chase (Lobby with `&jump=stairwell_climb`)
- **THEN** the player sees the Stalker catch the rail, strain against it and fall as it bends
- **AND** Giles checks the drop by torchlight during the ringing silence, steps clear of the opening pressure lock and leaves the player in control
- **AND** reloading `cp_stairwell_top` preserves the dark shaft, bent rail and missing spans without replaying the fall

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** reduced flashing is enabled in the `stairwell_climb` browser check
- **THEN** each circuit dims smoothly with no more than three brightness changes per second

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

### Requirement: The player sees Flight 8B fall
From the landing, the player SHALL be able to watch the Stalker catch the yellow outer rail with one hand, lose its grip as the rail bends, then fall to its death on Flight 4B. The four spans SHALL fail in order with separate impacts and sparks. The rail and the Stalker SHALL remain readable on every quality tier.

#### Scenario: Stopping on the landing
- **WHEN** the player reaches Deck 9 and turns to face the flight in the `stairwell_climb` browser check
- **THEN** a loud snap and steel creak precede the Stalker's lunge for the handrail and its fall onto Flight 4B, the first intact span
- **AND** Giles braces at the intact rail and aims his light down as the body falls and settles lifeless on the grating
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
- **THEN** Giles drops his bracing pose and no pending impact or line continues into the restored game

#### Scenario: Hanging from the rail
- **WHEN** the player looks down at the catch during the `stairwell_climb` browser check
- **THEN** the fingers curl around the bending rail, the other arm hangs loose and the Stalker looks up towards the player's eyes
- **AND** the light catches wet muscle, exposed patches of scalp and sparse black hair that swings clear of the snarling mouth, with dark blood on the lower teeth, lips and neck

#### Scenario: Hearing the fall from the landing
- **WHEN** Flight 8B shears during the `stairwell_climb` browser check
- **THEN** the bracket snap, hand strike, slip and distant impact on 4B arrive in sequence
- **AND** the low drone recedes during the ringing and returns with Giles's line even with speech muted
