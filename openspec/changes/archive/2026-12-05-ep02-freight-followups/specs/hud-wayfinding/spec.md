# Spec Delta

## MODIFIED Requirements

### Requirement: In-world objective markers follow the door route
A screen-projected in-world objective marker (icon and distance) SHALL be shown for each active objective that resolves to a target and a target room. When Jay is in the objective's room, the marker SHALL point at the objective's target position. When Jay is in any other room, the marker SHALL point at the door or open passage that starts the shortest route to the target room, however many rooms away it is, choosing the nearest when routes tie. An open passage is a gap between two rooms with no door, such as an open layout edge or a gate opening; it counts as a link in the route like a door. When no route exists, no in-world marker SHALL be shown.

#### Scenario: Objective is two or more rooms away
- **GIVEN** Jay is in R03 and `round_hydro` targets Hydroponics (2+ rooms away)
- **WHEN** the HUD renders
- **THEN** the compass shows the bearing and distance, and the in-world marker sits on `D_R02_R03`, the first door of the route

#### Scenario: Objective is in an adjacent room
- **GIVEN** Jay is in the Commons (R02) and `obj_briefing` targets the Observation Gallery (R03), connected by `D_R02_R03`
- **WHEN** the HUD renders
- **THEN** an in-world marker with distance appears on the connecting door `D_R02_R03`

#### Scenario: Objective is in the player's current room
- **GIVEN** Jay is in Hydroponics (R14) and `round_hydro` targets `anchor:hydro_log`
- **WHEN** the HUD renders
- **THEN** the in-world marker points directly at `anchor:hydro_log` with live distance

#### Scenario: The way on is an open passage
- **GIVEN** Josh is in Freight Storage and the escape objective targets the Port Transfer Vestibule, joined to the hall by the gate's opening with no door
- **WHEN** the HUD renders
- **THEN** the in-world marker sits on the gate opening, not on the door he entered the hall by
