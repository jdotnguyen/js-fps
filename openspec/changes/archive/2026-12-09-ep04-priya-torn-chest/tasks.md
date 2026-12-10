# Tasks

Model: Opus, high (rigs and animation).

## 1. A stage built on a stage

- [x] 1.1 Before changing any code, capture the approved first stage on `sandbox/priya-turned.html` (front at 3 m, shoulder, back, both lights, the slash's contact sheet) into `previews/priya-turned/before/`, letting her stand for 2 s first (she starts crouched). Verify the pictures show her standing as approved.
- [x] 1.2 Let a turned body name an earlier one as its base (design D2): validator, `state`, `ensure`, `get`, `release`, and the gender, motion and arm lookups. Verify with tests that an unknown base, a loop and an entry that adds nothing fail loading with a message naming the entry, and that the existing turned-body tests pass unchanged.
- [x] 1.3 Make each joined body free only the textures it made (D2). Verify with tests that freeing the second stage leaves the first's textures, that freeing the first takes the second with it and frees nothing twice, and that with the creature missing the second stage gives her normal body and exactly one warning.

## 2. The opening, bare

- [x] 2.1 Write `src/actors/chestOpening.ts` with the opening's line (D3), the cut in the shirt, the ribs and the lining (D4, D5), in plain materials. Add the `priya_chest` entry. Verify with tests on the two shipped models: every skin index names a bone in the result, both stab wounds and the collar lie outside the opening, and neither source model nor the first stage is written to.
- [x] 2.2 Add the stage switch and the chest camera to the review page (D8), then check the armpit before going on: hold the arm at both limits and play the slash at 0.25x from the front and left. Verify with a test that lines of sight into the opening meet only ribs, rim or lining at rest and at both limits, and on the page that no cloth stretches into a sheet. If it fails, move the opening as the design's first risk says.

## 3. The look

- [x] 3.1 Ragged cloth edge, flesh rim and strips, and the lining's and ribs' colour (D4). Verify on the page with the chest camera circling at 0.6 m in both lights: no straight cut, loose scrap or open edge.
- [x] 3.2 Paint the opening's blood over the first stage's shirt and skirt (D6). Verify on the page from the front and left that it runs unbroken into the older stains, and that the first stage beside her has none of it. Measure the join's time and the textures' memory, and write both into D6.

## 4. How she stands

- [x] 4.1 Add `priya_chest_stance` (D7). Verify on the page, with both stages side by side: standing, walking at 0.8 and 1.6 m/s, turning 180 degrees each way, and slashing. Verify with the existing blade-tip test, extended to the second stage, that the tip stays within 2 cm of the floor.
- [x] 4.2 Check hits and severing on the second stage. Verify with a test that a shot into the opening hits her torso, and on the page that the arm comes off in one piece with the torn chest unchanged.

## 5. Check and decide

- [x] 5.1 Confirm nothing approved moved: capture the first stage again as in 1.1 and compare, run the touched test files, `src/actors/blade/` and Priya's tests, and `npm run typecheck`, and play `?debug&jump=stinger_priya` on a private playtest build to see her rise as herself.
- [x] 5.2 Update the docs: the second stage in `docs/blade-creature.md` (its data, the page's new controls), and the Episode 4 section of `docs/episode-roadmap.md` (the chest is a torn opening, and the first two bodies exist). Verify that the URL and commands work as written.
- [x] 5.3 Show the user the page and captures (the opening close up, whole at 3 m in the dim light, walk, slash) and write their decision (go, adjust or stop) into design D9.

## Workflow follow-up

- On archive, add the second stage to the Purpose of `openspec/specs/priya-turned/spec.md`, which names only the arm.
- On "go", the neck and head stage is its own change. The moment her chest tears open in the fight is another.
