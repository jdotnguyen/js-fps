# Proposal

## Why

Episode 04 compresses the two-kilometre walk from Operations into a short passage and holds Jay at the call button through the entire contact repair. The approved I1 and I2 views give the journey scale and give the player time to hear why the car can reach them.

## What Changes

- Stage the Rail Walkway beside a deep, illuminated bore and open the Deck 02 north landing onto a view back along the line. Match the approved bridge, paired lift doors and mechanical indicator in `docs/concepts/ep04/upper-deck/I1.png` and `I2.png`.
- Show restored power returning the car to Deck 09. Keep Jay and Katie’s Commons exchange intact, then play the existing contact repair over the intercom while Jay can still walk.
- Reserve the landing hold for the descent and TAG exchange. Preserve the sealed doors, remote voices, single completion and playable restores, including a fast arrival at the button.

## Capabilities

### New Capabilities

- `upper-deck-rail-transfer` covers the visible rail journey, the powered car and the transition from walking dialogue to the lift call.

### Modified Capabilities

None. The new capability complements the pending `upper-deck-landing` change, which owns the reunion, crossing and credits handoff.

## Impact

Only U17 and U18 room data, `src/world/kit/upperEnding.ts`, `src/app/upperEnding.ts` and its tests change at implementation. Retain existing piece registrations, objective stages, doors, checkpoints, visit seeds and session callbacks. Reuse Episode 04 recordings and shared materials without new episode imports. Dialogue authoring, Operations, shared data and the credits remain outside this change.
