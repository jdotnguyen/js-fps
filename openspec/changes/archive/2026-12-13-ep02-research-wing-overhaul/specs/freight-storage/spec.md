# Spec Delta

## ADDED Requirements

### Requirement: A readable disturbance across the storage floor
Freight Storage SHALL frame the suspended load against the depth of the rack rows. Individual cargo silhouettes, the skewed cage and local scrape marks SHALL distinguish disturbed lanes from the working warehouse. The dispatch grille and raised control booth SHALL remain distinct destinations as the player moves through the hall.

#### Scenario: First look from the entry hall
- **WHEN** Josh walks through the double doors from `freight_entry` and looks across the lanes
- **THEN** the low hanging load stands out beneath the bridge, the displaced cage has a visible path of disturbance and the raised booth is distinguishable from the red dispatch grille
- **AND** adjacent racks show different loading patterns and gaps, with no repeated damage stamp or apparent clear shortcut through blocked lanes

#### Scenario: The same hall under essential power
- **WHEN** Josh searches from `freight_dark`, restores power from `freight_booth` and returns to the floor
- **THEN** the flashlight reveals the changed route while the dark hall stays dark, then the parked load clears the correct lane and the essential lights leave the remaining obstructions legible

#### Scenario: Through the gate
- **WHEN** Josh escapes from `freight_open` and looks back from the transfer vestibule
- **THEN** the open grille frames the changing light between hall and vestibule, with the pursuing creature and closing gate visible through the opening until it shuts
