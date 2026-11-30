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
- [x] 2.6 Author the `sitUpright` pose for shot C in `src/data/cast/topside/poses.json` (design D5: back off the
      cushion, spine and neck straight, head facing +z and level, left forearm on the armrest, right hand on the right
      thigh). Verify that pose loading passes, his seat sits on the cushion with no sinking, and the mask faces +z within
      a few degrees of level.

## 3. Audio: voice, music and bass hit

- [x] 3.1 Add the `topside` speaker (`speakers.json` name "Topside", `voCast.ts` on `gemini-3.8-flash-tts`) and write
      the lines in `src/data/dialogue/two_weeks_before.json` for Topside and `director`. Verify with
      `npm test -- scripts/lib/voCast.test.ts` and the dialogue loader tests.
- [x] 3.2 Audition `Iapetus` and `Alnilam` on two Topside lines, have the user pick one, and record every Topside line
      (one per request) and Hale's new lines on his pinned model. Verify with `scripts/vo-trace.ts`: no clip off its
      speaker's model.
- [x] 3.3 Write `scripts/topside-voice-bake.ts` (design D8): pitch down with formants kept, the mask filter, a 25% blend
      of the unmasked signal, the VO tail, and a word check on every output that refuses to ship a failing clip. Tune the
      pitch with the user. Verify that every Topside clip passes `scripts/vo-check.ts`.
- [x] 3.4 Document the borrowed voice and the bake chain in `docs/voice-casting-standard.md` (§2 row, §5 chain). Verify
      that the doc's command runs as written.
- [x] 3.5 Render `tag-fm-02` with a new TypeScript renderer (design D9; slower, darker, quoting the 01 hook) and document it in
      `public/assets/audio/music/tag-fm/README.md`. Generate the bass hit. Register both in a new
      `src/audio/sounds/cinematic.ts`, listed in the sounds index, which also names the existing Commons murmur bed
      (`ambCommons`) as the scene's crowd beyond the shoji (design D9). Verify with `npm run typecheck` and the sound-registry
      tests.

## 4. Scene data and timeline

- [x] 4.1 Write `src/data/cinematic/two_weeks_before.json`: staging (design D5), shots with camera and focus keys
      (design D6), line cues, the head tilt, Topside's pose for each shot (`sitUpright` from the cut to C) and the
      bass-hit time. Add a validator. Verify with a unit test that rejects
      an unknown line id and keys out of order.
- [x] 4.2 Write `src/cinematic/twoWeeksBeforeTimeline.ts`: pure sampling of camera pose, focus distance and range, bokeh
      scale, active line and cues at time t, with the reduced-motion form holding each shot's last camera key. Verify
      with `twoWeeksBeforeTimeline.test.ts`: blur clears as the arc ends, B's focus lands before Hale's line, reduced
      motion never moves the camera within a shot, and the bass hit and black fall on the same time.

Added 2026-11-29: the revised shot list (design D5, D6, D7: more angles, tighter timing, movement over the shoulder).
4.3 on Sonnet (medium); 4.4 on Sonnet (high); 4.5 on Opus (high, camera and staging in the browser).

- [x] 4.3 Rewrite `src/data/cinematic/two_weeks_before.json` to the revised shot list (design D6): Hale's new mark (D5),
      the 14 shots on the M, T, T+, B and C framings with their lenses, line times with the 0.5 s gaps and the three
      deliberate pauses, the bass hit at about 76.5 s, and focus keys that pull only on the first cut to B (0.6 s). Make
      the validator reject two shots in a row with the same camera, and add that case to `cinematic.test.ts`. Update the
      tests that name the old shots and times (`cinematic.test.ts`, `twoWeeksBeforeTimeline.test.ts`). Verify with those
      tests: every recording still ends before the next line and before its cut, and B's first pull lands before H2.
- [x] 4.4 Add the masked man's set movements (design D7): a per-shot list in the scene data (line, time into it,
      duration, head turn, tilt or nod in degrees, or the left hand's lift), checked by the validator, sampled by the
      timeline, and applied by the stage after the pose and look, as the head tilt is. Turn his speech arm gestures off.
      Author the starting set (T3, T6, T7, T9, T11). Verify with unit tests (an entry past its shot is rejected; the
      sample eases in and out; reduced motion keeps them). In the probe, check that his arms stay on the cushions while he
      speaks, and that the hand lift returns to the armrest.
