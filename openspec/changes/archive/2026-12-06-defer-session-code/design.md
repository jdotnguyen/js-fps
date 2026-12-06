# Design

## Context

`realSharedLoaders` in `src/app/titlePrepare.ts` registers `ITEMS.sessionCode` as a shared, warmed item (it is not in `TAKEN_ITEMS`). Its loader is `import('./session.ts')`, which preloads the module so the shell's later `await import('./session.ts')` in `createSession` (`src/app/shell.ts`) resolves from cache. No session code `take`s the item, and no test names it. The rule that it gets prepared lives in the `title-preload` spec, in its "What gets prepared" scenario (`preload-during-title`).

The build budget is in `vite.config.ts` (`chunkBudgets`, `trim-startup-bundle` D6). Its `generateBundle` hook measures each chunk separately and checks only `chunk.isEntry` against `CHUNK_LIMITS.entry` (250 kB minified). The Three.js chunk (`manualChunks` → `three`) is a static import of the entry and is never counted against the startup budget.

Baseline from the existing build (Codex measurement, 2026-12-06): the entry chunk plus its static dependencies is 2 chunks at 254 kB gzip, 166 kB of it Three.js. The A/B results are in proposal.md.

## Goals / Non-Goals

**Goals:**
- Session code loads once, from `createSession`, for every way of starting a session.
- The build sees every byte that has to load before the title works.

**Non-Goals:**
- Taking Three.js off the startup path. It is there because the audio engine allocates listener vectors at construction (`src/audio/engine.ts`). That waits for the audio work in progress to land.
- Reviewing the other title items (`levelCode`, world bundle, mocap) against the same rule. That belongs in a separate change.
- Budgeting the total JavaScript on an idle title, which includes dynamic preloads. It depends on timing and content and is a measurement, not a build check.

## Decisions

### D1: Remove the item rather than delay it
Delete `sessionCode` from `ITEMS`, `ITEM_GROUP` and `realSharedLoaders`. Don't keep it with a later trigger.
- *Alternative: start it when the player hovers or focuses a menu entry.* This recovers the 0.1–0.3 s on Continue, but adds a third, input-driven load trigger with gamepad, keyboard and focus edge cases, and complicates the spec's rule. It was rejected for structure (user decision, 2026-12-06).
- *Alternative: keep the item but start it last in the queue.* It still loads on an idle title, so the saving is lost.

The rule this establishes, for later changes to the title preload: the title prepares expensive work that doesn't depend on the player's choice (decoding, building, models, wasm). Code that downloads quickly on demand loads when it is needed.

### D2: Walk the static import graph in `generateBundle`
Add the startup-path check to the existing `chunkBudgets` plugin, so `CHUNK_LIMITS` remains the only place limits live. Starting from the entry chunk, follow each chunk's `imports` (static only; `dynamicImports` are skipped) with a visited set, then sum `gzipSync(code)` over the chunks visited. Record the limit as `CHUNK_LIMITS.startupGzip`.
- *Alternative: a post-build script that reads `dist/` and the manifest.* It would be a second place for limits and a second command to remember.
- *Alternative: also include CSS on the path.* Rollup's chunk `imports` don't list CSS assets. The title CSS is small and already loads with the entry. The requirement stays about JavaScript.

### D3: Set the budget at 280 kB gzip
The baseline is about 254 kB, which leaves roughly 10% headroom. That's enough for ordinary shell growth, but a whole new static library would trip it. The failure message lists the largest chunks on the path so the cause is obvious. If the measured baseline at implementation is above 255 kB, stop and review the number before writing it into code. The spec delta gets the same number.

### D4: Keep the minified entry budget
The 250 kB minified entry check stays. It catches growth inside the entry chunk, while the new check catches growth across the startup path.

## Risks / Trade-offs

- [Continue and Load take slightly longer, about 0.1–0.3 s at 50 Mbps] → The user accepted this. The loading screen already covers it, and New Game hides it behind the cold open.
- [Gzip runs on every chunk on the startup path at each build] → There are 2–3 chunks today, adding milliseconds.
- [Another title item imports part of the session graph, so the saving shrinks over time] → The idle-title figure was measured with those overlaps included (511 kB, not the 735 kB upper bound). The follow-up review of the other items (see Non-Goals) uses the same measurement.
- [Auto-load URLs might rely on the session code being warm] → They also go through `createSession`, which already imports it. Verify one `?level=` jump in the browser.
