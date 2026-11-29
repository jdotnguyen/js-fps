# Spec Delta

## MODIFIED Requirements

### Requirement: A frozen scene holds still
The scene SHALL be frozen while the pause menu, the map, a save station screen or a tutorial pop-up is open. While frozen, nothing in the scene SHALL advance: characters, doors, reloads, the weapon, effects, water, surveillance feeds and anything due after an amount of play time. Menus, HUD highlights and interface messages SHALL keep working. The paused world's colour treatment (pause-transitions) is presentation over the frozen picture and SHALL NOT count as the scene advancing.

#### Scenario: Pause during a reload
- **WHEN** the player pauses halfway through a reload, waits 10 s and resumes
- **THEN** no reload motion or sound happens during the wait, and the reload carries on from halfway

#### Scenario: Pause while a door slides
- **WHEN** the player pauses while a door is part way open
- **THEN** the door stays part way open and carries on after resume

#### Scenario: Pause during the death fade
- **WHEN** the player pauses after dying and before the restart
- **THEN** the pause menu stays open, and the restart happens only after the player resumes

#### Scenario: Pause during a title card
- **WHEN** the player pauses while a title card is up
- **THEN** the card is still up on resume and stays for the rest of its time

#### Scenario: The paused look changes while the scene holds
- **WHEN** the player pauses and the world drains of colour over the next 250 ms
- **THEN** no character, door, effect or timer in the scene moves on during that change or after it
