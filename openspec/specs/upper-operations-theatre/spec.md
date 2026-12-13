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

The stairs and offices SHALL leave the lock approach, Priya's eye reveal, the floor around the consoles, the duty desk reader and both onward routes usable in their existing sequence.

#### Scenario: Enter from the lock

- **WHEN** Jay enters Station Operations from `ud_lock` in the browser
- **THEN** the entrance view of Priya's eye remains clear through the change and he can move around the theatre when control returns

#### Scenario: Recover power and leave

- **WHEN** Jay recovers the card during the `ud_lock` browser playtest
- **THEN** he can reach and use the duty desk reader and reach the Muster Hall and Rail Walkway doors as the story permits
