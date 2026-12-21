# Tasks

Use the [playable script](script.md) for lines, choices and cues and the [design](design.md) for visit boundaries, assets and saves. All optional interactions are production work. Players choose whether to use them.

## 1. Two playable visits

- [x] 1.1 Declare an Episode 4 evening level and additional station visit, register the episode session module and kit, retain station art and document both routes in the episode roadmap. Check manifest, scoped level resolution and old station jumps with focused routing tests.
- [x] 1.2 Add the evening stages, objectives, retry checkpoint and debug destinations from D1–D2. Document `road_start`, `road_dinner`, `road_home`, `road_darts`, `road_pack`, `road_photo` and `road_street` in docs/PLAYTEST.md. Verify prerequisites and direct entry using the scoped scratch build.
- [x] 1.3 Implement the optional versioned evening results record and same-episode transfer from D6. Test older saves, missing and malformed data, scratch storage, bounded payloads, manual versus auto branches, other slots and clearing at Episode 5.
- [x] 1.4 Wire the return latch to the existing coordinator. Cover double activation, interrupted load, recovery, slot, difficulty, stock and carried loadouts, fresh story flags and no early completion in focused coordinator and game tests.

## 2. Josh and Nick

- [x] 2.1 Add and validate the per-act visibility override from D3. Apply before rendering, including all restores and focus changes. Test the priority of the flag and its reset in player body and act tests. Confirm visible torso and feet at steep pitch in `road_start` and compare with Episode 2 at the dock in the browser.
- [x] 2.2 Prepare Nick using both supplied files in D4. Compare UVs, scale, textures, silhouette and material against the original GLB in the cast motion sandbox. Record the reduced asset size and triangle count against existing cast budgets.
- [x] 2.3 Fit the named cast rig and register Nick’s model, poses and motion using the cast file lists. Follow docs/mocap-sources.md for new capture. Run cast validation and review his face, gait, seated poses, prop contact, jacket and throwing shoulder in the cast motion sandbox.
- [x] 2.4 Credit Sho 80’s source and the actual adaptations in cast metadata, CREDITS.md and Episode 4 credits. Verify with `npm test -- src/data/creditsAttribution.test.ts src/data/creditsUsage.test.ts` and inspect the Episode 4 roll from `ud_lift`.
- [x] 2.5 Register Nick’s speaker, keep Josh’s established casting and author dinner, darts, packing, photograph, street and optional dialogue from the script. Follow docs/voice-casting-standard.md and docs/audio-assets.md. Verify unique line and audio references, then review levels, captions and vocal continuity at `road_dinner` and `road_pack`.

## 3. The evening route

- [x] 3.1 Build the third-floor flat, balcony, communal stairs and pavement using the grid, dressing and physics guides. Reuse the rooms needed in daylight. Test reachability with readLevel and check door clearances, sightlines and street bounds at `road_home` and `road_street`.
- [x] 3.2 Stage rain, harbour traffic, boats, pedestrians, neighbourhood sounds, lighting and the three original stereo tracks. Check transitions, volume, captions and reduced effects from `road_home` through the balcony and `road_street`.
- [x] 3.3 Build the three-control trace trial, retries, optional assistance, print and filing. Test successful, failed and interrupted runs and absence of a station reward. Check dial feedback and the bell at `road_start`.
- [x] 3.4 Implement Nick’s routines, navigation, yielding, speech priority and resumable essential exchanges. Test cancelled cues and one-time actions. In `road_dinner`, make him wait, block his route, show the result, enter the bathroom and walk away during the letter.
- [x] 3.5 Implement the meal in any order, Nick helping, stereo choices, optional eating and drinking, all toasts and silence. Test duplicate prevention and verify in `road_dinner` that declining darts leaves packing available.
- [x] 3.6 Implement all six checklist entries, paper reading and highlighting, jumper swap, seal inspection and favour. Test case first and last, a save mid-conversation and both progression prerequisites. Review the physical bag and dialogue at `road_pack`.

