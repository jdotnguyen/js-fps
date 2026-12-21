## MODIFIED Requirements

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
