# upper-deck-opening Specification

## Purpose

Give Episode 4 a playable first encounter and a reason to search beyond the Security Room.

## Requirements

### Requirement: The muster blocks the route

Jay SHALL enter on foot from Upper Deck Access with Katie and encounter her fallen team in Muster Hall. The survival warning SHALL wait for the first rise. The route to Security SHALL open after the attackers are down.

#### Scenario: Entering the hall
- **WHEN** Jay enters Muster Hall in a fresh Episode 4 game during the `ud_start` browser check
- **THEN** the fallen guards rise and the way into Security Hall stays locked during the attack

#### Scenario: Returning to the Security checkpoint
- **WHEN** the checkpoint after the fight is restored
- **THEN** the fight stays cleared and Security remains accessible

### Requirement: A search of the safe precedes the locker

Jay SHALL inspect the empty safe and discover the loss of the full-access card. Novak SHALL rise in Security. Katie SHALL withhold fire and damage against him. Jay SHALL have a viable way to finish the fight before collecting the rifles.

#### Scenario: Investigating
- **WHEN** the safe has been inspected and Novak is still active
- **THEN** Katie never shoots or damages him and the locker and way to Crew Quarters remain unavailable

#### Scenario: Danny rises behind Jay
- **WHEN** Jay faces the safe in the `ud_security` browser check
- **THEN** a directional sound, growl and musical accent announce Danny’s movement, and Katie falters with her weapon raised and pleads with Danny
- **AND** she has a moment to recover after Jay kills him before giving the locker instruction

#### Scenario: Leaving Security
- **WHEN** the pair collect the rifles after Novak falls
- **THEN** the way into Crew Quarters opens and the locker cannot grant another loadout
- **AND** Jay keeps his sidearm and Katie carries the second rifle into Crew Quarters

### Requirement: Katie recognizes her watch
The four officers SHALL be individually distinguishable before and after rising. Katie SHALL investigate a colleague before the power dip and react to the loss before moving on.

#### Scenario: Discover the fallen
- **WHEN** Jay follows Katie upstairs in `ud_start`
- **THEN** she calls ahead, checks a colleague, reacts to the rising watch and has room to deliver her last line before leaving

### Requirement: Katie witnesses the watch turning

Katie SHALL call locally from the stairs, kneel within reach of Ellis, check him and recognize her watch before a loud power cut. Near-darkness and audible physical convulsions SHALL precede emergency lighting and the attack.

#### Scenario: A hand on Ellis
- **WHEN** following Katie up the stairs in the `ud_start` browser check
- **THEN** her call precedes entry, her eyes and hand meet Ellis’s body, and a heavy electrical trip and winding-down whine extinguish the hall’s principal lights
- **AND** fingers contract, the shoulder jerks, the chest expands and the spine arches with close joint clicks, muffled fibrous crushing, wet displacement, bone snaps and a strangled breath before the attack
- **AND** the music leaves the first movement audible and emergency light reveals the rising watch while Jay keeps control

### Requirement: The security bodies stay recognizable

The four watch members and Novak SHALL wear Jay’s security uniform with recognizable individual differences. Each SHALL rise from its visible resting position without a pose jump, duplicate or change of identity.

#### Scenario: Watch the floor from the side
- **WHEN** inspecting the watch and Novak through awakening in the `ud_start` and `ud_security` browser checks
- **THEN** the same person moves continuously from the floor through standing, with unchanged personal kit and injuries including Novak’s missing forearm
