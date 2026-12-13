# Proposal

## Why

The player should recognise the seat Priya saved at breakfast as soon as the Commons comes into view. The current Upper Deck copy still has a wider café, an extra screen bay and the old booth position. The approved E1–E3 paintings also show why Jay must turn back at the stair and how the passage separates the crew quarters from Laundry.

## What Changes

- Make the blocked return flight and the warm observation pane visible together from the safe descent in U10.
- Rebuild the view through the pane in U10C around the current Episode 1 R02 booth, blinds, dining groups and lounge. Keep the silent disappearance, empty opposite seat and sealed room.
- Frame the working paired releases at the entrance to U11 and the independent Laundry bulkhead beyond a clear steel passage. Preserve the approach for both operators and the blue view through the far door.

## Capabilities

### New Capabilities

- `upper-commons-return` covers recognition of the Commons from the stair and the route back through the two thresholds to Laundry.

### Modified Capabilities

None.

## Impact

Episode 4 owns the three room files under `src/data/episodes/ep04/levels/upper_deck/rooms/`, `src/world/kit/upperCommons.ts` and the passage portion of `src/world/kit/upperIndustry.ts`. The work uses the existing episode kit lists, anchor names, light controls, door IDs and U06 release rig. It leaves shared registrations, Episode 1, story controllers and save data unchanged. Visual references live in `docs/concepts/ep04/upper-deck/E1.png`, `E2.png` and `E3.png`.
