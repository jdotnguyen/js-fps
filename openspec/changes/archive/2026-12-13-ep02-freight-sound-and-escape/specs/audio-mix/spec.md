# Spec Delta

## MODIFIED Requirements

### Requirement: Room reverb
Each room SHALL apply the reverb preset named in its level data (`metal_corridor`, `metal_hall`, `small_office`, `flooded` or `freight_hall`). An unknown or missing name SHALL fall back to `metal_corridor`. Changing rooms SHALL crossfade the reverb over about 0.5 s with no click.

#### Scenario: Corridor into hall
- **WHEN** the player walks from a `metal_corridor` room into a `metal_hall` room
- **THEN** the reverb tail audibly lengthens, crossfading over about 0.5 s

#### Scenario: Unknown preset
- **WHEN** a room names a reverb preset that does not exist
- **THEN** the corridor preset is used and the game keeps running

#### Scenario: A warehouse with its own acoustic space
- **WHEN** Josh enters Freight Storage from the corridor in the `freight_entry` browser check
- **THEN** the room uses `freight_hall`, with a longer, darker decay than the corridor and clear direct sounds. Leaving through dispatch crossfades into the vestibule without a click

#### Scenario: Preserving the rest of the station
- **WHEN** another room still requests an unknown name such as `large_hall`
- **THEN** the existing corridor fallback still applies and other named presets retain their sound
