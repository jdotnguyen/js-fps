# Design

## Context

The approved views are [A1](../../../../docs/concepts/ep04/upper-deck/A1.png), [A2](../../../../docs/concepts/ep04/upper-deck/A2.png) and [A3](../../../../docs/concepts/ep04/upper-deck/A3.png). The existing `ep04-muster-security` and `ep04-upper-deck-release` changes own story progression. The map describes U03 as 5 m high. The approved double-height view supersedes that dimension while retaining the 16 m square footprint, deck and door sockets.

## Goals / Non-Goals

Keep the three views continuous at player height, including on the return walk. Keep the controller, door logic, save state, U04/U05 dressing and shared pieces outside this change. The paintings guide the three-dimensional build. They are never loaded into the level.

## Decisions

### D1. Make the north seam the open pressure frame

Remove the `upper_faux_door` in U01. Arrival owns the door between `13,7,s` and UR15a at `13,8,n`. Let the shell cut that edge from the real door declaration. A second open edge there would conceal a missing door during integration. Keep the open U01/U02 seam and reciprocal visibility. Fit the fixed open leaf, porthole, wheel and pressure frame around that north seam, clear of the walking line. A railed bank of blue pump casings and gauges beside the grating gives A1 depth without cutting a new lower deck. Place a bench, boots and slicker against the far wall beyond it.

### D2. Keep the climb in its existing envelope

The stair ascends east from x=54 to 62 at z=24, reaching y=4 at the top landing. Keep the 3.36 m width, 22 risers and upper landing. Use two aligned half flights with a short level section, using standard stair and landing solids with matching navigation where possible. Avoid a cosmetic flat platform across rising collision. Align cream balusters, oak rails, brass edges and dark treads to the actual step profile. Set amber wired glazing on the north side and a cool left turn at `D_U02_U03`. Retain the soffit closing the height step at the open seam. The stair must leave Katie’s approach to (63.3, 23.25) unobstructed.

### D3. Raise the ceiling within the existing room

Take U03 to 8 m above its deck at y=4. Build cream structural ribs and a shallow, enclosed glazed watch corridor along the north wall above the Operations door. Recess furniture and lamp pools behind its panes so they shift against the glazing when the player moves. An extra playable room would require new navigation and portal handling. Suspend a deep split-flap roster and analogue clock from the beams. Use a single deterministic face texture for small tiles, with modelled frame, hangers, thickness and reverse. Keep lighting slots `ud_muster_a` and `ud_muster_b` effective at deck level through the controller’s light change. Check the raised shell over all three doors for gaps.

### D4. Compose around the actors and actual exits

Group slatted seats and tagged luggage west of the aisle and put numbered cubbies, folded orange jackets, loose straps and a lamp-lit checklist on the east. Give furnishings simple solids, keep tall counters out of the combat lane and leave a continuous 1.2 m clear route. Curve a flush queue stripe toward `D_U03_U04`. Preserve `D_U16_U03` and its approach. A3 shows an open doorway and three visible figures. The playable reveal retains the scripted Security lock and all four watch positions. Leave actor state and the decision to show the watch to the controller. Remove redundant scenic blood pools.

Keep the standard data-driven door panels for `station-signage`. Place the bronze numbers, directional arrow, timber and warm practical lights around those panels to carry the reference styling without replacing the map labels. Use the existing `UPPER_OPENING_PIECES` export in `src/world/kit/upperOpening.ts`, retaining the vault and its helper unchanged. Group repeated static parts by material and use existing episode helpers for canvas details. No new frame loop or runtime imports from other episodes.

## Risks / Trade-offs

- Furniture could obstruct the scripted rise or Katie’s sightline → keep clear space around Katie at (62.45, 18.55) and the watch at (61.45, 19.64), (69.6, 14.4), (62, 11.25) and (65.9, 9). Exercise actual collision and navigation, then check poses in the coordinated playtest.
- A tall ceiling can leave the floor dim or wash out the reveal → aim the existing light budget at the aisle and counter, then compare the lit and dimmed states at `ud_start`.
- Independent arrival and opening work can change the entry marks → check the integrated south seam and latest controller positions before sign-off. Keep doors and markers under their existing owners.

## Migration Plan

Land the three rooms and their local kit together with the arrival connection. No save conversion is required. A rollback restores the earlier room dressing and matching kit definitions while leaving the south edge clear if the arrival door is present.
