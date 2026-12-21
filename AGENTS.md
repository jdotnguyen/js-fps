# Repository Guidelines

## Project Structure & Module Organization

Thalassa is a browser FPS built with Three.js, TypeScript, and Vite. `src/main.ts` wires the game together. Gameplay and simulation live in `src/game/`, `src/actors/`, and `src/ai/`. Level construction and the modular kit live in `src/world/`, authored data in `src/data/`, and presentation in `src/render/`, `src/ui/`, and `src/audio/`. Tests sit alongside the modules they cover. Runtime assets live in `public/assets/`, and asset utilities live in `scripts/`.

Check `openspec/specs/` before changing architectural decisions. These are the current specs. Keep `openspec/changes/archive/` local and ignored. Code comments may cite a local `design.md` decision such as `<change> D3`. When archiving, commit the synced specs and any tracked deletions from the active change directory. Never force-add archived files or delete the local copies.

Follow `docs/audio-assets.md` when adding or replacing sounds, and `docs/imported-props.md` when adding a downloaded 3D prop. Follow `docs/mocap-sources.md` when adding motion capture, and review character motion in the cast motion sandbox (`docs/cast-motion-sandbox.md`). Follow `docs/modular-grid-standard.md` and `docs/surface-dressing-standard.md` when editing levels, and `docs/voice-casting-standard.md` when adding or regenerating dialogue VO. Read `docs/physics.md` before touching `src/physics/` or anything that creates physical bodies. Record third-party asset attribution in `CREDITS.md`.

## Where Things Live

Edit the file that owns what you are working on, so agents on different work stay out of each other's way.

**Concept art.** Whenever you generate new Thalassa concept art, add it to the title menu’s Concept Art gallery in the same task, including art made during exploration or for upcoming episodes. Don’t wait for a separate request.

- Save each full-size image in `public/assets/episodes/<episode>/concept-art/` and a smaller WebP preview in `thumbs/` with the same filename stem. Add `cover.webp` when starting a collection.
- Add each piece to `src/data/episodes/<episode>/conceptArt.json` in viewing order with a `title`, `caption`, descriptive `alt` text and a unique `image` path starting with `assets/episodes/`. When revising an existing piece, update its image, preview and entry together.
- Run `npm test -- src/data/conceptArt.test.ts` and check the new tiles and full-size images using the title gallery check in `docs/PLAYTEST.md`.

