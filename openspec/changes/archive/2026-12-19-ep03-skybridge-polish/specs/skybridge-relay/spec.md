# Spec Delta

## ADDED Requirements

### Requirement: Pressure effects belong to the crossing
The Skybridge's recurring hull groan and camera shake SHALL only originate while the player is inside the bridge.

#### Scenario: Waiting in Signals
- **WHEN** the player waits at the switchboard or in the front office and later returns there from the bridge
- **THEN** no bridge flex starts there, even after waiting longer than a full interval

#### Scenario: Standing on the bridge
- **WHEN** the player spends time on the bridge at `skybridge`
- **THEN** pressure sounds recur without replaying the entrance or the conversation

### Requirement: A readable path to the working lock
The bridge SHALL keep the route to the lock open and the map operable by aiming at its display.

#### Scenario: Inspecting the schematic
- **WHEN** the player faces the screen from the walking lane at `skybridge` and presses use
- **THEN** the schematic opens and closes without restarting the crossing

#### Scenario: Approaching the release
- **WHEN** the player reaches the far end during the conversation, skips it or resumes at `relay_door`
- **THEN** the crew, door controls and overhead vent remain distinct from the approach and the player can pass between the crew to the door
