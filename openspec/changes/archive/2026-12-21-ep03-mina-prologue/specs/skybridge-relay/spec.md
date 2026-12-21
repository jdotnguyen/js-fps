## ADDED Requirements

### Requirement: One chronology for the relay and the live call

The relay audit SHALL place the Tokyo hold before the seven distress packets, the local booth lock before line 07, and the completed Tokyo denial after the seven-packet confirmation and the group’s return to the gallery. All seven original packet times and origins SHALL agree across the audit, patch board and surface receipt, allowing their established display aliases.

#### Scenario: Two sides of the same call

- **WHEN** comparing Episode 1’s post-credits conversation with `relay_door` and reading the audit in `relay_climax` (browser check)
- **THEN** the denial is the same live conversation, heard after Mina’s treatment and the return over the bridge, and the audit no longer reports completion at 09:44
- **AND** the player never waits for a wall clock or hears a separate recorded denial

#### Scenario: Seven packets remain seven

- **WHEN** checking the sequence of the station records, including a local Hydroponics call and an optional attempt to reach Medbay
- **THEN** the two local contacts create no extra packets, the six registrations remain distinct from the seven calls and the completed denial cannot precede the confirmation that all seven are held

#### Scenario: Late entry

- **WHEN** the player skips the conversation at the gallery door or restores a later checkpoint
- **THEN** the completed denial is available in the audit with no replay of the call, and the player can still reach the confrontation, flood and buoy launch
