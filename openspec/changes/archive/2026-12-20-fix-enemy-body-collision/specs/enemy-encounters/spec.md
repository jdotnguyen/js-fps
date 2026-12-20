# Spec Delta

## ADDED Requirements

### Requirement: Injured enemies stay outside solid scenery

A living enemy losing the use of its legs SHALL keep its head, torso and pelvis clear of solid walls, closed doors and props throughout the fall and subsequent crawling or dragging. This SHALL hold during changes of direction, separation from actors and external pushes, including while the feet stay still.

#### Scenario: Hunter falls towards the electrical cabinet

- **WHEN** leg damage drops the R06 hunter facing the solid side of the cabinet from within falling distance
- **THEN** its head, torso and pelvis remain on the accessible side of the cabinet throughout the fall and transition to floor movement
- **AND** the result holds with optional physics disabled

#### Scenario: Turn or shove beside a corner

- **WHEN** a crawler or dragger turns towards a target around a corner, or a shove pushes it against a thin partition
- **THEN** its head, torso and pelvis neither enter the solid nor cross to the far side through it
- **AND** the enemy cannot bite or latch through the obstruction

### Requirement: An injured enemy can resume pursuit around cover

A floor-bound enemy blocked by scenery SHALL resume pursuit when a route with room for its body exists. A reachable enemy SHALL remain in the fight and obey the existing damage, attack reach and separation rules.

#### Scenario: An open route past the box

- **WHEN** the injured hunter faces the cabinet and Jay moves to an accessible position beyond its corner
- **THEN** the hunter clears the obstruction and reaches attack range without being removed or crossing the cabinet
- **AND** it stays clear of Jay’s feet

#### Scenario: Solid cover and exposed shots

- **WHEN** Jay fires at a grounded enemy beside solid cover
- **THEN** a shot with a clear path to an exposed body region damages that region under the existing weapon rules
- **AND** a shot meeting the solid first stops there

#### Scenario: Finish the cover fight

- **WHEN** playing the Episode 1 `jump=r06` cabinet browser check, taking the hunter’s legs beside the box and firing at its exposed body
- **THEN** the hunter falls and turns without disappearing into the box, snapping across it or remaining pinned against it
- **AND** killing it clears the cover group and Giles can finish the bypass without waiting for a stuck enemy to be removed
