## ADDED Requirements

### Requirement: The medbay score plays the lights-on horror swell
When Priya trips the medical bay's occupancy sensor and the ceiling overheads stutter on, the `medbay` score SHALL play the recorded lurking-horror swell (`lurking-horror-monster`, about 20 s) on the `music` bus, handing off smoothly into the `medbay` drone. It SHALL respect music volume, pause and resume, and skip and restore rules.

#### Scenario: Swell plays during lights-on
- **WHEN** Priya enters `R08` and the overheads stutter on
- **THEN** the recorded `lurking-horror-monster` clip plays on the `music` bus at the same level wherever the player stands in `R07`, and transitions smoothly into the `medbay` drone

#### Scenario: Skipped or restored past entry
- **WHEN** the medbay scene is skipped, restored past Priya's entry, or jumped straight to `r08_attack`
- **THEN** the lights-on horror swell does not play

#### Scenario: Music muted
- **WHEN** the player sets music volume to zero before or during the lights-on swell
- **THEN** the swell is silent along with the rest of the score

### Requirement: The medbay score breathes only through her panic
The `medbay` score's breathing layer SHALL play under Priya's panic after the tray falls in the surgery, and SHALL fade out when she reaches her spot by the beds. It SHALL stay silent through the calm-down at the beds and the coffee conversation that follows.

#### Scenario: Under her panic
- **WHEN** the tray has fallen and the score moves to its dread cue
- **THEN** the score's breathing layer is audible under the drone

#### Scenario: Gone at the beds
- **WHEN** Priya reaches her spot by the beds
- **THEN** the score's breathing layer fades out within about 1.5 s and does not return while she sits and talks about the coffee
