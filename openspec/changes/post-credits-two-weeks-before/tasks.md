# Tasks

Suggested model per group: 1, 3, 4 and 7 on Sonnet (medium); 2 and 6 on Opus (high: rigs, rendering); 5 on Sonnet (high).

## 1. Story and credits records

- [x] 1.1 Add a dated amendment to `docs/characters.md`: Topside is the masked TAG figure Hale takes orders from, the
      trench expedition and its four cores, the first core reaching Lab B before day -10, and the second core riding down
      on the Halcyon. Add Topside to the supporting-cast table. Verify that the outbreak timeline still reads in order.
- [x] 1.2 Add `CREDITS.md` rows for Loft 16 interior (dasy444, Sketchfab Standard), Oni Mask (MadeByYeshe, CC BY 4.0)
      and Male Character in Suit (sthaarpit, CC BY 4.0). Add the three to `MODEL_CREDITS` in `src/ui/credits.ts`, add
      `tag-fm-02` to the music credits and the MUSIC & SOUND DESIGN card, and update `credits.test.ts` (count, accepted
      licences by name, track list). Verify with `npm test -- src/ui/credits.test.ts`.

## 2. Assets: room, mask and the masked man

- [x] 2.1 Convert the loft to `public/assets/cinematic/loft16.glb` (scale 0.39 to metres, cameras and lights dropped,
      textures at 1024/512 px per design D4) with a script in `scripts/`, keeping the source outside the repo. Verify the
      file size, a ceiling of about 3.3 m and a seat of about 0.4 m by loading it in a check script.
- [x] 2.2 Convert the oni mask to `public/assets/cinematic/oni_mask.glb` (metres, pivot at the centre of the back,
      front -Z, 512 px textures). Verify its size and orientation in the props preview or a check script.
- [x] 2.3 Prepare the suit body as `src/data/cast/topside/body.json`: decimate to about 40k tris, rig it through the body
      pipeline with finger and twist bones, and list it in `src/data/bodyModelFiles.ts`. Verify with the body-model
      tests and in the cast motion sandbox (`docs/cast-motion-sandbox.md`): arms, hands and cuffs bend cleanly.
- [x] 2.4 Fix the mask to Topside's head joint and hide or pull in the face so nothing pokes through. Verify in the cast
      motion sandbox while the head turns ±30° and tilts 10°.
- [x] 2.5 Author the `sitArmsOut` pose in `src/data/cast/topside/poses.json` (left arm on the armrest, right along the
      back: facing +z, the armrest is on his left), list it in `src/data/poseFiles.ts`, and check it against the loft couch's seat and back. Verify that pose
      loading passes and that there is no visible sinking from the four shot positions.

## 3. Audio: voice, music and bass hit

- [ ] 3.1 Add the `topside` speaker (`speakers.json` name "Topside", `voCast.ts` on `gemini-3.8-flash-tts`) and write
      the lines in `src/data/dialogue/two_weeks_before.json` for Topside and `director`. Verify with
      `npm test -- scripts/lib/voCast.test.ts` and the dialogue loader tests.
- [ ] 3.2 Audition `Iapetus` and `Alnilam` on two Topside lines, have the user pick one, and record every Topside line
      (one per request) and Hale's new lines on his pinned model. Verify with `scripts/vo-trace.ts`: no clip off its
      speaker's model.
- [ ] 3.3 Write `scripts/topside-voice-bake.ts` (design D8): pitch down with formants kept, the mask filter, a 25% blend
      of the unmasked signal, the VO tail, and a word check on every output that refuses to ship a failing clip. Tune the
      pitch with the user. Verify that every Topside clip passes `scripts/vo-check.ts`.
- [ ] 3.4 Document the borrowed voice and the bake chain in `docs/voice-casting-standard.md` (§2 row, §5 chain). Verify
      that the doc's command runs as written.
