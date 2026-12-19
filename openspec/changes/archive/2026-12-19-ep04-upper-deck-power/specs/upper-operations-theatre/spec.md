## MODIFIED Requirements

### Requirement: The gallery preserves the encounter floor
The lock, both gallery offices and the duty desk SHALL remain reachable on foot. Jay SHALL be able to diagnose loss of lift power, operate gallery controls and use the desk after the transfer.

#### Scenario: Enter from the lock
- **WHEN** Jay enters Station Operations from ud_lock in the browser
- **THEN** the habitat section and live electrical information are visible and the stairs lead to both offices

#### Scenario: Recover power and leave
- **WHEN** Jay powers Lift 01 at the duty desk
- **THEN** Katie returns through Muster and the railway, lift and TAG reply proceed without a new cutscene
