# josh-evening Specification

## Purpose

Let players spend Josh Burrill’s last evening on the surface with Nick Cousineau, then recognise the life Josh left behind when Nick returns.

## Requirements

### Requirement: A playable evening on 13 March
Josh SHALL remain unarmed in first person from his study to the return latch. Movement and look SHALL stay under player control outside explicit seated or focused activities. Every activity SHALL support keyboard and mouse, controller, readable feedback and a way back to exploration. Optional activities SHALL never gate departure.

#### Scenario: Short route
- **WHEN** playing the `road_start` browser check without optional activities
- **THEN** the player can finish the trial, admit Nick, have dinner, pack, ask the favour, get a photograph and see Nick off without combat, forced camera turns or mandatory darts

#### Scenario: Interrupted interaction
- **WHEN** a focused interaction is cancelled, paused, restored or disposed
- **THEN** it cannot leave movement locked, run a timer behind pause, send a throw into another activity or consume an action twice

### Requirement: The reference model
Josh SHALL control input, balance and damping, test a response, obtain help after misses and file the successful result before admitting Nick. The bench SHALL never award the actual Batch 47.

#### Scenario: Retry the trial
- **WHEN** the trace misses the target repeatedly
- **THEN** current settings survive leaving the bench and the player can use marked settings and run the trial successfully

#### Scenario: File the result
- **WHEN** Josh files a stable trial again after restoring
- **THEN** there is one result, one invitation to answer the door and no station item

### Requirement: Nick visits as a friend
Nick SHALL use the supplied Secret Agent character, act independently, yield doorways and leave the bathroom private. Dinner preparations SHALL work in any order with Nick covering missed jobs. Conversation SHALL accommodate movement, sharing the trial, choosing music, eating, drinking and a toast or silence.

#### Scenario: From the bell to the board
- **WHEN** playing `road_dinner` in the browser and leaving the kitchen mid-conversation
- **THEN** Nick moves continuously, essential dialogue resumes in earshot, the offer and invitation remain understandable and stale remarks do not overlap them

### Requirement: Six things and a favour
Josh SHALL pack the folder, pass, one of two jumpers, earbuds, personal phone and sealed case in any order. He SHALL be able to read and highlight the papers, inspect the seal and try the latch. Nick SHALL agree once to look into TAG. Neither friend SHALL learn the contents, TAG’s role in the refusals or the later warning.

#### Scenario: Case first or last
- **WHEN** the case is packed without being examined or after trying its latch
- **THEN** it stays sealed beside the holdall, the favour occurs once and the photograph becomes available after both the conversation and all six ticks

#### Scenario: Change the jumper
- **WHEN** the player exchanges the jumper before leaving
- **THEN** one jumper remains packed and the checklist cannot count it twice

### Requirement: Discoveries at home
The apartment SHALL offer fish feeding, graduation and tide photographs, three TV channels, the balcony telescope, three answering machine messages, whiteboard notes, the desktop, celebration bottle, keepsake box, washing machine and bathroom mirror. Optional conversations SHALL remain discoverable with Nick before departure.

#### Scenario: Visit all twelve
- **WHEN** exploring from `road_home` in the browser and revisiting objects after Nick arrives
- **THEN** each stop has its scripted interaction and appropriate response, including the shared memories, telescope targets, feeder, cork, trophy, laundry chime and mirror
- **AND** closing any stop returns control without advancing the story or repeating one-time consequences

### Requirement: Breakwater on the desktop
The computer SHALL offer mail, research, photographs and playable Breakwater. Steering, marker collection, collisions, battery drain, recharge cells and increasingly fast passages SHALL affect play. A completed run SHALL update the local leaderboard when earned.

#### Scenario: Try to beat Nick
- **WHEN** a run beats the previous record and the player retries or loads the resulting save
- **THEN** the new score remains and quitting an unfinished attempt cannot replace it

### Requirement: A photograph for Nick
Josh SHALL wear the provisional badge with its photograph field blank. Nick’s phone SHALL provide a live preview, visible and audible countdown, retry and untimed solo option. The successful photograph SHALL preserve the in-game composition for inspection and for Nick’s return. Reduced flashing SHALL suppress the flash.

#### Scenario: Leave the frame
- **WHEN** Josh walks away during the `road_photo` browser check
- **THEN** the miss shows Nick alone and allows a retry or immediate solo portrait without accepting the miss

#### Scenario: Keep the shot
- **WHEN** Josh finishes either valid route and reloads
- **THEN** the selected composition survives, the station badge stays provisional and the player can leave

### Requirement: An ordinary goodbye
The player SHALL choose when to finish exploring, walk down to the waterfront with Nick, hear the goodbye, see his car leave and return to the entrance at their own pace. The latch SHALL initiate the visit change only after the goodbye.

#### Scenario: Linger on the pavement
- **WHEN** playing `road_street` in the browser and staying out after the horn
- **THEN** the harbour remains explorable within the pavement route until the player uses the entrance

### Requirement: Resume the visit
Manual saves and checkpoints SHALL preserve the visit stage, objective, committed activities, companion state, dialogue progress and results. Interrupted transient actions SHALL resume from a safe boundary without duplicating results. Another slot or fresh playthrough SHALL start independently.

#### Scenario: Load during packing
- **WHEN** a partial checklist, completed favour and optional results are restored
- **THEN** completed work stays complete, Nick appears once and remaining actions are available

#### Scenario: Return at the door
- **WHEN** a player loads after the car leaves
- **THEN** the entrance works, Nick has gone and no second goodbye is required
