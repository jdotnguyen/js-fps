# Spec Delta

## MODIFIED Requirements

### Requirement: Industrial freight connectors
The Freight Corridor (`freight_entry_hall`) and Port Transfer Vestibule (`freight_exit_vestibule`) SHALL use panelled
slate walls, painted concrete and exposed ceiling pipes from the `dock` palette. Shadow-casting fixtures SHALL light
the route through each connector. Lockers, cargo and equipment SHALL leave the through routes clear. Freight Storage
and the Port Transfer Vestibule SHALL declare mutual portal visibility across the dispatch gate opening so the lit
vestibule is visible from the warehouse when the gate raises, and the closing gate remains visible from the vestibule.
The Port Transfer Vestibule SHALL carry no directional sign, and lockers SHALL line its south wall from the gate end to
its east end wall.

#### Scenario: Entering freight and continuing through the exit
- **WHEN** Josh follows the Freight Corridor into storage and later crosses the exit grille
- **THEN** both connectors match the research spine, with warm and cool fixtures in the approach and cool fixtures in
  the vestibule
- **AND** looking through the raised Exit Grille from Freight Storage shows the lit Port Transfer Vestibule beyond
- **AND** the freight sign is readable from its approach

#### Scenario: Walking down the vestibule
- **WHEN** Josh walks east down the Port Transfer Vestibule from the grille
- **THEN** a row of lockers runs along the wall on his right to the end wall, no sign points at a wall, and the door
  into the service corridor stays clear
