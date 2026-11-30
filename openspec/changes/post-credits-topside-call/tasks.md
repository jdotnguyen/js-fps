# Tasks

Suggested model per group: 1, 3 and 6 on Sonnet (medium); 2 and 4 on Sonnet (high); 5 on Opus (high: rigs and
rendering); 7 on Opus (medium: framing by eye); 8 on Sonnet (low); 9 on Sonnet (medium).

## 1. Rename the scene (no behaviour change, design D1)

- [x] 1.1 Rename `src/cinematic/twoWeeksBefore*.ts` to `topsideCall*.ts`, the two `two_weeks_before.json` files to
      `topside_call.json`, `src/ui/styles/twoWeeks.css` to `topsideCall.css` (with its classes), and the sounds
      `twoWeeksLounge` and `twoWeeksBassHit` to `topsideLounge` and `topsideBassHit`. Update every import and reference
      (`src/app/shell.ts`, `src/app/creditsRun.ts`, `src/audio/`, `src/data/types/cinematic*.ts`,
      `src/sandbox/castMotionSandbox.ts`, `src/ui/credits.dom.test.ts`, `scripts/`). Leave line ids and VO files as they
      are for now. Verify with `npm run typecheck`, the renamed test files, and a grep that finds no `twoWeeks` or
      `two_weeks_before` outside `openspec/changes/archive/`, `scripts/vo-takes.json` and the old VO ids.

## 2. Scene data and timeline (design D5, D7)

