# upper-hunt Specification

## Purpose

Drive the Episode 4 campaign pursuit from Laundry through the recovery of lift power in Station Operations.

## Requirements

### Requirement: The card survives the fight
The drop SHALL survive reload until collected. Jay SHALL use the card to reach Operations and restore lift power once.

#### Scenario: Survive
- **WHEN** Jay waits at ud_laundry in the browser
- **THEN** Priya attacks, defeat ends her appearances, Okafor reacts and the card enables the service route without another fight with Priya

### Requirement: One live encounter in Laundry

Laundry SHALL contain the only live campaign confrontation with Priya. Jay SHALL be able to interrupt her immediately. Hesitation or approaching too closely SHALL provoke a lunge. The arm-fight prototype SHALL remain isolated.

#### Scenario: Listen among the uniforms
- **WHEN** Jay waits for Priya at `ud_laundry` in the browser
- **THEN** one human memory about coffee echoes from her position through the dryer aisle, Jay expresses remorse, the twisted music remains and she lunges if he hesitates
- **AND** no second human fragment or competing intercom masks the exchange

#### Scenario: Take the initiative
- **WHEN** Jay fires before her line finishes at `ud_laundry` in the browser
- **THEN** damage registers, speech breaks off, she reacts immediately and machinery continues around her

### Requirement: Priya passes through all three forms

The bladed arm, ruptured chest and mutated head SHALL appear in order, in place, on one continuous opponent. Each form SHALL have distinct movement, audible transformation and attack behaviour. Her human head can be destroyed early. Her final skull under her own hair MUST be destroyed to defeat her.

#### Scenario: Witness the changes
- **WHEN** fighting through all stages from `ud_laundry` in the browser
- **THEN** her recognizable approach gives way to splitting ribs, wet internal pressure, bone cracks and increasingly erratic attacks
- **AND** the last human eye clouds if present, the mutated head emerges under her hair with a grotesque roar and the final close assault exposes a readable head target

#### Scenario: Early decapitation
- **WHEN** a hit destroys the human head during the first form
- **THEN** the wound advances the encounter through the chest stage without restoring the human face, ending the fight or dropping the card
- **AND** the transformed head requires a subsequent damaging shot after it emerges

#### Scenario: Remove her weapon
- **WHEN** Jay severs the claw before or during a blade strike
- **THEN** the strike cannot inflict blade damage afterward, the missing limb persists across every later form and she retains a viable alternative attack

### Requirement: Each shot has one outcome across stages

A trigger discharge SHALL advance at most one stage regardless of pellet count, damage, aim or hit regions. On Story, even point-blank shotgun fire SHALL require at least three effective blasts to defeat Priya. A stock Episode 4 start and a carried loadout SHALL both have a viable finish.

#### Scenario: Maximum damage
- **WHEN** the first two shotgun discharges connect at full strength on Story, including mixed head and body hits
- **THEN** Priya remains alive, no pellets carry into a newly revealed stage and no card appears
- **AND** torso or limb damage alone cannot bypass the final skull

#### Scenario: No shotgun
- **WHEN** playing `ud_laundry` in the browser with only the standard pistol and rifle, including a low-ammunition approach
- **THEN** Jay can recognize the final target and finish with available supplies, including after losing the blade as a target

### Requirement: A saved transformation preserves the fight

A manual save during the fight SHALL restore one opponent at the earned stage with accumulated damage and severed parts preserved. Only final defeat SHALL enable a single reachable card and Okafor’s reaction. Subsequent saves SHALL retain earned progress without a second fight.

#### Scenario: Restore across a transition
- **WHEN** saving during a change or after severing the claw and loading again
- **THEN** there is one valid target, no healed limb, no duplicate advancement and no premature reward

#### Scenario: Finish by the racks
- **WHEN** the final skull is destroyed beside impassable clothes and a save is restored before or after pickup
- **THEN** an uncollected card remains reachable once, or a collected card stays held, and no later appearance of Priya is required

#### Scenario: Resume earlier releases
- **WHEN** a legacy save records an existing defeat, drop, collected card or progress beyond Laundry
- **THEN** Jay can continue from that progress without a repeated encounter or duplicate card
