# upper-deck-laundry Specification

## Purpose

Defines how Jay crosses Laundry on the Upper Deck and distinguishes the hidden figure in the wash aisle from an innocent shape among the linen cages.

## Requirements

### Requirement: A wash aisle with a concealed figure

The wash aisle SHALL frame the existing glimpse of Priya between ranks of low hanging navy work clothes and porthole machines. The player SHALL be able to distinguish the feet from the empty cuffs by light and depth alone.

#### Scenario: Follow the wet floor at ud_laundry
- **WHEN** the reviewer looks down the aisle at `ud_laundry` and sweeps the flashlight across the runoff
- **THEN** the cool reflection leads toward a sliver of planted shoes under the transverse rail while the rest of the figure stays concealed
- **AND** moving sideways separates the near hanging sleeves from the far row and brings the amber service threshold into view on the right

### Requirement: A second look inside linen stores

The linen store SHALL offer two walkable approaches around the loaded cages. A person-like shape glimpsed between them SHALL resolve into ordinary laundry when viewed from another angle.

#### Scenario: Circle the cages at ud_laundry
- **WHEN** the reviewer walks west from the wash aisle at `ud_laundry` and circles the linen island by both passages
- **THEN** the wire cages alternately hide and reveal folded cloth and a draped garment beside a lamp-lit sewing bench
- **AND** looking back reveals a continuous route toward the service door without another encounter or interaction

### Requirement: A connected crossing through Laundry

Jay SHALL be able to walk from the Laundry checkpoint past the linen cages and hanging coveralls to the original service door with a clear path at least 1.2 m wide through the furnishings. The linen store SHALL remain part of Laundry and offer no bypass into the service corridors.

#### Scenario: Check the crossing with player collision
- **WHEN** the level is checked from the Laundry checkpoint with both solid furnishings and player-only obstructions enabled
- **THEN** the linen store, wash aisle review position and inside approach to the service door are connected by clear floor within Laundry
- **AND** opening the service door allows passage into the service corridors

#### Scenario: Cross after the split at ud_release
- **WHEN** the reviewer enters Laundry from `ud_release`, lets the bulkhead drop and follows the route after the intercom guidance
- **THEN** the approach passes linen and hanging clothes before the service threshold, Katie stays behind and the existing service door admits Jay
- **AND** restarting at the Laundry checkpoint leaves the same crossing usable with the bulkhead shut