| Work | Where |
| --- | --- |
| An episode: everything only it uses (its levels, scene sequences, dialogue, post-credits scene, objectives, readable documents (`documents.json`), overheard talk, cold open call, credits) and its manifest (number, title, status, the New Game card's description and art, starting level, cold open, title card, stock loadout) | `src/data/episodes/<episode>/` (Episode 1 is `ep01`), with `episode.json`; the New Game list is built from the manifests alone. Its card art is `public/assets/episodes/<episode>/card.webp`, captured from the game by `node scripts/capture-episode-art.mjs` at the manifest's `artShot`. Content more than one episode uses stays in the shared folders below; when a second episode starts using an episode's file, move it there. Levels stay episode-owned. Reference recurring locations and keep unavailable routes sealed. |
| A unique room, or one visit to a shared location (local id, bindings, actors, events and story changes) | `src/data/episodes/<episode>/levels/<level>/rooms/<id>.json` (for example `episodes/ep01/levels/slice01/rooms/R02.json`). `src/data/levels/` holds test levels only |
| A recurring room's physical shell, props, fixtures, atmosphere, static bodies and decals | `src/data/locations/<station>/<place>.json`. On second use promote the common data and reference it from both visits. R02 and U10C share `thalassa/commons`. See `docs/modular-grid-standard.md`. |
| Reusable assemblies and geometry | `src/data/prefabs/<name>.json` and `src/world/kit/shared.ts`. Promote on reuse and include the shared definitions in the consuming level entries. |
| Doors and vents, which span two rooms | `src/data/episodes/<episode>/levels/<level>/doors.json` |
| The level: room list and order, player and squad starts, pickups, map stations, checkpoints | `src/data/episodes/<episode>/levels/<level>/level.json` |
| A scene sequence, or a dialogue file | `src/data/episodes/<episode>/sequences/<scene>.json`, `src/data/episodes/<episode>/dialogue/<chapter>.json`. Test sequences, speakers and UI text are shared: `src/data/sequences/`, `src/data/dialogue/` |
| An episode's credits: headline cards, the credit roll, its post-credits scene. Third-party assets are also recorded in `CREDITS.md` (a test checks the two agree) | `src/data/episodes/<episode>/credits.json` |
| Episode-specific kit pieces and set pieces | Register them in `src/world/episodes/epNN.ts`. Keep scene entry points in `src/world/setpieces/<name>.ts` and helpers in subfolders. Put kit definitions needed by multiple episodes in `src/world/kit/shared.ts`. Keep episode imports out of shared kit files, `registry.ts` and `level.ts`. For a new episode add its world entry to `src/world/episodes/all.ts` and the `#episode-world` conditions in `package.json`. |
| An episode session module: one episode's glue between a scene and the play session (audio, HUD, camera, input, gates) and its debug jumps | `src/app/episodes/<episode>/`, on the contract in `src/app/episodeSession.ts`. Register its entry in `sessionModules` in `src/world/episodes/epNN.ts`. New session code for one episode goes here, not into `src/app/session.ts`; `src/app/sessionEpisodes.test.ts` fails if ported code goes back into `session.ts`. |
| A post-credits scene: its staging, shots, camera and focus keys, lines and cues | `src/data/episodes/<episode>/cinematic/<scene>.json`; its module (renderer, stage, timeline, audio) in `src/cinematic/` |
| A named character: body model, own poses, motion profile, motion-capture pack (written by `scripts/bake-mocap.mjs`) | `src/data/cast/<name>/`: `body.json`, `poses.json`, `motion.json`, `mocap.json`, each where the character has one |
| A creature: profile and poses (`docs/blade-creature.md`, `docs/creature-rig.md`) | `src/data/creatures/<id>/`: `creature.json`, `poses.json` |
| Poses more than one character uses | `src/data/poses/<family>.json` (sit, lean, corpse, kill and so on) |
| Generic crew and infected body models, and which crew look wears which | `src/data/body-models.json`, `src/actors/castLooks.ts` |
| The default motion of unnamed crew | `src/data/motion-crew.json` |
| Sounds, one file per area (`docs/audio-assets.md`). A new area is also listed in `index.ts` there | `src/audio/sounds/<area>.ts` |

Read a level in tests and tools with `readLevel` (`src/data/levels/readLevel.ts`), not by opening its files. Find sequence and dialogue files with `src/data/contentFolders.ts`, which lists the shared folder and every episode's. Level, sequence, dialogue line and objective ids are unique across all episodes. Which episodes the player has finished and unlocked is kept apart from the save slots (`src/game/profile.ts`); a `?slot=scratch` session keeps it in memory with the saves. No script writes the level files. A room's floors, walls and ceilings are built from its `layout` when the level loads (`docs/modular-grid-standard.md`).

A new pose, body or motion file is also listed in `src/data/poseFiles.ts`, `src/data/bodyModelFiles.ts` or `src/data/motionFiles.ts`. A pose name or model id used in two files fails loading.

## Build, Test, and Development Commands

Use Node.js 22.6 or later for the test runner.

- `npm ci` installs dependencies from the lockfile.
- `npm run dev` starts Vite for local playtesting.
- `npm run typecheck` runs strict TypeScript checks without emitting files.
- `npm test` runs the colocated unit tests, at most 4 files at a time (`TEST_CONCURRENCY` changes that). `npm test -- <file>` runs only the files given.
- `npm run build` type-checks and bundles the game into `dist/`.
- `npm run preview` serves the production build locally.
- `npm run playtest:serve -- ep05` builds a private copy for one episode. Use `npm run playtest:serve` for the full campaign.

## Shared Machine

Several agents often work in this repository on one PC at the same time, and on 2026-11-20 they filled its RAM. Node.js alone reached about 25 GB. Keep your footprint small:

- Browser-test your own copy of the game, never a shared dev server, which reloads every page whenever any agent saves a file. Ports 5173 and 4300 are the player's.
- For single-episode work, run `npm run playtest:serve -- ep05` (substitute your episode) in the background and wait for the scratch URL it prints (ports 4180-4183). Append `&jump=K01` or another jump. Run focused tests with `npm test -- ep05 src/game/southLine.test.ts`. These commands select only that episode's registered pieces and scenes plus shared ones. The scoped build includes only its level folders and shared fixtures. Shared code, manifests and other common data can still affect every build.
- Use the unscoped `npm run playtest:serve` for title, cross-episode and campaign checks. Plain `npm test`, `npm run typecheck` and `npm run build` keep checking the whole project.
- That copy is frozen: after changing source or assets, stop it and run it again.
- Stop your own server when done with `npm run playtest:serve -- stop <port>`; it also stops itself after 30 minutes. With all four slots busy it waits for one. Don't start another kind of server to get around the wait.
- The build leaves out the sandbox pages (`sandbox/*.html`, `voices.html`) and can't serve `/src/...` imports. Only for those, run your own dev server (`npx vite --mode playtest --port 5200`, use the URL it prints), keep it from reloading your page (in an init script, stub `WebSocket` connections whose protocol includes `vite`), and stop it when done.
- Use your own headless browser. If the Playwright MCP says the browser is already in use, launch one through `playwright-core`.
- Both playtest servers send a policy that blocks native pointer lock, since Chromium can confine the shared Windows cursor even in headless mode. Keep the browser init script as a second guard: `await context.addInitScript(() => { Element.prototype.requestPointerLock = async () => {}; })` before loading the page. Use an isolated VM or CI session with an ordinary server for tests that need real pointer lock.
- Close every browser, tab and Playwright session you open once you are done with it. Each game tab holds about 1.5-2 GB.
- While iterating, run the test files you touched (`npm test -- src/world/collision.test.ts`), not the whole suite. The level tests take 400 MB-1.1 GB each.
- Leave `TEST_CONCURRENCY` at its default. Raise it only for a solo run when no other agent is active.
- For memory measurements, open the game with `?slot=scratch&memprobe` so the player's saves are never touched (spec `runtime-memory`).

## Coding Style & Naming Conventions

Match nearby TypeScript. Use two-space indentation, single quotes, and semicolons. Use camelCase for functions, variables, and most module filenames, and PascalCase for classes and types. Preserve explicit `.ts` extensions on local TypeScript imports and use type-only imports where appropriate. Use `npm run typecheck` for static checks. The package defines no separate lint or formatting script.

## Testing Guidelines

Use Node's built-in `node:test` runner and `node:assert/strict`. Place tests next to the relevant code as `<module>.test.ts`, such as `src/world/collision.test.ts`. Write a unit test for a rule that any edit could break and a playtest would miss or find late: logic and state machines, data-to-code contracts (ids, anchors, references exist), validators, budgets, reachability and clearance, freeing on dispose, save/skip/restore, and regressions for hard-to-find bugs. Do not write one for a choice: what an author placed or tuned, or how something looks, moves, sounds or is paced (a prop in a room, a light colour, a pose angle, a cue time). Check those in the browser with `docs/PLAYTEST.md` (a playtest jump of the affected path) or the sandboxes, and where a value matters only as a limit, assert the bound. See the `test-suite` spec. Run the test files you touched, and `npm test` before opening a pull request. The repository defines no numeric coverage threshold.

## Commit & Pull Request Guidelines

Use concise, descriptive commit subjects in plain language, following recent examples such as “Optimize bundle splitting, lazy-load worlds, and compress 3D/audio/texture assets.” Reference relevant OpenSpec changes or specs when applicable. In pull requests, summarize the behavior change and verification, link related issues or specs when available, and attach screenshots or short clips for visible changes.