## 4. Darts and discoveries

- [x] 4.1 Implement shared contact scoring, timing and direct throw, line safety, Nick’s variable aim, alternating turns and closest-dart tie breaks. Test ring boundaries, misses, bounce-outs, equal distances and paired sudden death.
- [x] 4.2 Stage practice, invitations, release, retrieval, scoreboard, contextual dialogue and rematches. Test abandon, suspend, flight restore and exactly one win per match. Watch both winners, a draw, blocked lane and repeat game at `road_darts`.
- [x] 4.3 Build discoveries 1–4 from the script, including feeding, both photographs and all three TV stations. In `road_home`, share the photos, change channels, revisit the feeder and check speech priority.
- [x] 4.4 Build discoveries 5–7 including telescope targets, three playable messages and the whiteboard. At `road_home` pan and exit, interrupt and replay messages, and revisit the notes with Nick.
- [x] 4.5 Build discovery 8 with mail, trial history, photo albums and playable Breakwater. Test run completion, battery, pause, leaderboard ordering and abandoned runs. Beat Nick’s score in `road_home` and verify return to exploration.
- [x] 4.6 Complete discoveries 9–12 with the bottle, keepsake box, washing machine and safe mirror portrait. In `road_home` check early and late celebration, trophy exchange, interruptible chime and mirror framing. Verify persistence of single-use consequences in a focused save test.

## 5. Photograph and goodbye

- [x] 5.1 Build the live phone view, wearable provisional badge, self-timer, failed frames, solo alternative and image inspection. Check framing, retry, reduced flashing and both successful outcomes at `road_photo`. Test pause, invalid frames and disposal of capture resources.
- [x] 5.2 Save the accepted photo and fallback composition with the house totals and bottle state. Test size bounds, unavailable image data, two different saves and restoration after the handoff. Compare the photo on reload in `road_photo`.
- [x] 5.3 Stage the jacket, wallet, stairs, car, final exchange and latch. Check unhurried movement, horn, player lingering and cue timing at `road_street`. Verify the first Jay checkpoint, Katie’s reader and single title in `ud_start`.
- [x] 5.4 Audit every interaction from `road_start` to `road_street` on mouse and controller at wide and narrow aspect ratios. Look down, cancel, switch focus, pause and restore. Check frame edges, glass, all photographs and every dart for zero visible Josh arms or hands. Record the check in docs/PLAYTEST.md.

## 6. Return in daylight

- [x] 6.1 Pass the immutable results to the existing after-roll maker before session disposal. Test correct slot selection, old saves, untouched defaults, interrupted preparation and releasing callbacks in the credits tests.
- [x] 6.2 Stage the four shots in D7, including the key, cartons, bottle, scoreboard, photo, earlier thread, failed reply and feeder. Test receipt consistency against the relay, agreement with the Episode 2 warning and no loading of the call recordings. Check text legibility and sound from `ud_lift`.
- [x] 6.3 Exercise paired and solo portraits, no match, rematches, unopened and opened bottles, missing images and failed set preparation. Verify fallback, skip and Episode 5 continuation from `ud_lift` in the browser and document these paths in docs/PLAYTEST.md.

## 7. Campaign verification

- [x] 7.1 Run touched shared tests and focused `npm test -- ep04` checks plus `npm run typecheck`. Resolve failures due to new routing, saves, assets or registrations.
- [x] 7.2 Use a private scoped scratch build for a brisk and exploratory pass from `road_start`. Record timings, difficult controls, caption overlap and memory across the handoff and ending with the memory probe. Verify repeated visits release the previous world.
- [x] 7.3 Use an unscoped private scratch build for New Game with Anvil played and skipped, Episode 3 roll and end-save Continue, legacy station saves, a full evening through the lift and the revised post-roll scene. Verify a single title, valid unlocks and Episode 5 continuation. Close owned browsers and servers and remove only temporary outputs from these checks.
