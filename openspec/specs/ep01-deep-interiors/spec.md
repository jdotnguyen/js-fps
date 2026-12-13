# ep01-deep-interiors Specification

## Purpose

Define how the emergency route and lower engineering rooms guide the player through containment, surgery and power restoration in Episode 1.

## Requirements

### Requirement: Emergency and engineering route
Episode 1 SHALL show the decontamination, isolation, supply, surgery and plant functions through period equipment while preserving the existing routes and working controls.

#### Scenario: Crossing the pressure boundary
- **WHEN** the player moves from the junction to the hall
- **THEN** the shower surround and marked bulkhead remain visible under alarm lighting
- **AND** the duct opening and bypass panel remain unobstructed

#### Scenario: The two side rooms
- **WHEN** the side rooms come into view
- **THEN** clean supply storage and a suspended theatre lamp distinguish them without blocking the staged doorway

#### Scenario: Restoring the plant
- **WHEN** the player crosses the flooded tunnel into the pump room and power bay
- **THEN** the tunnel frames, intake pipes and overhead lifting equipment leave the flood sightlines, valve, battery route and console usable
