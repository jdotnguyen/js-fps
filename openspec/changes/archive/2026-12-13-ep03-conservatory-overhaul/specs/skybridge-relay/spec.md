# Spec Delta

## MODIFIED Requirements

### Requirement: The Skybridge airlock carries the player from the warm dome to the cold bridge
`B01_entry` SHALL be an airlock between the Conservatory and the Skybridge. Its dome side SHALL read warm and its bridge
side cold. Entering it after the tank blast SHALL save a checkpoint. Giles SHALL voice the doubt that the Stalker is
really dead.

#### Scenario: Walking through the airlock
- **WHEN** the player walks from the cleared Conservatory through `D_C01_B01` into `B01_entry`
- **THEN** the light and sound shift from the dome's warmth to the Skybridge's cold blue, a checkpoint is saved, and Giles questions whether the Stalker is dead (browser check: `?jump=conservatory_clear`, walking north)

#### Scenario: The rooms north of the dome stay connected
- **WHEN** the level is built with the 60 m dome
- **THEN** `D_C01_B01`, `B01_entry`, `B01_skybridge`, `D_B01_H01`, `H01_relay_gallery` and `H02_hale_booth` adjoin without gaps or overlaps, and the relay climax's staging positions lie inside their rooms
