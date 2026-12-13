# Design

## Context

The standalone fight uses fixed inside and outside points in `src/world/setpieces/priyaArmFight.ts`. The campaign also uses those doors, its own retreat and spawn points, named lights and three checkpoints. The map gives U13 a four-metre-wide loop, U14 a 12 m square floor with 5 m headroom and U15 a single 4 m cell. The reference views are [G1](../../../../docs/concepts/ep04/upper-deck/G1.png), [G2](../../../../docs/concepts/ep04/upper-deck/G2.png) and [G3](../../../../docs/concepts/ep04/upper-deck/G3.png).

The archived prototype's current `priya-arm-fight` spec still describes plain rooms and a debug-only episode. The active `ep04-upper-deck-release` already changes availability. The `ep04-priya-hunt` draft still requires a breaker. Integration must reconcile those descriptions with the approved art, campaign and shortcut before archive. This delta owns the environment and keeps the prototype playable.

## Goals / Non-Goals

**Goals**

- Give Jay readable choices both on the way in and during the return chase. Match the silhouettes, lighting and sightlines of the three views at first-person scale.
- Keep deck 2, room IDs, door sockets, existing anchors including `ud_breaker_panel`, checkpoints and reachable supplies. Retain current room display names for objective and sign compatibility unless coordinated centrally.

**Non-Goals**

- Adding a door, moving U16, changing the encounter, inventing a card interaction, or touching shared assets, `upperIndustry.ts` or the episode registry.

## Decisions

1. **Keep the physical connections.** Build an internal glazed spine along a straight stretch of U13 with open ends, opposing walkable paths and space to merge before the corner. Keep solid slim collision under the glass. The fork leads toward a real door opened by the encounter. An extra inter-room portal would complicate visibility, door ownership and prototype routes. Lay out the lamp, faint wet prints and diverging painted lines so Jay can identify the shorter way across the glazing.
2. **Follow the encounter's access state.** Replace the U13 breaker model with a slot reader and green authorization lamp at the shortcut approach. Follow `door:state` for `D_U13_U15` so the two lamps agree with the lock, including when unlocked leaves close automatically. The campaign retains the old breaker flag for saves but always sends false for it on `upper:power`. Only the lift reader needs that event. The controller owns the door and restores state.
3. **Keep combat on the established deck.** Stagger tall, flanged pressure drums off the approaches inside U14. Give drums collision and leave paths around both sides. Use flush grating over suggested pump trenches, short side rails and an overhead trolley, hook and beam within the ceiling. Full elevated paths or deep pits would compromise the existing encounter coordinates. Layer cool overhead pools over amber light beneath the vessels. Keep `ud_u14_b` and `ud_u13_north` / `ud_u13_south` addressable.
4. **Frame the real destination.** Replace the U15 `ops_lock_interior` placement with a fitted surround, amber dome, handrails, analogue gauges and a handset, leaving its original definition untouched. Build up depth along the side walls and overhead to keep both door openings clear. Looking east from the checkpoint shows the live U16 interior through its existing door. A painted backdrop would break when the player moves.
5. **Bound the new kit to Episode 04.** Use `PieceBuilder`, merged static geometry, existing material helpers and local canvas marks. Export `UPPER_WORKS_PIECES` from `src/world/kit/upperWorks.ts` for registration by integration. Keep the powered units in `UPPER_HUNT_PIECES`. Bind room light slots to actual fixtures. No extra runtime controller or external models are needed.

## Risks / Trade-offs

- A divider could block a return route or catch the pursuer at a corner → check clearance and pathfinding between actual encounter points with alternative doors shut. Keep the west, east and north approach points clear on both sides.
- The 5 m ceiling compresses the machinery view → use the nearest vessel to frame a second one in depth and silhouette the hook between them. Review from the west entrance and north exit.
- Glare or opaque kick panels could conceal the other lane → compare both walking directions at eye level. Keep the glass inside U13 and the field of view clear above the sill.
- Room and script changes can land at different times → coordinate the reader signal, door and registration before the combined playtest. Keep all saved state in the existing campaign layer.
