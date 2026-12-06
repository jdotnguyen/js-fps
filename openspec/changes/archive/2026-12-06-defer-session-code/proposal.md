# Proposal

## Why

The title preload fetches the session's code (`src/app/session.ts` and everything it imports statically), even when the player only sits on the menu. A production A/B measurement on 2026-12-06 found that dropping that one preload kept 8 JavaScript files and 511 kB gzip off an idle title (3.61 MB down to 3.09 MB after 30 s, about 14%). Episode 1 New Game was unchanged, because the cold open covers the load. Continue into Episode 2 was 0.1–0.3 s slower, which is an acceptable cost.

The title preload exists for expensive work that does not depend on what the player picks: decoded audio, built worlds, models and wasm. Code that downloads quickly when it is needed does not belong in it. The current build budget also can't see this kind of change, because it measures only the entry chunk, so code can move into a sibling chunk the entry imports statically and still load before the menu works.

## What Changes

- The title no longer prepares the session code. It loads once, when a session is created (New Game, Continue, Load game, or a URL that loads a level automatically), through the existing dynamic import in the shell's `createSession`.
- The other title preparation (level code, engines, models, audio, materials, the built world) is unchanged.
- The build reports the gzip total of the startup path (the entry chunk plus every chunk it imports statically, followed transitively) and fails when that total is over a budget. The minified budget on the entry chunk stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `title-preload`: the session code is removed from what the title prepares, and the session loads its own code when it starts.
- `startup-bundle`: adds a gzip budget for the startup path (the entry chunk plus its static imports), reported and enforced by the build.

## Impact

- `src/app/titlePrepare.ts`: remove the `sessionCode` item from `ITEMS`, `ITEM_GROUP` and `realSharedLoaders`.
- `vite.config.ts`: the chunk-budgets plugin follows the entry chunk's static imports, reports their gzip total and fails the build above the new limit in `CHUNK_LIMITS`.
- Tests that list the preload items, if any, lose the item.
- No change to save data, gameplay, the episode manifests or the GPU rules on the title.
