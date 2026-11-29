# Tasks

## 1. Invalidate physics handles on destroy (design D1)

- [x] 1.1 In `src/physics/world.ts`, make `destroy()` bump `gen` (and update the `generation` doc comment to say "every `reset()` or `destroy()`"). Verify with a new case in `src/physics/world.test.ts`: `generation` changes after `destroy()`.
- [x] 1.2 Add a case to `src/physics/debris.test.ts`: track a piece, `destroy()` the world, then `release(piece)` does not throw and does not call `destroyBody` on the engine. Verify with `npm test -- src/physics/debris.test.ts src/physics/world.test.ts`.
- [x] 1.3 Add a case to `src/physics/interaction.test.ts`: after `world.destroy()`, `destroy()` on the pusher makes no engine call. Verify with `npm test -- src/physics/interaction.test.ts`.
- [x] 1.4 Add a short "Handle lifetime" note to `docs/physics.md`: owners compare `world.generation` before touching bodies, and both `reset()` and `destroy()` invalidate handles. Verify by reading the section.

## 2. Always reach the title (design D2)

- [x] 2.1 In `src/app/coordinator.ts` `enterTitle()`, wrap `s.dispose()` in try/catch that logs `[session] dispose failed` with `console.error` and continues to the title music, backdrop and menu. Verify with `npm run typecheck`.
- [x] 2.2 Add `src/app/coordinator.test.ts`: with a fake host and a fake active session whose `dispose()` throws, `enterTitle()` does not throw, calls `showTitleBackdrop` and `showTitleMenu`, and leaves `active` null. Verify with `npm test -- src/app/coordinator.test.ts`.

## 3. Integration check

- [x] 3.1 Build a private copy (`npm run playtest:serve`) and play through to the CAM 04 stinger with severed debris in the level (kill enemies with dismemberment on the way). When the credits roll, press Esc: the title menu appears and the console shows no `getRigidBody` TypeError. Also quit to the title from the pause menu mid-level after dismembering an enemy: the title menu appears. Stop the server when done.
- [x] 3.2 Run `npm run typecheck` and `npm test` and confirm both pass.

## Workflow follow-up

- Archive the change once verified.
