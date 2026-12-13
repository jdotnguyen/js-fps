# Spec Delta

## ADDED Requirements

### Requirement: Berth office and working dock seen from decontamination

W8 SHALL frame the moon pool with a yellow lifting bridge, marked working deck and warm-lit berth office. The view through the sealed pane and the walk around the pool SHALL show the same three-dimensional equipment.

#### Scenario: Looking in from W9 and crossing the deck

- **WHEN** Josh looks back through the W9 window and walks onto the dock in `wing_dock`
- **THEN** the PS-3 sits below the crane with the BERTH W-1 counter distinguishable beyond the pool

#### Scenario: Approaching the empty berth

- **WHEN** Jay enters from `jay_dock`
- **THEN** the crane and office still frame the empty pool and the counter leaves the route terminal and pass accessible

### Requirement: The screening desk survives as a landmark

W1 SHALL group the security sign, monitors and green metal counter by the marked detector lane under exposed services. Waiting-room details and desk fittings SHALL follow the lobby's fire aftermath.

#### Scenario: Visiting security before the fire

- **WHEN** Josh enters from decontamination in `wing_lobby`
- **THEN** the staffed design of the desk reads from the detector approach and a clear lane leads past the waiting area to the fire door

#### Scenario: Revisiting security

- **WHEN** Jay crosses the burned lobby in `jay_lobby`
- **THEN** the desk and waiting area retain their silhouettes in soot and smoke with the same route through the gate to the jammed door
