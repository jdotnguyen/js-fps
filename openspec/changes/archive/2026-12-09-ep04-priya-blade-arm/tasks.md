# Tasks

Model: Opus, high (rigs and animation).

## 1. The joined body

- [x] 1.1 Write the pure joining step (design D1, D2) and its test on the two shipped models: the left arm's pieces, offsets, capsules and blade tip come from the creature and everything else from Priya; every skin index names a bone in the result; both inputs are unchanged afterwards. Verify with the new test file and the existing tests in `src/actors/blade/`.
- [x] 1.2 Add `src/data/cast/priya/turned.json` with its validator, and resolve `priya_arm` in the body model library (D4). Verify with a test that a missing donor gives the base body and one warning, and that an unknown joint or model in the file fails loading with a message naming it.

## 2. The review page, then the seam

- [x] 2.1 Build `sandbox/priya-turned.html` (D6) with the three bodies, the two lights, the shoulder camera, playback speed and the hit-shape view. Verify by opening it on your own dev server with a clean console, and by capturing the unfinished seam as the "before" picture.
- [x] 2.2 Cut the sleeve along its seeded jagged line, fit the cuff over the arm and add the flesh ring (D3). Verify on the page: circle the shoulder at 0.6 m under both lights, at rest and with the arm raised to the envelope's limits, and find no gap or open edge.

## 3. Motion

- [x] 3.1 Add the left-arm layer (D5) and her stance and walk. Skip hand physics, held items and hand contact on that arm. Verify on the page at 0.8 and 1.6 m/s and through a 180 degree turn, and with a test that the blade tip stays within 2 cm of the floor through the stance and a walk cycle.
- [x] 3.2 Add the slash poses and play them from the page. Verify there at 0.25x and 1x: the wind-up reads, the strike crosses her front, the shoulder does not tear, and the blade does not pass through her body.
- [x] 3.3 Check hits and severing. Verify with a test that a ray through the middle of the drawn forearm hits the left arm, and on the page that the arm comes off in one piece with a wound cap left behind.

## 4. Check and decide

- [x] 4.1 Confirm nothing else moved: run Priya's, the blade creature's and the touched test files, `npm run typecheck`, and play `?debug&jump=stinger_priya` on a private playtest build to see her rise with her own arms.
- [x] 4.2 Add a section on her turned body and the page to `docs/blade-creature.md`, and verify its commands and URL work as written.
- [x] 4.3 Show the user the page and captures (shoulder close up, mesh detail, walk, slash, under the dim light) and write their decision (go, fallback or stop) into design D7.

## 5. Her eye, hand and wounds (D8, asked for after the review)

- [x] 5.1 White left eye. Verify on the page from the front at 3 m and close up, in both lights, with her normal body unchanged beside her.
- [x] 5.2 Stretch the right hand's fingers. Verify with a test that the bones and the skin grow together, and on the page at rest, walking and slashing.
- [x] 5.3 The two stab wounds and the blood down her shirt, skirt and legs. Verify on the page from the front, sides and back, in both lights, walking and at the slash's wind-up; with a test that her normal body's surfaces are not touched; and measure what making it costs.
- [x] 5.4 Run the touched tests and the typecheck, and update the section in `docs/blade-creature.md`.

## Workflow follow-up

- Archive the change after the decision is recorded.
- On "go" or "fallback", open a change for the next stage.
