# Tasks

## 1. Load the session code when a session is created (design D1)

- [x] 1.1 Remove `sessionCode` from `ITEMS`, `ITEM_GROUP` and `realSharedLoaders` in `src/app/titlePrepare.ts`, and check with `grep -rn "sessionCode\|code:session" src` that nothing else names it. Verify with `npm run typecheck` and `npm test -- src/app/titleArming.test.ts src/app/coldOpenClips.test.ts`. Those tests iterate over `ITEMS`, so they should pass without being edited.
  - Note: grep is empty and the 9 tests pass. `npm run typecheck` has errors only in uncommitted Episode 3 files, none in this change's files.
- [x] 1.2 Check that every way of starting a session (New game, Continue, Load game, auto-load URLs) goes through `createSession`'s `await import('./session.ts')` in `src/app/shell.ts`, with no other path that assumed the module was already loaded. Verify by reading the code, and record the result in the task note.
  - Note: the only runtime import of `session.ts` is inside `createSession`, and its only caller is `Coordinator.start` (`src/app/coordinator.ts`), which every launch path uses.

## 2. Startup-path budget (design D2–D4)

- [x] 2.1 In the `chunkBudgets` plugin in `vite.config.ts`, walk the entry chunk's static `imports` transitively (skipping `dynamicImports`), sum their gzip sizes, and report the chunk count and total next to the entry line. Before setting the limit, run `npm run build` and check that the reported total is about 254 kB gzip with Three.js on the path. If it's above 255 kB, stop and review the budget (D3).
  - Note: 2 chunks, 253.0 kB gzip (Three.js 165.9 kB, entry 87.1 kB).
- [x] 2.2 Add `startupGzip: 280` to `CHUNK_LIMITS`. Fail the build above it with a message naming the total, the budget and the largest chunks on the path. Verify by lowering the limit temporarily below the measured total: `npm run build` fails with that message. Restore the limit and the build passes with no new warning.

## 3. Integration check

- [x] 3.1 With `npm run playtest:serve` and a headless browser, using `?slot=scratch` and the pointer-lock init script (AGENTS.md "Shared Machine"):
  - (a) stay on the idle title for 30 s and confirm the session chunk is absent from the loaded scripts;
  - (b) start New game for Episode 1 and confirm it reaches gameplay;
  - (c) open `/?level=slice01&debug&slot=scratch&jump=r11` and confirm it reaches gameplay;
  - (d) use Continue from a scratch save and confirm it reaches gameplay.

  Record the idle-title JavaScript total next to the 3.09 MB baseline. Close the browser and stop the server.

  - Note (2026-12-06): (a)–(d) pass with no page or console errors. Idle title: 71 scripts, 3.00 MB gzip (baseline 3.09 MB), no session chunk. (d) ran after Quit to title in the same page, since scratch saves live in memory, so the session chunk was already loaded.
- [x] 3.2 Run `npm test` in full before committing.
  - Note (2026-12-06): this change alone on b0750af builds (startup path 253.0 kB) and 2944 of 2953 tests ran green with 4 failures, all of which also fail on untouched b0750af (mocapSources, voCatalog, episodeScreens, freightStorage).

## Workflow follow-up

- Archive the change once it has been played and reviewed, which syncs the `title-preload` and `startup-bundle` deltas into the main specs.
- Follow-up change, not tracked here: apply D1's rule to the other title items (`levelCode`, world bundle, mocap), and take Three.js off the startup path once the audio engine work has landed.
