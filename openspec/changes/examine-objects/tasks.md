# Tasks

Groups 1 and 2 can run in parallel; 3 and 4 after 1; 5 after 3 and 4; 6 after 5; 7 last. Each group commits its own files
when its checks pass (shared-index procedure: stage the working copy minus other agents' hunks, typecheck the staged tree).

## 1. Object data and logic (Sonnet, high)

- [x] 1.1 Add `src/data/types/examine.ts` (part kinds, motion, `requires`, `hiddenUntil`, results, notice line and cone) and its validator, which rejects requirement cycles, unknown part ids and twist states out of range, naming the object and parts (D2). Verify: `src/data/types/examine.test.ts` with a cyclic object, an unknown part and a bad state
- [x] 1.2 Add `src/game/examine/logic.ts`: state from flags and back (D7), `canAct`, `act`, `visible`, `solved`, `nextPart` (shortest action path to an untaken take part, D5) and a reachability check. Verify: `logic.test.ts`: acting on a blocked part changes nothing, a wrong combination leaves dials as set, states round-trip through flags, and `nextPart` is on a shortest path
- [x] 1.3 Write the three object definitions in `src/data/examine/` (`id_holder`, `release_capsule`, `padlock3`, D13) with `index.ts`, add `locker_key` and `ops_release` to `src/data/items.json`, and the test notice lines (clue words marked) to a test dialogue file in `src/data/dialogue/`. Verify: a test that every take part of every listed object is reachable from its start state and every notice line id and result item exists

## 2. Clue words in subtitles (Sonnet, medium)

- [x] 2.1 Parse `*...*` pairs into bold clue-yellow spans in `src/ui/hud/subtitles.ts` (D11), unpaired asterisks shown as written. Verify: a unit test of the parser (pairs, none, unpaired, several) and the DOM test showing no asterisks and a styled span

## 3. Models and wear (Opus, high)

- [x] 3.1 Add `src/render/examine/build.ts` (object id to `Group`, one named child per part at rest, a shared animator easing part states to motion from the def, its own point light on the viewmodel layer, `dispose`) (D1, D2). Verify: a test that a built object has one child per part and that dispose frees every geometry, material, texture and canvas
- [x] 3.2 Build the three objects in `src/render/examine/objects/` with the game's textures and per-object wear canvases at most 512 px whose marks sit on the solution (D6, D13). Verify: in group 5's sandbox, each object turned under both backgrounds; the padlock's worn digits plain to see. If `steelBrushed` reads too clean, stop and offer the user one or two CC0 worn-metal links before downloading

## 4. Sounds (Sonnet, medium)

- [x] 4.1 Add `src/audio/sounds/examine.ts` and list it in `index.ts`: raise, lower, press, latch, ratchet tick, slide, hinge pop, take, dull clunk, made and credited by `docs/audio-assets.md` (D12). Verify: the audio-asset and credits tests, and each sound heard in the sandbox

## 5. Holding, input, targeting and the world (Opus, high)

- [x] 5.1 Add the `examine` held kind to `viewmodel.ts` (`setHeldExamine`, centred pose, no bob or sway while still, breath kept, weapon lowered and redrawn on exit) (D1). Verify: in the sandbox and `kit_test`, the weapon lowers, the object rises, and aim brings the rifle back within its draw time
- [x] 5.2 Add `src/game/examine/controller.ts`: enter and exit rules, look delta to trackball, fire/RT/A act, wheel/LB/RB twist, everything else ignored (D3); centre-ray targeting with the verb label under the crosshair and the rim, the glint after 20 s (10 s on Story) (D4, D5); notice facing for 0.6 s playing the line once at bark priority, said flags saved (D9); sounds. Verify: unit tests of the exit rules, the ignored actions, the hint timer per difficulty, and notice once per save; then the sandbox with mouse and with a controller
- [x] 5.3 Wire the session: the controller in the frame before the camera step, input routing, `Level.examining` making `seenByPlayer` false (D8), death and pause ending it, the pickup toast for items. Verify: a unit test that `seen` reports false while examining and true after; `npm run typecheck`
- [ ] 5.4 Add room `examinables` (D10): validation (unknown object, duplicate id), the world copy in its current state, the "Examine" interactable, hidden while held, finished objects no longer usable. Verify: level validation tests; then a save and checkpoint restore mid-solve in `kit_test` shows the state kept

## 6. Sandbox and test level (Sonnet, high)

- [ ] 6.1 Add `sandbox/examine.html` and `src/sandbox/examineSandbox.ts` (D14): the three objects, the real controller and input, subtitles and verb label, Story/Standard switch, reset button, sweeping background light. Verify: the sandbox smoke test (`sandbox-smoke` spec) and the page opened on a private dev server
- [ ] 6.2 Place the three objects on a table in `kit_test` with a door requiring `ops_release` (D13), and add "Examine objects" to `docs/PLAYTEST.md` (`?level=kit_test&debug&slot=scratch&enemies=shambler:2`). Verify: in that jump, solve all three while the shamblers come, the door opens with the release, and a restore keeps a half-solved object

## 7. Integration (Opus, medium)

- [ ] 7.1 Run `npm run typecheck`, the touched tests, `npm test` and `npm run build`. Verify: nothing fails that did not fail before
- [ ] 7.2 Play the whole flow in `kit_test` and the sandbox with screenshots for the user: the dark room, the rim and verb, a notice subtitle with clue words, the glint. Verify: the screenshots shown to the user

## Workflow follow-up

- The user judges the feel in the sandbox and `kit_test`; tuning notes go into design.md.
- Sync the `examine-objects` and `voice-playback` specs and archive the change once the user approves.
- Episode 4's placement change (Security Room holder, `U13` capsule cabinet, `U15` door, closet padlock, Jay's recorded lines) follows its grey level.
