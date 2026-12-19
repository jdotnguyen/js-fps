# bullet-impacts Specification

## Purpose

Make firearm hits identify the physical surface the player struck, including sealed windows and their frames.

## Requirements

### Requirement: Impacts reflect the struck material

A firearm round striking a solid SHALL produce localized feedback for its material on the struck face. The response SHALL preserve the shot's existing blocking, damage and penetration rules. Unsupported materials SHALL retain a safe default.

#### Scenario: Glazing beside steel
- **WHEN** firing at the clear pane, handrail and surrounding frame in the `ud_rail` and `ud_lift` browser checks
- **THEN** sealed glass stops the shot with a sharp thunk, a localized fracture and small glass particles
- **AND** steel produces sparks, a metallic ring and a strike mark without cracking the pane

#### Scenario: Different opaque surfaces
- **WHEN** shooting exposed concrete and wooden fittings during the `ud_lock` and `ud_quarters` browser checks
- **THEN** concrete sheds dust and chips around a small crater and wood produces splinters and a dull impact

#### Scenario: Existing protected glass
- **WHEN** shooting the Medbay partition in the `r08_attack` browser check
- **THEN** its existing chip, sparks, impact sound and story response remain intact without doubled effects

#### Scenario: One hit on a boundary
- **WHEN** a shot encounters a frame beside glass or hits a body or water before the wall
- **THEN** feedback follows the actual hits in order, without a false glass event from proximity or an effect behind an impenetrable obstacle

#### Scenario: Repeated fire and teardown
- **WHEN** repeated shotgun blasts strike the same surface and the session ends
- **THEN** simultaneous sounds, marks and particles remain bounded and the next session inherits none of them
