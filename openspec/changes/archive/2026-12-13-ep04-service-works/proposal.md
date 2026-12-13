# Proposal

## Why

Jay reaches a largely uniform service loop after Laundry. The approved G1–G3 views make Priya’s possible shortcuts visible, give him cover and a choice of paths in the machinery hall, then frame his first look into Station Operations.

## What Changes

- Split U13 into distinct service lanes with glazed dividers, route markings and a card reader that signals the shortcut opened by Priya.
- Replace the small equipment cluster in U14 with tall water separators, a traveling hoist and walkable grating crossovers. Keep the three door approaches and space to circle the machinery.
- Dress U15 as a tight, quiet pressure lock with gauges, an intercom and a clear view through the open east door into U16.
- Keep the campaign and standalone prototype on the same passable deck, preserving their anchors, checkpoint entrances, pickups and door positions.

## Capabilities

### New Capabilities

- `upper-service-works` — How players read and traverse the Episode 04 service junction, machinery hall and Operations Lock during the pursuit.

### Modified Capabilities

None in this area change. The campaign integration owns the change from resetting a breaker to Priya using her card and reconciliation with the earlier plain-room prototype description.

## Impact

Affects only U13–U15 in `src/data/episodes/ep04/levels/upper_deck/rooms/`, Episode 04 kit files `upperHunt.ts` and `upperWorks.ts`, and a focused route test. Integration registers `UPPER_WORKS_PIECES` and controls access. No shared kit, door data, new asset dependencies, controller, dialogue, save or progression changes here.
