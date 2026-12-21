# upper-deck-landing Specification

## Purpose

The Upper Deck landing connects Jay and Katie’s return from Operations to the rendezvous before South Line.

## Requirements

### Requirement: The rail walk joins Operations to Lift 01

After Jay commits lift power at the duty desk, Katie SHALL return through Muster in person and accompany him along the continuous rail line to the Deck 2 landing. A checkpoint anywhere on the route SHALL resume with one Katie and the way to the lift available.

#### Scenario: Restoring at the landing
- **WHEN** Jay restores the landing checkpoint
- **THEN** he can call the lift with Katie without repeating the rail walk

#### Scenario: Crossing the station
- **WHEN** the player uses the reader and walks from Operations through the walkway in the `ud_lock` browser check
- **THEN** the Muster door releases, Katie’s approaching footsteps precede her entrance and the two speak face to face about how Jay is doing without a radio announcement
- **AND** the tunnel remains visible beside the walk and Jay and Katie reach the landing together without a travel cut

### Requirement: The answer precedes completion

Calling the lift SHALL bring Giles and Okafor down via the car intercom. The four survivors SHALL establish the incoming connection before Jay requests evacuation. The ending SHALL wait for TAG’s answer and the group’s reaction before a single handoff to Episode 4’s credits. Nick SHALL receive all seven distress packets without replaying the recordings.

#### Scenario: Waiting for speech
- **WHEN** the final transmission or its immediate reactions are still playing
- **THEN** the episode cannot complete until the exchange has finished

#### Scenario: The landing and the surface
- **WHEN** playing the `ud_lift` jump through credits in the browser
- **THEN** only Jay and Katie are present on the landing, the indicator counts down to Deck 2 and the lift speakers confirm both passengers
- **AND** a signal interrupts their greetings, Giles recognizes the relay and TAG Recovery, Jay asks what came back, Okafor explains the distress calls got out and Katie gives Jay the channel
- **AND** Jay asks for evacuation for four, TAG refuses and requests lower-bay recovery, then Jay and Giles react before the final fade

### Requirement: Nick cannot reach Josh

The post-roll scene in Josh’s apartment in daylight SHALL identify Nick Cousineau, Thalassa and receipt of seven of seven packets. Nick SHALL check earlier unanswered messages, tell Josh he is forwarding the packets to shore and see delivery fail. The scene SHALL omit playback and loading of the seven call recordings.

#### Scenario: Watch the receiver
- **WHEN** continuing past the roll from `ud_lift` in the browser
- **THEN** a short surface scene of roughly twenty-five to thirty seconds connects the receiver to Nick’s phone, shows his unanswered warning and the feeder clicking during sending, makes the failed message readable and ends on UNDELIVERED before black
- **AND** the player hears no repeated Signals or Medbay calls

#### Scenario: Leave credits early or finish
- **WHEN** the roll or surface scene is skipped, completed or disposed
- **THEN** pending media, inputs and callbacks are released and the already recorded episode completion and Episode 5 continuation remain valid

#### Scenario: Return to the same flat
- **WHEN** finishing the `road_photo` through `ud_lift` browser check with saved evening choices
- **THEN** the apartment shows that playthrough’s actual house record and bottle state, and Nick’s phone shows the accepted photo before his failed reply
- **AND** the seven timestamps match the relay and the scene cuts to black without a reaction shot

#### Scenario: Earlier saves or unavailable picture
- **WHEN** an older Upper Deck save, direct jump or unavailable picture leaves some details absent
- **THEN** missing scores and bottle use their untouched state, a missing portrait uses a safe default and no result is borrowed from another save
- **AND** the failed message and Episode 5 choice remain available
