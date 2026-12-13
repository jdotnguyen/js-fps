# Proposal

## Why

Episode 4 brings Jay and Katie to the watch office seen at the end of Episode 2. Its generic desk, exposed monitor bank and hall finishes make the return hard to recognise and draw attention away from the missing card.

## What Changes

- Match the playable approach to [B1](../../../../docs/concepts/ep04/upper-deck/B1.png). Frame the open Security hatch with cream enamel and contrast the warm Muster end with the cool Crew Quarters end.
- Match the office to [B2](../../../../docs/concepts/ep04/upper-deck/B2.png). Carry the cinematic watch desk, radio, roster, hooded monitors and emergency lighting into the later scene, opposite the open safe.
- Keep the authored failed feeds, safe hinge and reader side wherever the paintings differ. Preserve both rooms’ dimensions, entrances, routes, prompts and encounter space.

## Capabilities

### New Capabilities

- `upper-deck-watch-office` covers recognising the Upper Deck security post on foot and reading the evidence of the break-in during the investigation.

### Modified Capabilities

None. The existing `upper-deck-opening` change retains the investigation sequence. Episode 2’s `security-room-scene` stays independent.

## Impact

Only the Episode 4 U04 and U05 room data, local kit in `src/world/kit/upperOffice.ts` and focused checks. Episode integration registers `UPPER_OFFICE_PIECES`. No new runtime assets, cross-episode imports, shared kit changes, save data or controller changes.
