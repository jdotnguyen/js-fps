# Tasks

## 1. Engine: a gradual, calm infection

- [x] 1.1 Let the `infect` kill event take `s` and ease the stage over that time (design D4). Verify with unit tests in `src/ai/npcKills.test.ts`: the stage rises without a jump and reaches its target after `s`, no `s` applies at once, and a kill skipped partway ends at the final stage.
- [x] 1.2 Add `calm` to kill styles and have `Animator.updateInfected` skip head snaps, spasms, jaw chatter and hand noise while it is on (design D4). Verify with unit tests: a calm body at stage 3 holds still, a body without it still jerks, and the calm ends with the kill.

## 2. The captured rise

- [x] 2.1 Add `priya_rise_seated` (CMU `140_08`, about 2.8-5.4 s, contact-grounded) to `scripts/mocap.sources.json`, bake her pack and update `docs/mocap-sources.md`. Verify that `npm test -- src/actors/mocapPacks.test.ts scripts/mocapSources.test.ts` passes and that the diff of `mocap.json` adds only this clip.
- [x] 2.2 Add a unit test that plays the clip from `corpseSlumped` at `priya_rest` on her own model's proportions and checks that no joint goes nearer the pane than in the slump, or below the floor. Verify that it passes.

## 3. The scene

- [x] 3.1 Rewrite `convertedRise` as the beats in design D3: no convulsion, no kicks, the rise in pieces with stops, and the infection eased in from `lift`. Add the `stir` and `lift` poses. Verify in the browser at `?level=slice01&debug&slot=scratch&jump=stinger_priya`: no shaking, no pops, stillness between movements.
- [x] 3.2 Turn her 25-30 degrees toward the camera as she settles (design D5, as built: an eased `face` event toward a mark in `R08.json` instead of a route); replace the `face` event with a slow `gaze` (design D5). Verify at the same jump that her feet and hips don't move while her head turns, and that her face reaches the lens.
- [x] 3.3 Set the feed's field of view and re-aim `cam04_stinger_look` (design D6). Verify on a frame from the same jump that she is at least 30% of the frame's height standing, with her head and feet in frame, and that the security office's CAM 04 monitors look the same as before.
- [x] 3.4 Raise the `kill:face` timeout, set the delay to the static, and make the `face` beat outlast it (design D7). Verify with a unit test that `kill:face` comes before the timeout and the static comes before the kill ends.
- [x] 3.5 Delete `slumpedWrithe`, `slumpedRise_0` and `slumpedRise_1`. Verify that a search finds no use of them and that `npm run typecheck` and the pose file tests pass.
- [x] 3.6 Film the whole scene and make contact sheets of the stir, the rise and the turn. Show them to the user with the jump URL, and tune to their notes. Verify by the user's approval.

## 4. The tablet clip

- [x] 4.1 Make `scripts/capture-cam04.mjs` read the delay from `kill:face` to the static from the sequence (design D8). Verify with `--dry-run`: it finds the static and reports the key times.
- [ ] 4.2 After 3.6 is approved, set `feed.faceAt`, record the clip again and let the script write `staticAt`. Verify that the script reports the bass hit within 0.2 s of the static, that both files are under 1 MB, and that the post-credits scene shows her rise and turn on the tablet.

## 5. Whole-scene checks

- [ ] 5.1 Update the stinger notes in `docs/PLAYTEST.md`, then play the ending from `jump=r16_finale`: the title card, the stinger, the static, the credits and the post-credits scene follow on. Verify that skipping partway through the rise still ends the episode with the feed off.
- [ ] 5.2 Check that Episode 2's security room still shows Priya standing as before. Run the touched test files, `npm run typecheck` and then `npm test`. Verify that all pass, or report any failure that comes from other agents' uncommitted work.
