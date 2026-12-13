# Design

## Context

The 20 × 20 × 7 m U16 shell is centred at [68, 4, -4]. The lock enters in the northwest. The existing `ops_observation_galleries` piece has a slab 3.24 m above the low floor, continuous window solids and no stairs. The terrace is 0.54 m above the low floor. The campaign and the art jump stage Priya in different places.

## Goals / Non-Goals

**Goals**

- Match `docs/concepts/ep04/upper-deck/H1.png` from the centre aisle and `H2.png` looking east from the south office, at normal standing eye height.
- Allow continuous movement between the lower and upper spaces with safe headroom, visible entrances and a usable return path.

**Non-Goals**

- No changes to the grid, door graph, encounter, interactions, shared movement, renderer, registration or story. Office furniture is static. No image planes substituting for rooms.

## Decisions

### D1. Preserve both approaches

Keep the northwest lock and its diagonal view. Moving the main door to centre H1 would break U15. Use `ud_operations_view` for the centred composition. Keep `ud_operations_threshold`, `ud_operations_priya` and `ud_duty_reader`. Protect the campaign eye frame from the lock crossing at x = 59.3 toward Priya at [63, 4.54, -8.3], including the space above her feet. Preserve the reader prop at [72.88, 4, -4] and its interaction point [72.75, 5.1, -4].

### D2. Elevate real offices over the existing lanes

Keep the raised side decks within the U16 shell. Lowering them to match the short steps in H1 would consume the lower walking lanes. Use the open west terrace for paired flights toward the north and south decks, keeping landings clear of the lock and the view to Priya. Fit the decks around the stair openings and east board, with overhead clearance above the existing terrace and door approaches.

Generate treads, deck edges, rails, window bays, returns and open porthole doorways with their own corresponding solids in `upperGallery.ts`. Use one layout for mesh and collision. Keep risers within the 0.35 m walking limit, allow standing height throughout, and aim for 1.2 m clear routes. Leave the lower floor free under the elevated slab. Split window collision around real openings. Keep guardrails continuous except at stairs. Verify both ways with actual movement, since a navigation query can snap between overlapping floors.

### D3. Build depth at two scales

Use `upperOperations.ts` for finished console fronts and backs, curved walnut edges, enamel instrument panels, green traces, analogue dials and the contrast between the cool four-clock habitat section and warm duty desk. Preserve the gaps between arcs and the low-floor circulation radius. Use `upperWatch.ts` for reusable desk finishes and personal details. Compose H2 around a warm lamp, shift log, striped mug, glasses and folded paper boat near the south window. Vary the other workspaces. Keep office interiors legible through real glass, raised blinds and slim frames from either side.

Keep the existing pendant and wall slot order and IDs including `ud_ops_pendant_nw` and `ud_ops_board_s` for scripted changes. The first H2 capture showed that static emissive trim left the desk and walkway dark. Give one ceiling fixture per office a short warm pool without extra shadow lights or shafts. Keep `operationsGallery` in `UPPER_OPERATIONS_PIECES` under its current id.

## Risks / Trade-offs

- Stair approach overlaps the lock or eye shot → check the campaign frame in `ud_lock` and keep the lower flights clear of the diagonal.
- A path crosses the slab or a chair blocks the return → exercise the standing capsule from the terrace into each office and back, retain the existing aisle and exit checks, then walk both routes in `ud_operations`.
- A gallery becomes unreachable to pursuers or strands a card → check connected floor routes and verify the encounter, recovery and reader during the coordinated `ud_lock` playtest.
- Bright windows obscure the board or clip the ceiling rig → compare both approved views with post processing on and off, including from the far side of the glass.