- [x] 2.1 Extend `src/data/types/cinematic.ts`: `card.subtext`, `props.phone` and `props.tablet`, `marks.phone` and
      `marks.tablet`, the `phone` and `feed` blocks, `moves[].line` optional (with `at` from the shot's start), and the
      `tap` move kind. Add the validator checks from design D7. Verify with new cases in `src/data/types/cinematic.test.ts`
      for each check, passing and failing.
- [x] 2.2 Teach the timeline (`topsideCallTimeline.ts`) the phone state (ringing, answered with running time, ended),
      the feed's expected clip time, moves without a line and the `tap` kind, and drop Hale's live face mark. Verify with
      tests in `topsideCallTimeline.test.ts`: the phone's state at each cue, the feed clock, a lineless move easing in and
      out, and reduced motion keeping the phone, feed and moves.
- [x] 2.3 Rewrite `src/data/cinematic/topside_call.json` with the card ("TAG HEADQUARTERS" / "TOKYO"), the 14 shots of
      design D5 with starting camera keys, focus keys, poses, looks, moves, and the phone and feed blocks (feed times as
      placeholders until task 4.2). Replace the shot A/B tests in `topsideCallTimeline.test.ts` with tests of the new
      spec: the first shot's phone in focus against a blurred room, no neighbouring shots sharing a framing, pauses only
      where the spec allows, and the ending. Verify with `npm test -- src/cinematic/topsideCallTimeline.test.ts
      src/data/types/cinematic.test.ts`.

## 3. Script and VO (design D9)

- [x] 3.1 Rewrite `src/data/dialogue/topside_call.json` with the 13 lines of design D5 (ids `topside_call_<speaker>_<nn>`,
      with direction notes), and point the scene data's line cues at them. Verify with the dialogue loading tests and
      `npm test -- src/cinematic/topsideCallTimeline.test.ts`.
- [x] 3.2 Record Hale's six lines in the `director` voice with `scripts/vo-generate.ts --ids ... --apply`, word-checked,
      and listen to each. Verify with `node --experimental-strip-types scripts/vo-check.ts <ids>`.
- [x] 3.3 Record Topside's six new plain takes into `scripts/vo-plain/`, rename the `two_weeks_topside_12` take to T7's
      id, and bake all seven with `scripts/topside-voice-bake.ts`. Verify that the bake's word check passes every clip.
- [x] 3.4 Delete the 20 retired clips from `public/assets/vo/` and the retired takes from `scripts/vo-plain/`, keeping
      `scripts/vo-takes.json`. Update Topside's row and line count in `docs/voice-casting-standard.md` and note Hale's
      phone lines. Verify with a grep for `two_weeks_` that finds only the history in `scripts/vo-takes.json` and the
      archive, and with `npm test -- src/cinematic/topsideCall.test.ts`.

## 4. The CAM 04 clip (design D4)

- [x] 4.1 Write `scripts/capture-cam04.mjs`: start a private playtest server, record
      `?debug&slot=scratch&jump=stinger_priya` headless through `playwright-core` with Playwright's video recording, then
      trim, scale to 640 × 360, pad the start with the first frame and encode H.264 MP4 with no audio into
      `public/assets/cinematic/cam04-feed.mp4`. It stops its server and browser when done. Verify the clip plays, shows
      the CAM 04 label and Priya rising, and is under 1 MB.
- [x] 4.2 Measure the clip's face turn and cut to static, write them into the scene data's `feed` block, and add a short
      note next to the stinger's docs (or `docs/PLAYTEST.md`) that the clip is re-captured whenever the stinger changes.
      Verify with `npm test -- src/data/types/cinematic.test.ts` (the feed checks of task 2.1).

## 5. Stage: one man, two props (design D2, D3, D6)

- [x] 5.1 Remove Hale from the stage and the asset list (`SCENE_BODIES`, `SCENE_PACKS`, his marks and speech acting).
      Verify with `npm test -- src/cinematic/topsideCall.test.ts` (updated: only Topside's body loads) and that the
      scene's load no longer requests Hale's body or mocap.
- [x] 5.2 Build the phone and tablet in the stage at their data placements: bodies, screens, the phone's canvas screen
      states and shake, the tablet's video texture with grain and scanlines, and the tablet's light while the feed plays.
      Load and free the video in `prepare()` and `dispose()`. Verify with tests in `topsideCall.test.ts` (a video load
      failure skips the scene; `dispose()` pauses the video and drops its source) and in the browser.
- [x] 5.3 Measure the coffee table's top and add `sitLeanTable` to `src/data/cast/topside/poses.json`, fitted in the
      scene so the right hand rests on the table beside the phone and the left forearm stays on the armrest, with the
      `surface` hand shape except the tapping finger. Add the `tap` move to the stage. Verify with
      `npm test -- src/actors/topsideBody.test.ts` (nothing through the mask in the new pose) and by measuring the hand's
      gap to the table in the scene, as two-weeks D5 did for the couch.

## 6. Sound (design D2, D8)

- [x] 6.1 Add the phone bus to the scene's audio graph and route Hale's lines through it. Verify with a test in
      `topsideCall.test.ts` that Hale's clips play on the phone bus and Topside's on the voice bus, and by ear that Hale
      is clear over the lounge track.
- [x] 6.2 Add the buzz, speaker click and call-end tone to `src/audio/sounds/cinematic.ts` following
      `docs/audio-assets.md`, credited in `CREDITS.md` if they need it, and cue them from the phone block. Verify with
      `npm test -- src/audio/` and by ear.

## 7. Framing and timing in the browser (design D5)

- [x] 7.1 Frame all 14 shots in a private playtest build: the slides and pans, the hand close-ups with the room blurred,
      shot 9 onto the tablet and shot 14 with the tablet's edge soft. Set the final shot and line times from the recorded
      VO. Verify that no frame shows empty space (the green-sky check of two-weeks D6), the validator passes, and the
      timeline tests pass.
- [x] 7.2 Check the ending: Priya faces the camera on the tablet in shot 14, his head tilts toward it, and the bass hit
      lands on the feed's cut to static. Check reduced motion and subtitles. Verify by watching the scene end to end in
      the playtest build and recording a short clip of it.

## 8. Lore and specs (design D10)

- [x] 8.1 Add the dated amendment to `docs/characters.md` (the call at TAG headquarters in Tokyo, the three earlier
      stations, TAG watching the feeds, the Halcyon kept docked) and update Topside's supporting-cast row. Verify that the
      outbreak timeline still reads in order and that no line in the file contradicts the new scene.

## 9. Integration

- [ ] 9.1 Run `npm run typecheck`, `npm test` and `npm run build`. Play the slice's credits from the stinger with
      `?slot=scratch&memprobe` and check that the scene's memory is freed after it and when Escape closes it mid-scene
      (spec `runtime-memory`). Close the browser and stop the server when done.

## Workflow follow-up

- On archive, rewrite the Purpose of `openspec/specs/post-credits-scene/spec.md`: it still describes Hale making the deal
  two weeks before.
- Archive the change after review, and verify the archived specs.
