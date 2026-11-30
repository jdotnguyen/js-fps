# Tasks

Before starting: Heins' textures are capped at 1024 px (a direct fix outside this change, done 2026-11-29 and guarded by
`src/actors/heinsTextures.test.ts`). Compare group 5's measurements with the baseline in design.md.

## 1. Library: per-model state and the resident split

- [x] 1.1 Add the optional `resident` flag to the body-model table validator and set it on the squad's entries (bram,
  ruiz, sung, priya, and the models the mechanic and doctor looks use) (D1). Verify `src/actors/bodyModelLibrary.test.ts`
  checks that the derived resident set is exactly the squad plus every model with variants or a rig.
- [x] 1.2 Give `BodyModelLibrary` `ensure(id)`, `release(id)`, `state(id)` and `loadSet(ids)` (D3). Keep `load()` as
  `loadSet(all)` for the sandboxes. Verify unit tests cover absent → loading → ready, a failed fetch → `failed` with one
  warning naming the model, release freeing geometry and textures, and `pick` ignoring models that are not ready.
- [x] 1.3 Make the `[body-models]` log time the prepare from after the fetch and say `resident` or `streamed` (D8). Verify
  in a test with a stubbed loader that the logged time excludes the fetch delay.

## 2. Range and streaming driver

- [x] 2.1 Write the pure `roomModels` / `sceneModels` builders and the door-step reach helper, with open passages as zero
  steps (D2). Verify a test over `readLevel('slice01')` and the sequences that R03 maps to Heins, R02 to the office
  crew, that R11's two-step reach does not include R03, and that R01a and R01w are zero steps apart.
- [x] 2.2 Add `BodyModelStreamer` in `src/app/`: a range check every 0.5 s and on room change, `ensure` for models coming
  into range, release after 30 s out of range, at most one heavy step per frame (D3). Verify unit tests with a fake clock
  for load on approach, no release when the player steps back within 30 s, release after 30 s, and one step per tick.
- [x] 2.3 Warm each arriving model: texture upload over frames, a sample body compiled with `compileForPlay`, keeper
  materials kept for the session (D5). Verify a test that releasing and reloading a model creates no new program (the
  same program keys as before), and that a released model's textures hold no image data.
- [x] 2.4 Measure `prepareBodyModel` per streamed model in a production build (`npm run playtest:serve`) and record the
  numbers in design.md. Split preparation into steps for any model over 25 ms, and verify again that no streamed model's
  step goes over 25 ms.
- [x] 2.5 Session loading: work out the start room (new game, restore, `?jump`, `?seq`), load the resident set plus that
  room's range, and make the title preload load the resident set only (D8). Add `?bodyStream=off` (all resident). Verify
  in the browser that `?jump` to R11 fetches none of Heins', Voss' or the office crew's GLBs (network log), and that
  `?bodyStream=off` loads all 20.

## 3. Bodies built on arrival

- [x] 3.1 In `src/ai/npcs.ts`, give an actor with a streamed model no `Humanoid` until its model is ready. Build it then
  with the actor's current pose, placement, infection and blood, and dispose only the body on release (D4). Verify tests
  that a scene step on a body-less actor (pose, walk, look) applies once the body exists, and that a rebuilt body matches
  the actor's state.
- [x] 3.2 Pin a model while any body using it has lost limbs, has gore, is in a scene-driven pose or is a scene-made
  corpse (D4). Verify a test that a dismembered crew body keeps its model loaded past 30 s out of range.
- [x] 3.3 Range follows NPCs that walk out of their authored room (D2). Verify with a test in which a walking NPC keeps its
  model in range from its current room.

## 4. Door hold and scenes

- [x] 4.1 Add `Level.setDoorHold`. A held closed door does not open by proximity, `opensForActors` is false, and
  navigation treats it as shut. `doorStates()` and saves are unchanged (D6). Verify `src/world/level` tests for each, and
  that the level-names test still passes (no room names in `level.ts`).
- [x] 4.2 Have `drawDoorStatus` draw the holding screen: amber, a moving ring, `AUTHENTICATING…` (D6). Verify a test that
  the hold redraws the screen and that the normal state comes back when the hold lifts. Check it in the browser. **Closed 2026-11-30:** confirmed done by the user; no recorded run.
- [x] 4.3 Session wiring: the hold predicate is "a room on the far side, in range, has a streamed model that is not ready",
  and a failed model never holds. Verify a test with a stubbed library that a door holds while loading and opens by itself
  when the model is ready.
- [x] 4.4 Scenes: a `doorState` step that opens a held door waits for the hold to lift, and a scene that places a streamed
  character puts its models in range at start and waits before showing them, each bounded at 10 s (D7). Verify
  `src/script/action.test.ts` cases for both waits and the 10 s fallback with a warning.

## 5. Integration

- [x] 5.1 Playtest (`docs/PLAYTEST.md`) a production build from a new game through R03 and R14c, with Chrome network
  throttling at "Fast 4G": no pop-in, any door hold reads AUTHENTICATING… and clears by itself, and the first-use compile
  report logs nothing while a streamed body is visible. Record which doors held, if any. **Closed 2026-11-30:** confirmed done by the user; no recorded run.
- [x] 5.2 Memory probe (`?slot=scratch&memprobe`, spec runtime-memory): post-load numbers for a new game and for `?jump`
  to R11 against `?bodyStream=off`, plus the R02 → R11 → R02 walk. Record them in design.md. Verify the walk is within the
  spec's tolerances.
- [x] 5.3 Run `npm run typecheck` and `npm test`. Both pass. **Closed 2026-11-30:** confirmed done by the user; no recorded run.

## Workflow follow-up

- Remove `?bodyStream=off` once the playtests are clean, then archive the change.
