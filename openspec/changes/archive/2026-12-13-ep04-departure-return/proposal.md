# Proposal

## Why

Episode 2 ends with Katie taking Jay back to Departure in Car B. Episode 4 currently starts beyond the locked door, missing the chance to recognise the platform and see how Katie gets them upstairs.

## What Changes

- Start playable Episode 4 after the Anvil cold open inside Car B at its final stop in an Episode 4 copy of the Departure Boarding Bay.
- Recreate the approved R1 and R2 views with a walkable threshold, the familiar platform, a crossing ahead of the route to the east windows and a working Level 3 pressure door.
- Have Katie lead Jay off the coach and use her own access. Hand the same pair to the existing Upper Deck opening in U01.
- Keep the return out of later checkpoints and direct jumps. Leave Episodes 1 and 2 intact.

## Capabilities

### New Capabilities

- `upper-deck-departure` covers the playable return to Departure, Katie's access and the transition to Upper Deck Access.

### Modified Capabilities

## Impact

The change owns `UR15a`, its entrance and checkpoint data, the connecting door in `upper_deck`, Episode 4 departure kit and controller modules, and focused tests. The opening integration supplies Katie, checkpoint dispatch and jump handling. The U01 owner clears the south threshold. Shared transit pieces supply the rail and coach mechanics. No new dependency or change to the earlier episodes is required.
