## MODIFIED Requirements

### Requirement: The route begins on Car B
The episode SHALL begin with Katie at Departure and keep the full-access card missing until Laundry.

#### Scenario: Return to the platform
- **WHEN** Jay starts Episode 04
- **THEN** he can follow Katie into Muster with her existing clearance

#### Scenario: The watch rises
- **WHEN** Katie checks Ellis in Muster
- **THEN** the survival objective waits until the first guard starts to rise

### Requirement: The voices follow the people
The unanswered hail, window conversation, Okafor intercom and Mina’s final call SHALL follow the revised events without references to retired encounters.

#### Scenario: Return from the window
- **WHEN** Jay completes the route from ud_quarters in the browser
- **THEN** he hears the exchange about the seat before separation and the Arrival call after Laundry

### Requirement: Jay can follow an opening during the call
Movement SHALL continue during Mina’s call. Old checkpoints beyond Laundry SHALL keep a way forward without repeating Priya or duplicating her card.

#### Scenario: Move before the radio falls quiet
- **WHEN** a service, Operations or railway checkpoint loads
- **THEN** Jay retains progress, can reach the next objective and can finish with Katie and TAG

#### Scenario: Leave the station together
- **WHEN** Jay walks from ud_rail in the browser
- **THEN** Katie rejoins him for the lift and the TAG reply finishes before credits
