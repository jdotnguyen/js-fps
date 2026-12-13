# Design

## Context

U12 occupies deck 1, cells x 4–7 and z −6 to −4. The south bulkhead enters at x 20 m. The checkpoint sits just inside it at (20, 4, −15.2). The F1 review starts farther east at `ud_laundry_view`. The transverse row conceals `ud_laundry_priya` directly north of that view. The hunt controller drives `ud_u12_far_lamp`, the figure and the east door. The existing Upper Deck test checks navigation through the level, but navigation can ignore the player-only blockers on clothes.

## Goals / Non-Goals

- Preserve the F1 review angle and make F2 readable on foot from within the same room. Let the player choose a path through the store without losing sight of the way back to the wash aisle.
- Keep game progression, adjacent geometry, signage rules and kit registration compatible. Exclude new NPCs, physical cart simulation, asset imports and interactive repairs.

## Decisions

### D1. Extend to the west and cross between the rows

Add deck 1 cells (2, −5), (3, −5), (2, −4) and (3, −4) to U12’s layout. This gives the linen store an 8 × 8 m floor with a wide shared edge. Extending north would expose the back of Priya’s row and remove the support wall for the far lamp. Keep the north wall and both door cells untouched.

Carry the store forward to the west side of the checkpoint lane with loaded cages. Turn the player into the room with a visible end to the southern shortcut, clear of the checkpoint and door jambs. Break the interior ranks for an eastbound crossing between linen and hanging clothes. Leave two ways around the store island, a line east from the mending bench toward the service approach and a clear turn into the right wash aisle. Keep the player free to continue without inspecting the bench. Use a room-local `ud_linen_view` anchor for review and clearance checks. No jump or controller hook is required.

### D2. Keep the two reveals independent

Keep the transverse curtain’s uninterrupted section, shoe light, rail sway and actor clearances. Detail the near track with rollers and a return bend above head height, vary fabric edges and reflective bands, and give the portholes tangible rims, latches and gauges. Align the wet floor and drain with the cool lamp. Use small amber practicals to pick out the pressure frame and U12 plate. A duplicate shoe prop would survive the controller clearing Priya.

In the store, overlap a rolled dark textile and hanging jacket across the gap between staggered mesh carts. Build the illusion in depth so a sidestep separates the objects. Frame the near right with a sewing machine, thread, pressed linen and a shaded task lamp. Keep the deck drier here. Use cream and petrol finishes, bronze bay numbers and a departmental “SERVICE WORKS” marking on the store’s internal open frame. Reserve formal door signage for the data-driven destination under `station-signage`. The current map gives U13 the name “Service Corridors” in “Upper Deck”. Confirm the current labels during integration.

### D3. Build and test within the episode kit

Extend `UPPER_LAUNDRY_PIECES` in `upperLaundry.ts`. The existing `upperIndustry.ts` export picks up the pieces. Batch static wirework, folds and hardware by material and keep motion limited to selected garments. Keep existing lamp bindings stable when adding local task lighting. Use simple fixed footprint colliders on solid furniture and player-only blockers on occupied lengths of cloth. Split those bounds at real openings.

In `src/world/upperLaundryStores.test.ts`, read the level through `readLevel` and exercise built player collision on the U12 floor, including cloth. Check a connected 1.2 m clear route through furnishings between the checkpoint, linen view, wash view and service approach, then check player passage through the opened threshold. Derive the approach from the door. Limit the search to the room so paths through other areas cannot satisfy it. Build once and dispose. Leave composition and the two visual tricks to the coordinated browser checks.

## Risks / Trade-offs

- An aisle cut may expose Priya early or make the rails feel disconnected → keep the transverse rank intact, bridge aisle gaps overhead and review from the checkpoint and F1 on Low and High.
- Warm light can flatten the shoe contrast → aim the task pool into the bench and inspect the far lamp during the handoff.
- A prop can fit visually while its bounds obstruct the crossing → check player collision, then walk both routes in the browser. Keep the existing west lure position at (16, 5.55, −22) clear.
