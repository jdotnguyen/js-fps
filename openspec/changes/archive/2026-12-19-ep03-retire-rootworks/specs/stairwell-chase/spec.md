## MODIFIED Requirements

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse

The player SHALL be unarmed Okafor with a single Giles. Giles SHALL sprint at full speed from the first flight to Deck 9 without pacing himself to Okafor. The Stalker SHALL pursue from Deck 1 via the flights. Once both men clear Flight 8B and the Stalker reaches it, Flight 8B SHALL shear beneath the Stalker, followed by 7B, 6B and 5B in separate showers of sparks. The player SHALL retain control of movement and view throughout.

#### Scenario: Single Okafor cast and Giles leading the climb
- **WHEN** the player leaves the secured Lobby in the `stairwell_climb` browser check
- **THEN** there is no duplicate medic, Giles runs ahead immediately, and his light leads up the flights without walking or stopping between runs

#### Scenario: Chase climax collapses the top flight
- **WHEN** both men clear the last flight and the Stalker reaches Flight 8B in Chase (Lobby with `&jump=stairwell_climb`)
- **THEN** Giles fires down the flight, the wounded Stalker catches the rail, strains against it and falls as it bends
- **AND** Giles checks the drop by torchlight and steps clear of the opening pressure lock
- **AND** reloading `cp_stairwell_top` preserves the dead Stalker on 4B, dark shaft, bent rail and missing spans without replaying the fall

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** reduced flashing is enabled in the `stairwell_climb` browser check
- **THEN** each circuit dims smoothly with no more than three brightness changes per second

### Requirement: The locks hold for several decks

Waiting on Deck 1, approaching the first flight early or climbing through Decks 2 and 3 SHALL never cause a breach. Quiet climbing banter SHALL play only while the pair are close enough to hear one another. Reaching the Deck 4 landing SHALL start two separate failures below, audible without looking down. The breach SHALL follow once, even if the player stops or doubles back.

#### Scenario: A player tries to leave early
- **WHEN** the player approaches the stairs before both locks hold
- **THEN** the route makes the unfinished task clear and the player can return to it without skipping the investigation or triggering pursuit

#### Scenario: The calm ends
- **WHEN** the player reaches Deck 4 from Lobby in the `stairwell_climb` browser check
- **THEN** the two secure indicators fail in succession and the door gives way below before the chase music and first breaker fault

#### Scenario: August gets ahead
- **WHEN** August runs beyond Deck 4 while Tomas remains on the lower stairs
- **THEN** no lock fails until Tomas reaches Deck 4 and no interrupted conversation resumes over the breach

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

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player at `cp_stairwell_top`. The unobstructed head of 8B, bent rail, missing four spans and dark shaft SHALL match the end of the live collapse.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** Giles stands clear of the reachable vestibule door, the Stalker lies on Flight 4B and the game does not replay the fall, sounds or dialogue

## ADDED Requirements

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
