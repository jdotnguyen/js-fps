# Proposal

## Why

The two bunk rooms share so much furniture that the player can miss whose berth they have found. The approved D1–D4 views give each room a recognisable human detail while keeping the return route and the working fixtures legible.

## What Changes

- Stage Jay’s lamp, paperback, photographs, slippers and loosely folded blanket against ranks of curtained bunks and cool television light.
- Give Priya’s unmade lower berth a stripe of simulated daylight, bright socks and a clear view of the medbay snapshot.
- Frame Katie’s single, carefully made bed opposite her lit model bench with the unfinished Halcyon and work list within reach.
- Lead the eye between enamel basins and wet shower curtains to the secured service door. Keep the aisle clear even during the return encounter.
- Carry the cream frames, green lower walls, bronze numbers and checked floors through all four rooms. Keep the real court visible through the existing entrances.

## Capabilities

### New Capabilities

- `upper-deck-cabins` covers the appearance, access and use of the four rooms off the residential court in Episode 4.

### Modified Capabilities

None.

## Impact

Limit implementation to U07, U08, U20 and U09 under `src/data/episodes/ep04/levels/upper_deck/rooms/`, the Episode 4 kit files `upperResidential.ts` and `upperResidentialParts.ts`, and focused tests. Use the approved images in `docs/concepts/ep04/upper-deck/D1.png` through `D4.png` for review only. Preserve the existing crew-quarters and upper-deck changes, shared kit interfaces, examination objects, door positions, actor marks, story state and saves. No new dependencies or runtime concept images.
