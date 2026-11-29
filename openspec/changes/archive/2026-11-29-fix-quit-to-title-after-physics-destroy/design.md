# Design

## Context

See proposal.md (Why). The relevant current state:

- `PhysicsWorld` (`src/physics/world.ts`) exposes `generation`, which only `reset()` bumps. Its doc comment already sets the rule: "Handles from an earlier generation belong to a destroyed engine: owners compare this before touching their bodies and drop them when it changed."
- Severed debris (`src/physics/debris.ts`, `dropStale()`) and the player pusher (`src/physics/interaction.ts`) follow that rule. `destroy()` frees the Rapier world but leaves `generation` unchanged, so both owners still treat their handles as live.
- `createPlaySession`'s `dispose` (`src/app/session.ts:341`) destroys `physicsWorld` (about line 409) before `gore.dispose()` (about line 441). `Gore.clear()` calls `backend.release(piece)` for each live debris piece, which calls `engine.destroyBody()` on the freed world.
- `SessionCoordinator.enterTitle()` (`src/app/coordinator.ts:72`) calls `s.dispose()` and then `setTitleMusic`, `showTitleBackdrop` and `showTitleMenu`, with no guard. It runs from the last `game:mode` listener. `EventBus.emit` has no per-listener guard either, so the throw also escapes `game.quitToTitle()` into the credits' close handler.

## Goals / Non-Goals

**Goals:**
- No call reaches a freed physics engine during session teardown, whatever order systems are disposed in.
- Reaching the title after Quit to title or closing the end credits survives an unexpected teardown error.

**Non-Goals:**
- Reordering `session.dispose()`. It isn't needed once handles are invalidated, and it would leave an ordering rule for future body owners to know.
- Error isolation per listener in `EventBus.emit`. It would change behaviour across the game.
- Hunting for other teardown errors beyond this one. The guard in `enterTitle` makes any that remain recoverable and visible in the console.

## Decisions

### D1. `PhysicsWorld.destroy()` bumps `generation`

Destroy is a reset with no new engine: every handle from the old engine becomes stale. With one `this.gen++` in `destroy()`, all owners that follow the generation rule drop their handles. `debris.release()` runs `dropStale()` first and then finds nothing tracked. `interaction.destroy()` skips `destroyBody`.

- *Alternative: guard in `rapierAdapter.destroyBody` (a `freed` flag that turns calls into no-ops).* It would hide calls to a freed engine instead of keeping owners from making them, and every other engine method would need the same guard. Rejected as the primary fix.
- *Alternative: dispose gore before physics.* Fragile (see Non-Goals). Rejected.

`reset()` already returns early once `destroyed` is set, so the bumped generation can't collide with a later reset.

### D2. `enterTitle()` always reaches the title

Wrap `s.dispose()` in try/catch. Log the error with `console.error('[session] dispose failed', err)` and continue to `setTitleMusic` / `showTitleBackdrop` / `showTitleMenu`. `this.session` is already cleared before dispose, so the coordinator never keeps a reference to the half-torn-down session.

- *Alternative: try/finally, rethrowing.* The rethrow would still escape into `EventBus.emit` and the credits' keydown handler, cutting the remaining listeners short with nothing gained. Logging and carrying on is enough: the error stays visible in the console.

## Risks / Trade-offs

- [A half-disposed session may leak GPU or audio resources after a dispose error] → Accepted: still better than a frozen screen. The error is logged, and D1 removes the only known cause.
- [Bumping `generation` on destroy could surprise an owner that compares it for something other than staleness] → Only debris and interaction read it, and both use it for staleness. Covered by their tests.
