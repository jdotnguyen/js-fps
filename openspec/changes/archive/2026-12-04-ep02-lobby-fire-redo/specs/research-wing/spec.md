# Spec Delta

## ADDED Requirements

### Requirement: The security lobby is a screening point
The security lobby (`W1`) SHALL read as the wing's screening point: a security desk with its console, screens and sign
on the north wall; staff gates and a walk-through metal detector on the way from the decontamination door (`D_W0_W1`)
toward the spine; and a waiting area in the south half (sofa, bench, plant, low table, bin, notice board, vending
machine). A walking route SHALL stay clear from `D_W0_W1` through the gates to the fire door (`D_W1_W2`).

#### Scenario: Before the fire
- **WHEN** the lobby door stands open after the breach and Josh looks into the lobby from the spine
- **THEN** he sees an intact screening lobby: the desk and its console, the gates and metal detector, and the waiting
  area's furniture

#### Scenario: The route through the lobby
- **WHEN** Jay walks from the fire door to the decontamination door in Jay's act
- **THEN** he passes the gates without climbing over furniture or squeezing between props

#### Scenario: The waiting area in both views
- **WHEN** the player looks into the lobby through the fire door's window or through the service corridor's glass
  partition
- **THEN** the waiting area's furniture is in view

## MODIFIED Requirements

### Requirement: The lobby fire behind the fire door
The lobby door SHALL be a fire door: a bulkhead with a wire-glass window. When Josh walks north along the wide trail
toward it, a fire SHALL break out in the lobby, his movement locked and his view turned to the door, and the door SHALL
drop shut and seal. The fire SHALL start at the security desk and burn on the lobby's furniture (the waiting area's
sofa, bench and bin, and the desk), never on bare floor. Smoke SHALL fill the lobby from the ceiling down over about
twenty seconds after the fire starts, until the lobby above head height is lost in dark smoke lit orange and flickering
from the fires below. The fire SHALL be seen through the window and through the service corridor's glass partition:
flames low down, smoke and a flickering orange light, with a muffled roar of fire. The PA SHALL report the fire and the
sealed fire doors in TAG's passive voice, Josh SHALL say freight is the way, and the flag `wing_fire` SHALL be set.

#### Scenario: Following the wide trail
- **WHEN** Josh walks north up the spine past the vault doors after the breach
- **THEN** flames burst up in the lobby, the fire door drops and seals, and through its glass the lobby burns

#### Scenario: The smoke builds
- **WHEN** Josh keeps watching through the fire door's window after it seals
- **THEN** the lobby is clear at first but for the flames, and over about twenty seconds dark smoke banks down from the
  ceiling until the far wall is lost above head height

#### Scenario: From the service corridor during Heins's call
- **WHEN** Josh looks from `W7` or the service corridor through the glass partition into the lobby
- **THEN** the lobby is packed with dark smoke, the waiting area's furniture burns low down through a haze, and the
  smoke flickers orange over the fires

### Requirement: The breach survives a load
Loading a save taken during or after the breach SHALL put the wing back as it was then: the sirens turning and red
lights; the guards gone; once Josh has hidden, Neil gone and the Stalker Vault's door forced; once the trails are there,
the Specimen Vault's door forced and, before the fire, the lobby door open and the lobby clear of smoke; after the fire,
the fire door sealed with the lobby burning behind it, its smoke at full density at once with no build-up, and the
freight door unlocked.

#### Scenario: Loading at the trails
- **WHEN** the save taken when the office door unlocked is loaded from the title
- **THEN** the sirens turn, both trails are there, the lobby door stands open, and walking north starts the fire

#### Scenario: Loading after the fire
- **WHEN** the save taken after the fire is loaded from the title
- **THEN** the fire door is sealed with the fire behind its glass and the freight door opens
- **AND** the lobby is already full of smoke the moment play starts

### Requirement: The burnt lobby in Jay's act
In Jay's act the security lobby SHALL be burnt out: no flames; its furniture charred black where it burned (the waiting
area's sofa, bench, table and bin, the desk and its console, the vending machine), its screens and signs dead; soot on its
floor and walls; smoke rising thinly from smouldering heaps to the ceiling and a thin haze hanging under it; a low brown
failing light. The fire door into the spine SHALL be jammed about three quarters open, so Jay can walk under its leaf
into the spine.

#### Scenario: Through the fire door
- **WHEN** Jay crosses the lobby to the fire door
- **THEN** its leaf hangs jammed above head height and he walks under it into the spine

#### Scenario: Burnt furniture
- **WHEN** Jay walks into the lobby in Jay's act
- **THEN** the furniture that burned is charred black in the same places it stood, the desk's screens are dead, and a
  thin haze hangs under the ceiling

### Requirement: Sector Comms Post off the service corridor
The wing SHALL have a Sector Comms Post (`W7`, cells `16,13` and `17,13`) opening west off the service corridor (`W6`, door `D_W6_W7` at `18,13,w`), south of `R16c` and north of freight storage. Its west wall SHALL hold a script-locked perimeter security door (`D_W7_perim`) into a sealed stub (`W7a`, cell `15,13`), and the room SHALL hold a rail-comms desk and dark `R16` camera monitors. A wall of surveillance screens SHALL hang over the rail-comms desk, showing the wing's cameras with the `R16` cameras on static.

#### Scenario: Entering from the service corridor
- **WHEN** the player walks west through `D_W6_W7` from `W6`
- **THEN** they enter `W7` with the rail-comms desk, dark `R16` monitors, and `D_W7_perim` on the west wall

#### Scenario: The perimeter door stays shut to the player
- **WHEN** Josh or Jay tries `D_W7_perim`
- **THEN** it stays locked and refuses them

#### Scenario: Screens over Heins's desk
- **WHEN** Heins works the rail-comms desk and Josh looks at her
- **THEN** a bank of surveillance screens hangs on the wall above the desk, clear of the wall clock and the beacon,
  showing wing camera views labelled by place, its `R16` tiles on static
