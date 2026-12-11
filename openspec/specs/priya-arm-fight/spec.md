# priya-arm-fight Specification

## Purpose
TBD - created by archiving change ep04-priya-arm-fight. Update Purpose after archive.

## Requirements

### Requirement: The fight is played in rough rooms at the map's sizes
Episode 4's own level SHALL hold the service corridors (`U13`) and the Plant Room (`U14`) at the cells, heights and doors of `docs/ep04-map.md`, on Deck 2, in plain kit with cover in the Plant Room, and SHALL open from a debug address while Episode 4 stays out of New Game.

#### Scenario: Opening the test
- **WHEN** `?level=upper_deck&debug&slot=scratch` is opened
- **THEN** Jay stands in the corridors' west stub with the rifle, its rounds and a medkit in reach, and the Plant Room has three doors he can open

#### Scenario: Not in New Game
- **WHEN** the New Game list is shown
- **THEN** Episode 4 is still listed as coming soon and cannot be started

### Requirement: She comes in where he is not looking
Priya SHALL enter the Plant Room only through one of its doors, opening it herself, and SHALL choose a door Jay is not looking at when there is one. From the moment the door starts to open to the moment her blade can land, at least 2.5 s SHALL pass.

#### Scenario: Doors shut behind him
- **WHEN** Jay steps into the Plant Room for the first time
- **THEN** its three doors shut, and she starts toward it from the Washroom

#### Scenario: An attack from behind can be answered
- **WHEN** she comes through a door behind Jay
- **THEN** no blow of hers lands within 2.5 s of that door starting to open

### Requirement: She is driven off, not killed
Her blade SHALL strike with a wind-up of 0.58 s and kill Jay in three blows on Standard. After 200 damage since she came in she SHALL break off; after landing a blow she SHALL also break off, which SHALL NOT count as being driven off. Breaking off, she SHALL leave through a door, shut it, and go round the corridors on her own feet to come back through another door 8 to 15 s later.

#### Scenario: Driven off
- **WHEN** she has taken 200 damage since she last came in
- **THEN** she goes out through a Plant Room door, shuts it, and comes back through another one 8 to 15 s later

#### Scenario: Hit and run
- **WHEN** her blade lands on Jay
- **THEN** she breaks off the same way, and the count of drive-offs does not change

#### Scenario: Never teleported
- **WHEN** Jay follows her out of the Plant Room
- **THEN** he finds her moving through the corridors, and she fights him there if he comes within 3 m of her

### Requirement: The third drive-off ends the fight
After the third time she is driven off, she SHALL leave by the Washroom door, which locks behind her, and the fight SHALL end.

#### Scenario: The end of the fight
- **WHEN** she is driven off the third time
- **THEN** she goes through the Washroom door, it locks, she is not seen again, and the flag `ep04_armfight_done` is set

#### Scenario: A restart
- **WHEN** Jay dies or the level restarts during the fight
- **THEN** the fight starts again from the beginning, with her in the Washroom and the doors as built

### Requirement: Her last words lure him
Four of her Episode 1 lines SHALL play from her during the fight: "No. I hid. I just hid." at the start, "...Tomas? Can you hear me?" while Jay is in the corridors, "I made you a coffee. Before." after the first drive-off and "It'll be cold." after the second. Each SHALL play once, at least 12 s after the last, only while she is at least 8 m from Jay and out of his sight, and never while she winds up or strikes.

#### Scenario: Waiting for distance
- **WHEN** a line is due while she is 5 m from Jay
- **THEN** it waits until she is 8 m or more away and out of his sight

#### Scenario: Spaced out
- **WHEN** two lines are due together
- **THEN** the second plays at least 12 s after the first
