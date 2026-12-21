## MODIFIED Requirements

### Requirement: The route begins on Car B
After Josh’s evening, Jay’s station route SHALL begin in Car B with Katie at Departure. The full-access card SHALL remain missing until Laundry.

#### Scenario: Return to the platform
- **WHEN** Jay starts his Episode 04 route in the `ud_start` browser check
- **THEN** he can follow Katie into Muster with her existing clearance

#### Scenario: The watch rises
- **WHEN** Katie checks Ellis in Muster during the `ud_start` browser check
- **THEN** the survival objective waits until the first guard starts to rise
