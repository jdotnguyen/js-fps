# Tasks

Model: Opus, high (rigs and animation).

## 1. Before anything moves

- [x] 1.1 Capture both approved stages on `sandbox/priya-turned.html` (front at 3 m, left, back, shoulder and chest cameras, both lights, the slash's contact sheet) and one other imported body (the normal Priya beside them) into `previews/priya-turned/head-before/`, letting her stand for 2 s first. Verify the pictures show both stages as approved.

## 2. The head, bare

- [x] 2.1 Let a graft take pieces that follow segment bones (design D2): fold their weights onto the shared joints with one function shared with `chestOpening.ts`, and still refuse limb bones. Add `head.keep` and drop surfaces no piece uses. Verify with tests that every skin index names a bone of the result, that a limb bone and an unknown `keep` name fail with a message naming them, and that the existing graft, opening and turned-body tests pass unchanged.
- [x] 2.2 Write the new module with the tear, the hump, the mass of flesh and the hair's fit (D3, D4, D5) in plain materials, and add the `priya_head` entry with its validator. Verify with tests on the two shipped models: the tear clears the chest opening, the sleeve's seam and the front of the shirt; none of her face is left; and neither source model nor an earlier stage is written to.
- [x] 2.3 Add the third stage and the head camera to the review page (D10), then check the neck before going on: turn and bend the head to its limits, hold the arm at both limits, and play the slash at 0.25x from the front, left and back. Verify with a test that lines of sight into the collar, neck and back tear meet only flesh, bone or hair at rest and at those limits, and that no neck or cloth edge stretches past 4 cm. If it fails, follow the design's risks.

## 3. The look

- [x] 3.1 Finish the edges: the ragged cloth and its rim, the torn hairline, the flesh's colour, and the hump drawn in under the cloth (D3, D4). Verify on the page with the head camera circling at 0.6 m and from behind, in both lights: no hole under the parting, straight cut, loose scrap or hollow.
- [x] 3.2 Mat the hair with blood in its vertex colours (D5). Verify on the page that it is heaviest at the hairline, does not repeat across the head, and still reads as her hair at 3 m in the dim light.
- [x] 3.3 Paint the collar's and hump's blood over the second stage's shirt and skirt (D9). Verify on the page from the front, left and back that it runs unbroken into the older stains and that the second stage beside her has none of it. Measure the join's time, textures and triangles, and write them into D9.

## 4. The eye

- [x] 4.1 Add the clouding to the surface material and `Humanoid.cloudEye` (D6). Verify with tests that a clouded eye ends at the same colour and roughness as the white one, that 0 seconds does it at once, that the other eye and a second body from the same model do not change, that a blood coat leaves it clean, and that clouding adds no new program key.
- [x] 4.2 Add the eye control to the page (D10) and choose the time it takes. Verify on the page at 1 m and 3 m in both lights that the change is plain to see and neither eye glows.

## 5. How she stands and is hit

- [x] 5.1 Add `priya_head_stance` and the jaw (D7). Verify on the page with all three stages side by side: standing, walking at 0.8 and 1.6 m/s, turning 180 degrees each way, and slashing, with the jaw widest as the blade falls. Verify with the existing blade-tip test, extended to the third stage, that the tip stays within 2 cm of the floor.
- [x] 5.2 Add the hump's hit shape (D8). Verify with tests that a shot through the drawn skull from the front hits her head and one through the hump from behind hits her torso, and on the page with the hit shapes shown that they cover what is drawn.
- [x] 5.3 Check severing on the third stage. Verify on the page that shooting the head off takes skull, jaw and hair together and leaves a closed neck with the hump and chest unchanged, and that the arm still comes off in one piece.
- [x] 5.4 Check loading and freeing with three stages. Verify with tests that freeing the third leaves the second's textures, that freeing the first takes both others and frees nothing twice, and that with the creature missing the third gives her normal body and exactly one warning.

## 6. Check and decide

- [x] 6.1 Confirm nothing approved moved: repeat the captures of 1.1 and compare, run the touched test files, `src/actors/blade/` and Priya's tests, and `npm run typecheck`, and play `?debug&jump=stinger_priya` on a private playtest build to see her rise as herself with both eyes as before.
- [x] 6.2 Update the docs: the third stage, the eye and the page's new controls in `docs/blade-creature.md`, and the Episode 4 section of `docs/episode-roadmap.md` (all three bodies exist; what is left of her head). Verify that the URLs and calls work as written.
- [x] 6.3 Show the user the page and captures (the head close up, the hump from behind, whole at 3 m in the dim light, walk, slash, the eye) and write their decision (go, adjust or stop) into design D11.

## Workflow follow-up

- On archive, add the third stage and the clouding eye to the Purpose of `openspec/specs/priya-turned/spec.md`.
- On "go", the fight is next: the swaps between bodies, how she moves in rage, and her AI.
- Delete `previews/priya-turned/head-mock/` once the stage is approved.
