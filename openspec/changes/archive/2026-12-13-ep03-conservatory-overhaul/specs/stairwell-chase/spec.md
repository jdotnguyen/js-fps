# Spec Delta

## MODIFIED Requirements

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