- [ ] 3.5 Render `tag-fm-02` with the TAG FM renderer (slower, darker, quoting the 01 hook) and document it in
      `public/assets/audio/music/tag-fm/README.md`. Generate the bass hit. Register both in a new
      `src/audio/sounds/cinematic.ts`, listed in the sounds index, which also names the existing Commons murmur bed
      (`ambCommons`) as the scene's crowd beyond the shoji (design D9). Verify with `npm run typecheck` and the sound-registry
      tests.

## 4. Scene data and timeline

- [ ] 4.1 Write `src/data/cinematic/two_weeks_before.json`: staging (design D5), shots with camera and focus keys
      (design D6), line cues, the head tilt and the bass-hit time. Add a validator. Verify with a unit test that rejects
      an unknown line id and keys out of order.
- [ ] 4.2 Write `src/cinematic/twoWeeksBeforeTimeline.ts`: pure sampling of camera pose, focus distance and range, bokeh
      scale, active line and cues at time t, with the reduced-motion form holding each shot's last camera key. Verify
      with `twoWeeksBeforeTimeline.test.ts`: blur clears as the arc ends, B's focus lands before Hale's line, reduced
      motion never moves the camera within a shot, and the bass hit and black fall on the same time.

## 5. Scene module and the credits hook

- [ ] 5.1 Build `src/cinematic/twoWeeksBefore.ts` with `prepare()` (loads assets, compiles shaders, 20 s ceiling) and
      `play(signal)` (renderer on `#game`, depth of field plus tone-map and vignette, the two bodies with jaw and gestures
      from `planSpeech`, subtitles, its own audio graph with the muffled crowd bus (design D9), the light rig of design D6
      including the shoji spots and their rendered lattice maps, everything scheduled on the audio clock), and dispose on end or
      abort. Verify with a test that aborting frees every resource it created.
- [ ] 5.2 Add the `interlude` hook to `EndCredits.show` and `runSequence` (design D2): wait for it between the last
      headline card and the scroll, hide the visor during it, abort it from `hide()`, and skip it on rejection. Verify with
      credits tests: the scroll starts after the interlude resolves, and on rejection; Escape aborts it.
- [ ] 5.3 In `src/app/shell.ts`, pass the interlude only on `endSlice`'s `fromSlice` path, start `prepare()` when those
      credits open, fade the surveillance score as the last card fades, and release the menu theme hold when the
      interlude ends. Verify with shell tests, or a DOM test, that title-menu credits run no interlude and the music cues
      fire in order.

## 6. Staging, camera and look in the browser

- [ ] 6.1 Add `?debug&jump=two_weeks_before` (or a sandbox page) that plays the scene alone. Verify that it opens from a
      `npm run playtest:serve` build.
- [ ] 6.2 Place the bodies, add the fourth wall and lighting (design D6: real area and lantern lights from every glowing
      surface; the staging preview `previews/topside/stage.ts` has the starting rig, local only), and tune the four shots, the focus pull and the close-up in
      the browser. Verify with screenshots of A (settled), B (before and after the pull), A' and C for the user to review,
      with no empty space in any frame.
- [ ] 6.3 Check the scene on Low quality and with reduced motion. Verify the frame time on Low, and that no camera moves
      with reduced motion while the focus changes still play.
- [ ] 6.4 Measure memory with `?slot=scratch&memprobe` across a full run. Verify that the scene's textures, geometry and
      audio are released after the scroll starts (the `runtime-memory` spec).

## 7. End to end

- [ ] 7.1 Play the slice's ending through (`?debug&jump=stinger_priya`): stinger, cards, scene, scroll, title. Verify the
      `end-credits` and `post-credits-scene` scenarios: the score fades before the card, there is black between the card
      and the loft, the bass hit and black land together, "Pressure" carries the scroll, and Escape mid-scene shows the
      main menu.
- [ ] 7.2 Add the cinematic row to the content map in `AGENTS.md` ("A post-credits scene" →
      `src/data/cinematic/<scene>.json`, `src/cinematic/`). Run `npm run typecheck` and `npm test`.

## Workflow follow-up

- Archive the change once the scene is reviewed in the browser and merged.
