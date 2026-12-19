# upper-operations-theatre Specification

## Purpose

Define how players explore the Station Operations theatre and its upper observation offices while retaining the Upper Deck encounter and onward routes.

## Requirements

### Requirement: Both observation offices are walkable

Jay SHALL be able to walk from the theatre terrace up stairs to each gallery, cross a landing, enter a furnished office, reach its observation window and return by the same route at full standing height.

#### Scenario: Walk both routes

- **WHEN** Jay follows each stair and office route in both directions at walking speed
- **THEN** he reaches the correct floor on each trip without jumping, crouching, dropping through a landing or catching on furniture

#### Scenario: Approach a closed pane

- **WHEN** Jay walks into an office window or the gallery guardrail
- **THEN** it stops him and the open doorway and stair remain passable

### Requirement: The theatre and offices share a view

The theatre SHALL show warm working offices above the curved console tiers, and their windows SHALL give a clear view back into the same theatre.

#### Scenario: H1 from the aisle

- **WHEN** the player looks east from the centre aisle at `ud_operations` in the browser
- **THEN** lit steps and curved walnut consoles with enamel instruments frame the duty desk beneath a legible habitat section and four clocks, with furnished rooms visible through both banks of windows

#### Scenario: H2 from behind the glass

- **WHEN** the player walks past the south office desks looking east through the glass at `ud_operations` in the browser
- **THEN** lamp-lit paperwork and personal objects pass in the foreground, with the gallery rail, console tiers, opposite office and habitat board visible at distinct depths

### Requirement: The gallery preserves the encounter floor
The lock, both gallery offices and the duty desk SHALL remain reachable on foot. Jay SHALL be able to diagnose loss of lift power, operate gallery controls and use the desk after the transfer.

#### Scenario: Enter from the lock
- **WHEN** Jay enters Station Operations from ud_lock in the browser
- **THEN** the habitat section and live electrical information are visible and the stairs lead to both offices

#### Scenario: Recover power and leave
- **WHEN** Jay powers Lift 01 at the duty desk
- **THEN** Katie returns through Muster and the railway, lift and TAG reply proceed without a new cutscene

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
