# Design

## Context

The arm fight owns a standalone route. The campaign already disables it through the visit event. The episode session hands over after Katie's last line.

## Goals / Non-Goals

Jay has to read which doors and lamps still work, make room to reset a breaker and reach the lock before Priya catches up. Escaping with the card requires facing her last form. The creature models, combat simulation and walkthrough prototype stay independent of campaign timing.

## Decisions

1. Make the service ring a choice. The north wall control faces the Plant Room exit. A player who clears space first can use the hold immediately. A player being followed can lead Priya round the tank, or take a different door.
2. Keep the first two forms mobile on the existing navmesh. Give the arm a delayed entry, a moment of hesitation and a retreat. The chest keeps chasing after Mina's call. The head commits to a charge. Use actual enemy damage for progression, with a finite health pool for the last body.
3. Give the player an unobstructed look at the eye before the last charge. Play the transformations at the existing actor position, with sound and blood. Keep the call on one speech channel and wait for completed lines.
4. Use campaign flags for milestones. Rebuild the current encounter from a safe checkpoint on restart. Once the final enemy falls, save a reachable pickup position separately from its model.
5. Keep the existing combat lanes. A slow backlit extractor marks the Plant Room's south wall, with the amber breaker lamp across from it. Floor arrows lead east and south through the service ring. The lock and plant entries carry the station's own door signs.

## Risks / Trade-offs

A service door or an unloaded body could delay the pursuit. Keep door states explicit and retry pending spawns. The control in Operations sits on the aisle side of the desk so Jay can reach it without crossing the counter.
