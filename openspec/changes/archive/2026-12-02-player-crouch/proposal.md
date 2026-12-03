# Proposal

## Why

In the Freight Storage hall the blind Stalker ran at the player for walking near the Mezzanine stairs, and there was no quieter way to move, which felt unfair. A walk should still be heard, but the player needs a quiet alternative. The player also never used the stomp on C and found it poor.

## What Changes

- New crouch, toggled with C: the view drops to 1.05 m, the collision body to 1.2 m (so Jay fits under things), he creeps at 1.5 m/s with a smaller bob and soft 0.55 m strides. His footsteps carry `crouch: true`.
- Standing up (C again, sprint, or jump) needs headroom: under something low the request waits and he stands as soon as he is clear. A scripted walk, going down or dying stands him up regardless.
- Crouched footsteps are not heard: the infected director gets no noise from them, and the Freight Storage Stalker ignores them (that part ships with `ep02-freight-storage`).
- Jay's body under the camera is hidden from the moment he crouches until his eye is back at full height, so it never clips through the view while he stands up.
- Saves store the standing eye, and a spawn or load places him standing.
- The crouch hint ("Press C to crouch.") now has a key.
- **BREAKING**: the player's stomp is removed: the `stomp` action, `src/actors/stomp.ts`, the `player:stomp` event and the requirement "Corpses can be stomped".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-movement`: adds crouching.
- `physical-interaction`: removes the stomp.

## Impact

- `src/actors/player.ts`, `src/actors/player.crouch.test.ts`, `src/data/keymap.json`, `src/data/types/keymap.ts`, `src/ui/tutorials.ts`, `src/audio/footsteps.ts`, `src/ai/enemyGame.ts`, `src/app/session.ts`, `src/game/game.ts`.
- Removed: `src/actors/stomp.ts`, `src/actors/stomp.test.ts`.
- `README.md`, `docs/physics.md`.
