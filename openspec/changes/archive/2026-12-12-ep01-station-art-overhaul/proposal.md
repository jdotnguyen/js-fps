# Proposal

## Why

Episode 1’s five paintings set the visual target for four playable locations. From the first arrival to the rescue, the player should recognise each place by its architecture, light and daily routines, even when looking away from the view in the painting.

## What Changes

Rebuild the visual identity of each location throughout the space. Replace existing geometry and furnishings wherever their proportions or finish work against the painting. Include walls, floor, ceiling, openings, fixtures, furniture, materials, lighting and the details people leave behind.

- **Docking Ring and arrivals** — Use [Arrivals](../../../../public/assets/episodes/ep01/concept-art/arrivals.png) for the layout and [First Light](../../../../public/assets/episodes/ep01/concept-art/docking-ring.png) for the ocean and lamps. Rebuild the pressure-window wall, berth, airlock, security booth, queue, overhead services and floor. Jay should see how the passengers reach him from the Halcyon.
- **Commons** — Build the room around [The Window Seat](../../../../public/assets/episodes/ep01/concept-art/commons.png). Warm simulated daylight reaches beyond the upholstered booth, across the breakfast tables to a working steel servery and a planted lounge.
- **Observation Gallery and Lab B** — In [The Blinds Are Up](../../../../public/assets/episodes/ep01/concept-art/observation-gallery.png), a furnished lounge and a working laboratory share a wall of glass. Rebuild both interiors so Voss stands out against the cool lab from the warm gallery.
- **Security and Medical Bay** — Use [I’ll Drink It Cold](../../../../public/assets/episodes/ep01/concept-art/medical-bay.png) to rebuild the view from Security and the ward beyond. A continuous run of curtained beds, the nurses’ work area and the route to Surgery frame Priya and the coffee she left behind.

**Review the Docking Ring first.** Compare the paintings, original game and rebuilt game side by side at player height. Review the moving arrival and the rest of the room with the user. Resolve differences together before starting the other three locations. Carry the agreed standard into each subsequent comparison.

The target is a close match in composition, scale, materials, lighting and atmosphere in real-time play. Document where the playable scene departs from the painting and why. An exact pixel match is outside scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dock-checkpoint` — Establish the industrial passenger terminal throughout the checkpoint and show the route from berth to desk.
- `intro-sequence` — Coordinate the transfer with docking and establish the full breakfast hall around the promised window seat.
- `gallery-drop` — Establish distinct lounge and laboratory interiors while keeping Voss visible on the approach.
- `security-medbay` — Establish the security post and working ward while preserving the rescue and attack sightlines.

## Impact

The scope is Episode 1’s `slice01` rooms R01/R01a, R02, R03/R04 and R07/R08. Keep dialogue, story timing, actor routes, interactions, checkpoint behaviour, saves and player control intact. Use room-specific kit pieces, materials and custom models as needed. Shared defaults stay intact. No asset downloads are required to start.

The five paintings remain in **Concept Art → Thalassa Deep** independently of the gameplay work. The earlier gameplay experiment is set aside and does not count toward completion.
