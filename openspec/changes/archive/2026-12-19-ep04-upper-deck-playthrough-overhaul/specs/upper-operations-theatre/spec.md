## ADDED Requirements

### Requirement: Operators can read and hear every circuit change

Both offices and the duty desk SHALL explain supply, demand, load state and the next action without relying on objective markers. Controls SHALL communicate actual changes through movement, sound and the affected systems. Signs and instruments SHALL remain clear of trim and fixtures.

#### Scenario: Survey the theatre
- **WHEN** exploring `ud_operations` and approaching the controls from `ud_lock` in the browser with markers disabled
- **THEN** signs, local legends, gauges, both offices and the duty board are readable from working positions and along both approaches without clipping

#### Scenario: Try to power everything
- **WHEN** connecting the north reserve and south lift with lights and pump running and no workshop link in the `ud_lock` browser check
- **THEN** each lever moves and clunks, the overload trips audibly, the panels show four units requested against three available and Jay identifies the pump and the choice of loads to shed
- **AND** the desk cannot commit an overload and the feedback reflects the actual loads without speaking over Mina

#### Scenario: Recover and reconsider
- **WHEN** shedding and reconnecting the lights or pump, or returning with the workshop override in the `ud_lock` browser check
- **THEN** lighting, machinery and electrical sound reflect the choices, the displays agree on capacity and readiness, and a successful swipe confirms lift power and opens the way for Katie

#### Scenario: Leave and return
- **WHEN** a saved partial transfer or workshop-assisted recovery is loaded
- **THEN** the actual controls, overload and reader eligibility agree, and restoring or changing a setting cannot duplicate the transfer, first explanation or reunion
