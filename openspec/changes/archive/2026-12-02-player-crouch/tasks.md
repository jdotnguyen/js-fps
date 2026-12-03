## 1. Crouch

- [x] 1.1 Bind `crouch` to C in the keymap and remove the `stomp` action, `src/actors/stomp.ts`, its test, `player:stomp` and the session wiring
- [x] 1.2 Crouch in `Player`: the toggle, the lower eye at 9/s, the 1.2 m motor height, the creep speed, bob and stride, and `crouch: true` on footsteps
- [x] 1.3 Stand up only with headroom (`roomToStand`), keeping a queued request until clear; sprint and jump ask to stand; a scripted walk, going down or dying stands him up
- [x] 1.4 Quieter crouched footsteps (`src/audio/footsteps.ts`); the infected ignore crouched steps (`src/ai/enemyGame.ts`)
- [x] 1.5 Hide the body under the camera until `atFullHeight`; save `standingEye` and place standing on load
- [x] 1.6 Update `README.md` and `docs/physics.md`

## 2. Verification

- [x] 2.1 `src/actors/player.crouch.test.ts` (toggle, eye, speed, crouched steps, stand on sprint and jump, the 1.3 m beam, the body hidden until full height, a crouched save) and the player, tutorial, game and freight tests pass
- [x] 2.2 Marked tested by the player (2026-12-02)
