# Spec Delta

## ADDED Requirements

### Requirement: One telling of the clearance refusal

The existing badge exchange at TAG reception SHALL play as part of the local reception scene after the briefing. Its lines SHALL follow room-scene interruption rules and SHALL NOT also play as ambient chatter. The exchange SHALL respect earlier saves in which it has already been heard.

#### Scenario: A visitor ahead of Jay

- **WHEN** listening at the counter in The Callback List browser check from slice01 New Game
- **THEN** the visitor’s question and the assistant’s refusal come from their respective speakers before the assistant addresses Jay
- **AND** lingering at the counter does not produce a second performance

#### Scenario: Return with an old save

- **WHEN** loading an earlier save after the reception conversation was heard or its scene finished
- **THEN** no part of the exchange restarts, and the card can still be collected

## MODIFIED Requirements

### Requirement: Voiced pairs stay put
Until Jay completes the third round, the members of both voiced pairs SHALL stay at their places and SHALL NOT wander to other seats.

#### Scenario: A long stay in the Commons
- **WHEN** five minutes pass before all three rounds are complete
- **THEN** both pairs are still together where they started, while other crew may have changed seats

#### Scenario: The last diners have left

- **WHEN** Jay walks through the empty Commons during the Two Places browser check in slice01 New Game or the drop jump
- **THEN** neither pair remains, and no conversation, table clink or chair scrape comes from a vacated spot

### Requirement: Kitchen sounds while Bram is at his station
Between the intro and completion of the third round, while Bram stands at his station and no scripted Commons scene is running, pans, plates or the tap SHALL be heard from the kitchen counter at random intervals of about 8 to 20 s.

#### Scenario: Bram at work
- **WHEN** the intro has ended, rounds are outstanding and Bram is at his station
- **THEN** irregular kitchen sounds come from the counter

#### Scenario: Bram away from the counter
- **WHEN** Bram is walking to the coffee machine or working it
- **THEN** no kitchen sound starts

#### Scenario: During the intro
- **WHEN** the intro is playing
- **THEN** no random kitchen sound starts

#### Scenario: Loading the save made as the intro ends
- **WHEN** the player loads the save made as the intro ends
- **THEN** kitchen sounds and brews happen as they would have without the load

#### Scenario: The counter is empty

- **WHEN** listening at the pass after the last errand in the Two Places browser check from slice01 New Game
- **THEN** no random kitchen sounds start and the player’s choice about the radio still holds

### Requirement: Bram makes a brew
After the intro and until all three rounds are complete, Bram SHALL now and then walk from his station to the coffee machine, work it for about 8 s while the machine grinds, hisses and drips from where it stands, then walk back to his station and face as he did before. The first brew SHALL come within 60 s of time the player spends free in the Commons, and later ones about 2 to 3 minutes of such time apart.

#### Scenario: Waiting in the Commons
- **WHEN** the player stays free in the Commons for a minute after the intro with errands outstanding and no one speaking
- **THEN** Bram walks to the machine, the brew is heard from it, and Bram returns to his station

#### Scenario: Player elsewhere
- **WHEN** the player stays outside the Commons
- **THEN** Bram does not start a brew

#### Scenario: Completion interrupts coffee

- **WHEN** the final errand completes with a brew due or in progress
- **THEN** the routine and machine sound stop, and neither resumes on returning to the Commons or loading that checkpoint

### Requirement: Multi-room overheard exchanges
The `admin_hall` (R14b), `admin_boardroom` (R14d), `hydro_grow` (R12b) and `dive_launch` (R13b) groups SHALL have voiced background exchanges. Each SHALL play at most once across saves and stop permanently at the drop. Members SHALL stay together facing each other until the drop, except during scripted duties. Exchanges SHALL wait for absent speakers to return.

#### Scenario: Lingering in the Boardroom
- **WHEN** the player enters `R14d Boardroom` after the morning briefing and stands within 5 m of the conference table
- **THEN** the boardroom murmur stops and the board members speak their first meeting exchange in order from each speaker's head

#### Scenario: Grow Hall chatter waits for the scripted greeting
- **WHEN** the player first enters `R12b` and `hydro_moment` is running
- **THEN** the botanist overheard exchange does not start until `hydro_moment` has finished

#### Scenario: Drop silences all ambient crew exchanges
- **WHEN** `drop_started` is true or a post-drop checkpoint is loaded
- **THEN** no overheard exchange or conversation murmur starts anywhere on the station

#### Scenario: The analyst is helping at reception

- **WHEN** the analyst is still at reception
- **THEN** the Open Office exchange waits without counting as heard and can play once the analyst is back and normal conditions hold
