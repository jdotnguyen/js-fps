# Proposal

## Why

Jay can head straight from the Laundry bulkhead to the service door along the ends of the rails. The approved [F1](../../../../docs/concepts/ep04/upper-deck/F1.png) and [F2](../../../../docs/concepts/ep04/upper-deck/F2.png) views give him two reasons to look between the rows on the way across, first a glimpse of shoes and then a silhouette made of linen.

## What Changes

- Refine U12’s cool wash aisle around the existing shoes reveal, with a curved conveyor, navy coveralls, wet reflections and heavy porthole machines framing the amber exit.
- Extend U12 west into a walkable linen store with two paths around wheeled cages, an interrupted sewing repair and a false silhouette that resolves as Jay moves.
- Carry the linen staging into the crossing from the bulkhead so the route to the existing service door passes both kinds of cover. Keep the split, checkpoint, intercom handoff and pursuit under their existing controllers.

## Capabilities

### New Capabilities

- `upper-deck-laundry` — The connected wash and linen aisles, their sightlines and the walkable crossing to the service threshold in Episode 04.

### Modified Capabilities

None.

## Impact

Limit implementation to `src/data/episodes/ep04/levels/upper_deck/rooms/U12.json`, `src/world/kit/upperLaundry.ts` and a dedicated clearance test. The existing Episode 04 kit export carries the additions. No new room or door IDs, controller changes, new assets, shared registration, dialogue or save changes. The episode coordinator owns the private browser review.
