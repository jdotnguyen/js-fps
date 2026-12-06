# Proposal

## Why

The unit tests have grown to about 84,000 lines in 453 files, and in October to December 2026 about 18% of all source churn went into test files. Most of that cost comes from tests that restate authored data or pin tuning numbers (a prop is in a room, a light's colour, a pose angle, a cue time, a scene's beats in order): every tweak to a room, a shot or a motion breaks them, so an agent edits the content and then the test, and reruns heavy level tests to check. They rarely catch a real fault, because what they pin is a choice, not a rule. The habit is fed by OpenSpec's default schema, which treats each scenario as a test case and asks every task to name its verification, so recent changes wrote a test for 60-90% of their tasks.

## What Changes

- **A testing policy.** A unit test protects a rule that any edit could break and a playtest would miss or find late: logic and state machines, contracts between data and code (ids, anchors, references exist), validators, budgets (lights, draw calls, memory), reachability and clearance, freeing on dispose, save, skip and restore correctness, and regressions for bugs that were hard to find. How something looks, moves, sounds or is paced, and what an author placed or tuned, is checked in the browser (playtest, the sandboxes) and not in a unit test.
- **The policy reaches new work.** `openspec/config.yaml` gets rules for the specs and tasks artifacts so that new changes verify visual, motion, audio, authored-content and tuning work by browser check, and write a test only for what the policy keeps. `AGENTS.md`'s Testing Guidelines say the same.
- **Cut the existing tests the policy does not keep.** About 885 tests and about 21,500 lines across `src/actors`, `src/cinematic`, `src/render`, `src/ui`, `src/audio`, `src/world`, `src/script` and `src/ai`, about 50 of them whole files, and about 130 tests trimmed to their rule. This includes the motion and pose tests in `src/actors` (goldens, grip, gait, gesture and posture pins): motion is judged in the cast motion sandbox.
- **Clean out what the cut leaves dead.** Test-only helper modules and kit functions, `export`s that only cut tests used, and one line of game code that only a cut test read.
- **Faster heavy tests.** The level tests that rebuild a whole level for each test build it once per file.
- **A sandbox smoke check.** One scripted browser check opens the character sandboxes (cast motion, actors, poses, blade creature, creature rig) in a headless browser and fails on a load error, a console error or a cast member that does not appear. It replaces the motion unit tests' only real catch: a model or clip that no longer loads.
- The remaining test folders (`src/game`, `src/app`, `src/core`, `src/data`, `src/physics`, `src/dialogue`, `scripts/`) get a quick pass under the same policy.

## Capabilities

### New Capabilities
- `sandbox-smoke`: a scripted headless check that the character sandboxes load and show every cast member without errors.

### Modified Capabilities
- `test-suite`: adds what a unit test must protect and what is left to browser checks, and that the heavy level tests share one build per file.

## Impact

- Test files across `src/` (deletions and trims); no game behaviour changes.
- Small source edits: dropping `export` from module-internal helpers, deleting `src/actors/crowdSkinKit.ts`, the unused parts of `src/ai/labBKillTestKit.ts`, `paperWords` in `src/cinematic/subDescentPapers.ts`, and the `boardMode` userData line in `src/world/kit/transit.ts`.
- `openspec/config.yaml`, `AGENTS.md`, `docs/PLAYTEST.md` or `docs/cast-motion-sandbox.md` (how to run the smoke check).
- A new script under `scripts/` for the smoke check, using `playwright-core` the way `scripts/capture-episode-art.mjs` does, with its own Vite dev server (the sandboxes are not in the playtest build).
- Test files other agents have uncommitted edits in are left until those land.
