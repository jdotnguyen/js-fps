# Spec Delta

## MODIFIED Requirements

### Requirement: An act can carry its own loadout
An armed act SHALL be able to name its own weapons and ammunition. While it is in force the player SHALL use only those,
and the loadout carried from before SHALL be set aside unchanged. When the act ends, the carried loadout SHALL be back.
Ammunition used in such an act SHALL NOT reach another act or episode. An act that names no loadout SHALL behave as before.

#### Scenario: Okafor takes a pistol
- **WHEN** a player who carries 30 pistol rounds and a shotgun enters an act with its own loadout of one magazine
- **THEN** they hold the pistol with that magazine, no reserve and no shotgun

#### Scenario: The act ends
- **WHEN** that act ends with the pistol empty and the episode is finished
- **THEN** the end-of-episode autosave holds the 30 rounds and the shotgun

#### Scenario: Saving inside the act
- **WHEN** the player saves with four rounds left in the act's pistol and loads that save
- **THEN** the pistol has four rounds, and the carried loadout is still set aside unchanged

#### Scenario: An unknown weapon
- **WHEN** a level's act names a weapon the game does not have
- **THEN** loading the level fails validation, naming the act's field
