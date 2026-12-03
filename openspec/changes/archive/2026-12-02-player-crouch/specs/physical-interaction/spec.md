## REMOVED Requirements

### Requirement: Corpses can be stomped
**Reason**: The user never used the stomp and found it poor; its key (C) is now crouch (design 17).
**Migration**: None. The `stomp` action, `src/actors/stomp.ts` and the `player:stomp` event are removed; corpses still take damage from shots.
