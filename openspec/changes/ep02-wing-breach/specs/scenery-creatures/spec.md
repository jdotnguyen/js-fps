# Spec Delta

## MODIFIED Requirements

### Requirement: Scenery creatures can be hidden
A scenery creature SHALL be hidden or shown by the bus event `pacer:show {id, show}`, and SHALL stay hidden while the
flag its data names in `hiddenWhen` is set. A level reset SHALL undo the event's effect. A creature told to hide while
the player can see it (its room drawn and its body inside the view) SHALL stay, walking, until he cannot, then go; one
he cannot see SHALL go at once.

#### Scenario: The vault found empty
- **WHEN** a scene emits `pacer:show` with the juggernaut pacer's id and `show: false` while the player is not looking
  at the Specimen Vault
- **THEN** the Specimen Vault is empty from that frame on

#### Scenario: Hidden while watched
- **WHEN** the juggernaut's `hiddenWhen` flag is set while the player is watching it through the glass
- **THEN** it keeps pacing until he looks away, and is gone when he looks back
