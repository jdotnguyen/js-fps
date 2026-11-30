# Tasks

## 1. Scene sandbox (design D1)

- [x] 1.1 Add `sandbox/topside-call.html` and `src/sandbox/topsideCallSandbox.ts`: load the real scene without starting
      its clock; `seek(t)`, `probe()` (head pitch, roll and angle off the lens; hand clearances; skin in the phone or
      tablet; joints; index fingertip), `view(position, target, lens)` and `heightAt(x, z)`.
- [x] 1.2 Add `scripts/topside-call-frames.mjs`: drive the sandbox in a headless browser with Vite's reload stubbed,
      saving a frame and a probe at each shot's middle and each set movement. Verify that its frames match a capture of
      the real scene from the end credits.

## 2. Look and head (design D3)

- [ ] 2.1 Add `Animator.lookDownMax` (default 0.6 rad) and pass it through `Humanoid.lookDownMax`; set it from
      `staging.body.lookDown` in the stage.
- [ ] 2.2 Level the head about its own facing after each body update, before the set movements. Undo the stage's bone
      turns last-first, so a bone turned twice goes back to its pose.
- [ ] 2.3 Verify in the sandbox that every single shows the mask, its roll 0°.

## 3. Hands (design D2, D4, D5)

- [ ] 3.1 Add `staging.body` to the scene schema and validator (`lookDown`, `hands` per known pose with `at`, `pole`,
      optional `aim` and `palm`).
- [ ] 3.2 Solve each placed arm with `solveTwoBone` after the body update, and turn an aimed hand palm-facing along its
      aim.
- [ ] 3.3 Add `sitLeanReach` for the three phone-hand shots; keep `sitLeanTable`'s first trunk for the tablet shots.
      Move the tap to the reach pose.
- [ ] 3.4 Set the hand shapes: flat on the couch, relaxed over the knees, pointing at the phone.
- [ ] 3.5 Place the hands in `topside_call.json` and tune them in the sandbox: on the couch back, on the armrest's
      slope, over the knees with the left elbow folded in out of the tablet shot, and the reach with the fingertip on
      the buttons.
- [ ] 3.6 Name the phone's button layout `PHONE_BUTTONS` and move the answer button to where the finger lands.

## 4. Tests and verification (design D6)

- [ ] 4.1 Add `src/cinematic/topsideCallBody.test.ts` (clearances, contact, the tap on the buttons, the head's roll and
      pitch) and validator cases for `staging.body`. Update the shot pose lists and the scene test's look check.
- [ ] 4.2 Run the touched test files, `npm run typecheck`, the full `npm test` and `npm run build`.
- [ ] 4.3 Capture every shot in the sandbox and check the frames by eye, then play the scene from the end of the slice in
      a playtest build and check it there.
