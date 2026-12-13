# Spec Delta

## ADDED Requirements

### Requirement: The rail post identifies the perimeter lock
Sector Comms SHALL show an analog route board beside the surveillance bank and a staffed work surface opposite it. The marked perimeter exit SHALL reveal a lit, enclosed security lock during Heins's departure.

#### Scenario: Heins crosses the lock
- **WHEN** Josh watches Heins leave in the `josh_comms` browser jump
- **THEN** the red backup state leaves her route readable and equipment on either side frames the sealed end of W7a

#### Scenario: Visiting the post alone
- **WHEN** looking around at `wing_comms` in the browser
- **THEN** the route board, camera feeds and papers read at eye height and leave a clear aisle

### Requirement: The south track marks the platform route
The tunnel SHALL frame Car B through the grille with a marked track override on the east and maintenance steps on the west. A painted guide SHALL lead through the work bay toward the platform with switchgear and a repair station off the route.

#### Scenario: Restoring the train
- **WHEN** Jay operates the override in the `jay_tunnel` browser jump
- **THEN** the train lighting change is visible through the gate and the route to maintenance remains clear

#### Scenario: Returning to the platform
- **WHEN** looking north through the work bay at `wing_maint` and opening the platform door at `jay_r16a` in the browser
- **THEN** Jay can follow the painted turn and see the platform through the working door