- [x] 4.5 Frame the revised shots in the browser with the probe (`previews/topside/probe.ts`, local): M centred on the
      mask with Hale's shoulder at the right edge, T and T+ from Hale's eyeline, B on the longer lens, and Hale's feet on
      the floor at his new mark. Check that Hale's head and shoulder visibly move on H1, H4, H5 and H7 in the master.
      Verify with a contact sheet of every shot's first and last frame for the user to review, with no empty space in any
      frame.

## 5. Scene module and the credits hook

- [x] 5.1 Build `src/cinematic/twoWeeksBefore.ts` with `prepare()` (loads assets, compiles shaders, 20 s ceiling) and
      `play(signal)` (renderer on `#game`, depth of field plus tone-map and vignette, the two bodies with jaw and gestures
      from `planSpeech`, Topside switched to `sitUpright` with no blend and his look target cleared on the cut to C, subtitles, its own audio graph with the muffled crowd bus (design D9), the light rig of design D6
      including the shoji spots and their rendered lattice maps, everything scheduled on the audio clock), and dispose on end or
      abort. Verify with a test that aborting frees every resource it created.
- [x] 5.2 Add the `interlude` hook to `EndCredits.show` and `runSequence` (design D2): wait for it between the last
      headline card and the scroll, hide the visor during it, abort it from `hide()`, and skip it on rejection. Verify with
      credits tests: the scroll starts after the interlude resolves, and on rejection; Escape aborts it.
- [x] 5.3 In `src/app/shell.ts`, pass the interlude only on `endSlice`'s `fromSlice` path, start `prepare()` when those
      credits open, fade the surveillance score as the last card fades, and release the menu theme hold when the
      interlude ends. Verify with shell tests, or a DOM test, that title-menu credits run no interlude and the music cues
      fire in order.

## 6. Staging, camera and look in the browser

- [x] 6.1 ~~Add `?debug&jump=two_weeks_before` (or a sandbox page) that plays the scene alone. Verify that it opens from a
      `npm run playtest:serve` build.~~ **Dropped 2026-11-29:** not built. The user reviewed the scene through
      `?debug&jump=stinger_priya` (7.1), which plays the ending into it.
- [x] 6.2 Place the bodies, add the fourth wall and lighting (design D6: real area and lantern lights from every glowing
      surface; the staging preview `previews/topside/stage.ts` has the starting rig, local only), and tune the framings
      (M, T, T+, B and C; framed first in 4.5), the focus pull and the close-up in the browser. Verify with screenshots
      of A (settled), B (before and after the first pull), each other framing and C for the user to review, with no empty
      space in any frame. The fourth wall's plane was built in 4.5 (design D6). The user reviewed the scene in the browser
      on 2026-11-29 and accepted the room as lit, with no doorway, after the focus on Hale was made to follow his face.
- [x] 6.3 Check the scene on Low quality and with reduced motion. Verify the frame time on Low, and that no camera moves
      with reduced motion while the focus changes still play. Marked complete at the user's request on 2026-11-29; the
      Low-quality frame time was not measured separately.
- [x] 6.4 Measure memory with `?slot=scratch&memprobe` across a full run. Verify that the scene's textures, geometry and
      audio are released after the scroll starts (the `runtime-memory` spec). Marked complete at the user's request on
      2026-11-29; no memprobe run was made. The scene tests check that ending or aborting it frees everything it made.

## 7. End to end

- [x] 7.1 Play the slice's ending through (`?debug&jump=stinger_priya`): stinger, cards, scene, scroll, title. Verify the
      `end-credits` and `post-credits-scene` scenarios: the score fades before the card, there is black between the card
      and the loft, the bass hit and black land together, "Pressure" carries the scroll, and Escape mid-scene shows the
      main menu. The user played the ending through on 2026-11-29.
- [x] 7.2 Add the cinematic row to the content map in `AGENTS.md` ("A post-credits scene" →
      `src/data/cinematic/<scene>.json`, `src/cinematic/`). Run `npm run typecheck` and `npm test`. Done 2026-11-29: the
      row is added, and the change's own tests pass (scene, timeline, data, credits, credits run, title idle, voice cast).
      The full suite was not run. The typecheck's only error is in `src/actors/gore.test.ts`, from other uncommitted work.

## Workflow follow-up

- Archive the change once the scene is reviewed in the browser and merged.
