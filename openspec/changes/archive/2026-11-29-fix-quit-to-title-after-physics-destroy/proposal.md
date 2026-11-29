# Proposal

## Why

After a full playthrough, closing the end credits (Esc) leaves the player on a frozen frame of the last first-person view (on the train) instead of the title menu. Session disposal destroys the physics world before gore, and gore's clear then releases its severed-debris bodies into the freed Rapier world. That throws (`TypeError: Cannot read properties of undefined (reading 'get')` in `getRigidBody`), the throw aborts the rest of the session teardown, and the coordinator never shows the title backdrop or menu. Debug jumps don't reproduce it because they start with no physics debris.

## What Changes

- Destroying the physics world also invalidates every handle into it, the same way a reset does. Owners that already follow the "compare the world's generation before touching your bodies" rule (severed debris, the player's pusher) then drop stale handles instead of calling into a freed engine.
- Returning to the title no longer depends on the session tearing down cleanly. If disposing the session throws, the error is logged and the title backdrop and menu are still shown.
- Tests cover both, and `docs/physics.md` gains the handle-lifetime rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-loading`: "Returning to the title screen disposes the play session" gains a scenario. Quitting after physics debris exists, including from the end credits, returns to the title, and a failure while disposing never leaves the player on the frozen session.

## Impact

- `src/physics/world.ts`: `destroy()` bumps the generation.
- `src/app/coordinator.ts`: `enterTitle()` guards `session.dispose()`.
- Tests: `src/physics/world.test.ts` and/or `src/physics/debris.test.ts`, plus a new `src/app/coordinator.test.ts`.
- Docs: `docs/physics.md`.
- No data, asset or save-format changes.
