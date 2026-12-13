# upper-deck-opening Specification

## Purpose

Give Episode 4 a playable first encounter and a reason to search beyond the Security Room.

## Requirements

### Requirement: The muster blocks the route

Jay SHALL enter on foot from Upper Deck Access with Katie and encounter her fallen team in Muster Hall. The route to Security SHALL open after the attackers are down.

#### Scenario: Entering the hall
- **WHEN** Jay enters Muster Hall in a fresh Episode 4 game
- **THEN** the fallen guards rise and the way into Security Hall stays locked during the attack

#### Scenario: Returning to the Security checkpoint
- **WHEN** the checkpoint after the fight is restored
- **THEN** the fight stays cleared and Security remains accessible

### Requirement: A search of the safe precedes the locker

Jay SHALL be able to inspect the empty safe and discover the loss of the full-access card. Novak SHALL rise in Security before the pair can collect their equipment.

#### Scenario: Investigating
- **WHEN** the safe has been inspected and Novak is still active
- **THEN** the locker and the way to Crew Quarters remain unavailable

#### Scenario: Leaving Security
- **WHEN** the pair collect the rifles after Novak falls
- **THEN** the way into Crew Quarters opens and the locker cannot grant another loadout
