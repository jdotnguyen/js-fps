# Design

## Context

See proposal.md (Why) and the specs in this change. The scene this replaces is built by the archived change
`post-credits-two-weeks-before`, whose design (cited below as `two-weeks D<n>`) still holds for anything not changed
here: loading and freeing (D1-D3), the loft, fourth wall and lighting (D4, D6 "Lighting"), Topside's body, mask and couch
poses (D4, D5), depth of field and bokeh scaling (D6), set movements (D7) and the masked voice bake (D8).

The facts that shape this change:

- **The session is gone when the scene plays** (two-weeks D1). The tablet cannot render the medical bay live, so its feed
  must be a recording.
- **The stinger can be reached directly.** `?debug&jump=stinger_priya` restores R08 and plays CAM 04 (slice-stinger
  spec). The production playtest build serves `?debug` and `?slot=scratch` (AGENTS.md, Shared Machine).
- **No video plays anywhere in the game yet.** Nothing uses `THREE.VideoTexture`.
- **Set movements hang off a line** (`moves[].line` in `src/data/types/cinematic.ts`). Several new shots have no line:
  the ringing phone, the hand close-ups, the last beat.
- **Pose changes on a cut already work.** `sitUpright` switches in with no blend on the cut to shot C (two-weeks D5).
- **The coffee table is part of the loft model** (x about -1.10 to +0.20, between the couch and where Hale stood). Its
  top height and depth have not been measured.

## Goals / Non-Goals

**Goals**

- One person on screen, with every reach done across a cut, so the change needs poses, not new animation.
- The tablet plays the same picture the player saw in the stinger, timed so Priya faces the camera in the last shot.
- Keep the scene's data-led timeline: shots, props and cues are data, checked by the validator.

**Non-Goals**

- No live rendering of the station, and no second scene or general video system.
- No new body or imported model for Hale, and no change to Hale anywhere in the slice.
- No change to when the scene plays, how it loads, or how Escape and the credits' music behave (end-credits spec).

## Decisions

### D1. Rename the scene to "topside call"

The module, data, dialogue, styles and sound ids are renamed: `src/cinematic/twoWeeksBefore*.ts` become
`src/cinematic/topsideCall*.ts`, `two_weeks_before.json` becomes `topside_call.json` in `src/data/cinematic/` and
`src/data/dialogue/`, `twoWeeks.css` becomes `topsideCall.css`, and the sounds `twoWeeksLounge` and `twoWeeksBassHit`
become `topsideLounge` and `topsideBassHit`. The rename is done first, on its own, with no change in behaviour, so its
diff can be reviewed apart from the rewrite. Code comments that cite `post-credits-two-weeks-before D<n>` keep citing it:
the archive is history and is not edited.

*Alternative:* keep the old names. Rejected: every file would name a scene that no longer exists.

### D2. Hale is a voice on a phone bus, filtered at runtime

Hale's body, his mocap pack, his marks (`haleHead`), the live face mark and `planSpeech` for him leave the stage and the
asset list (`SCENE_BODIES` becomes `['topside']`, `SCENE_PACKS` empty). His lines play on a new `phone` bus in the
scene's own audio graph: highpass at 300 Hz, lowpass at 3.4 kHz, a +4 dB peak near 1.5 kHz, a light waveshaper and a
compressor, into the voice bus. The shipped clips are plain, so they pass the word check like every other line.

*Alternative:* bake the phone sound into the clips, like the Halcyon call (`scripts/cold-open-bake.ts`). Rejected: a
bake step to maintain for six short lines, and the runtime filter can be tuned by ear in the browser.

### D3. The phone and tablet are built in code, with canvas and video screens

Both props are simple rounded slabs built in the stage: the phone about 72 × 150 × 8 mm, lying flat; the tablet about
250 × 175 × 7 mm on a small angled stand, facing the couch. Their screens are separate meshes with emissive maps:

- **Phone:** a `CanvasTexture` redrawn when its state changes and once a second while a call runs. Ringing shows
  "THALASSA DEEP" over "DIR. HALE" with the TAG mark; answered shows the running time; ended shows "CALL ENDED". While
  ringing, the phone shakes on the table in short bursts in time with the buzz.
- **Tablet:** dark until the feed starts, then a `VideoTexture` of the CAM 04 clip (D4), through a small shader that adds
  grain and scanline flicker, so a held frame still reads as a live feed.

The tablet lights the mask with a weak cool `RectAreaLight` at its screen, on only while the feed plays, its intensity
jittered slightly with the grain. Both props cast and receive shadows.

*Alternative:* imported phone and tablet models (`docs/imported-props.md`). Rejected: the screens must be generated
anyway, the bodies are a few boxes, and imports add licences and texture budget for no visible gain at this blur.

### D4. The CAM 04 clip is recorded from the production build

A script, `scripts/capture-cam04.mjs`, starts a private playtest server (AGENTS.md, Shared Machine), opens
`?debug&slot=scratch&jump=stinger_priya` in a headless browser through `playwright-core`, records the page with
Playwright's video recording (so any DOM label of the feed is in the picture), and stops at the cut to static plus a
second. ffmpeg then trims it, scales it to 640 × 360, pads the start with the first frame (`tpad=start_mode=clone`) so
the clip can be playing for the whole tablet section, and encodes H.264 MP4 at about 24 fps with no audio, under 1 MB.
The output is `public/assets/cinematic/cam04-feed.mp4`. The script also writes the clip's key times (the rise, the face
turn and the cut to static) into the scene data's `feed` block, measured by hand once and checked in the browser.

The scene loads it as a muted, `playsInline` `<video>` in `prepare()`, waiting for `canplaythrough`, and frees it in
`dispose()` (pause, drop the source, `load()`), so the freeing rule in the spec covers it. A load failure skips the
scene, like any other asset (spec "The scene loads without a visible stall").

The timeline owns the clock: each frame, the expected clip time is the scene time minus `feed.start`, and the video is
re-seeked when it drifts more than 0.1 s. That keeps the face turn on its mark in the last shot even if the browser
stalls.

*Alternatives:* render a fake feed in the scene with Priya's body. Rejected: it needs her body, R08's glass and gore in
the scene, and would never match the stinger exactly. An image sequence: larger and more code than one video.

### D5. Script and shot list

Line ids are `topside_call_<speaker>_<nn>`. T = Topside, H = Hale on the phone.

| Id | Line |
|---|---|
| H1 | Can you hear me? It's out of Lab B. It's in Medical. You have to pull us out. |
| T1 | Good morning, Director. |
| H2 | Clear the Halcyon to leave. Now. |
| T2 | How many are dead? |
| H3 | I don't know. Twelve. More. |
| T3 | And how many got up again? |
| H4 | ...What? |
| T4 | Kessler Deep. Anvil. Meridian. Everyone died. Nobody got up. |
| T5 | Thalassa is a success. |
| H5 | You told me it was routine. |
| T6 | It will be. The Halcyon stays docked. |
| H6 | Please— |
| T7 | Thank you, Director. TAG appreciates you. |

Shot list. Times are starting values in seconds from the start of the card; the recorded VO sets the final ones.

| # | Shot | Start | Pose | What happens | Focus |
|---|---|---|---|---|---|
| — | Card | 0 | — | "TAG HEADQUARTERS" / "TOKYO"; the buzz starts on black at about 3.0 | — |
| 1 | Phone macro, slow slide left | 4.0 | sitArmsOut | Phone ringing and shaking, screen lit | Phone sharp, room a blur |
| 2 | Wide, slow pan right | 10.0 | sitArmsOut | He sits still and lets it ring; looks at the phone | Mask |
| 3 | Hand close-up | 15.0 | sitLeanTable | His finger taps the phone at about 1.2: buzz stops, speaker click | Hand |
| 4 | Phone, low, mask behind | 17.5 | sitLeanTable | H1 | Pulls from the phone to the mask over H1 |
| 5 | Single, slow slide | 23.5 | sitArmsOut | T1 | Mask |
| 6 | Phone, second angle | 25.5 | sitArmsOut | H2 | Phone, mask soft |
| 7 | Tighter single, push in | 28.0 | sitArmsOut | T2, H3, T3 | Mask |
| 8 | Left hand on the armrest | 35.0 | sitArmsOut | Pause; fingers lift and settle; H4 | Hand |
| 9 | Past his shoulder onto the tablet | 38.5 | sitLeanTable | The feed starts on the cut; T4 | Tablet; horn and shoulder soft in front |
| 10 | Tablet-lit single | 45.0 | sitLeanTable | T5 | Mask |
| 11 | Phone | 48.0 | sitLeanTable | H5 | Phone |
| 12 | Single, side slide | 50.6 | sitLeanTable | T6, then H6 | Mask |
| 13 | Hand close-up | 55.0 | sitLeanTable | T7; his finger ends the call as it finishes: call-end tone | Hand |
| 14 | Close-up on the mask, push in | 59.2 | sitUpright | No words. On the tablet Priya faces the camera; he tilts his head toward it | Mask, tablet edge soft |
| — | Bass hit, black | about 64.5 | — | On the feed's cut to static | — |

- **Shot 9's camera** reuses the old shot B position behind his left shoulder (two-weeks D6), aimed down at the tablet.
- **Shot 14** keeps the old shot C camera. The tablet sits just off the lens's axis, so his tilt toward it reads as a tilt
  toward the viewer, and its edge is soft in the bottom corner.
- **No two neighbouring shots share a framing**, which the validator already checks.
- **His look target** is `phone` in shots 1-8 and 11, `tablet` in 9, 10, 12 and 13, and none in 14 (two-weeks D6, "No
  look target").
- About 64.5 s to the bass hit, against 76.5 s now.

### D6. Poses: one new lean, switched on cuts

`sitLeanTable` is added to `src/data/cast/topside/poses.json`: he leans forward from the couch, his left forearm still
on the armrest, his right hand on the table beside the phone with the index finger free to tap. Its contact is fitted in
the scene as `sitArmsOut` was (two-weeks D5), with the table height measured first. `sitArmsOut` and `sitUpright` stay as
they are. The hand close-ups and the tablet shots use the lean. A shot has one pose, so a change can only happen on a cut.
`handPhysics.ts` gives the lean the `surface`
hand shape except for the tapping finger.

*Alternative:* a separate pose for watching the tablet. Deferred: the lean with a look target at the tablet may be
enough, and is checked in the browser first.

### D7. Data: card subtext, props, feed and moves without a line

`src/data/types/cinematic.ts` gains:

- `card.subtext` (optional): a second, smaller line under the card's text.
- `marks.phone`, `marks.tablet`: their positions on the table, and the props' placement (`props.phone`, `props.tablet`:
  position and yaw).
- `phone`: `{ ring, answer, end }`, scene times. The validator checks that `ring` is before the first shot, that
  `answer` and `end` fall in hand close-up shots, that no Hale line starts before `answer`, and that `end` falls after
  T7's start and within its last 0.3 s.
- `feed`: `{ start, faceAt, staticAt }`, where `start` is a scene time and the other two are clip times. The validator
  checks that the face turn falls in the last shot before its head tilt, and that the bass hit is within 0.2 s of the
  cut to static.
- `moves[].line` becomes optional. Without it, `at` counts from the shot's start. A new kind, `tap`, curls the right
  index finger by its degrees and back, for shots 3 and 13. Shot 8's finger lift reuses `lift`.

### D8. Sounds

Three sounds are added to `src/audio/sounds/cinematic.ts`, made by the order in `docs/audio-assets.md`: the phone's buzz
on a wooden table (a short loop, played in bursts with a gap), the speaker click and the call-end tone. They play on the
scene's SFX bus. The lounge track and the crowd stay as they are. The bass hit, the music and the crowd stop together, as
before. Amended 2026-11-30: the lounge track fades out over `musicFadeOut` seconds, reaching silence on the cut to the
last shot; the crowd still runs to the bass hit.

### D9. VO

- **Hale:** six new lines in the `director` voice on its pinned model, made with `scripts/vo-generate.ts` and
  word-checked as usual (`docs/voice-casting-standard.md`).
- **Topside:** seven lines. New plain takes go in `scripts/vo-plain/` and are baked by `scripts/topside-voice-bake.ts`.
  T7 has the same words as the old `two_weeks_topside_12`, so its plain take is renamed, not recorded again.
- **Retired:** the 20 old clips in `public/assets/vo/` and the old plain takes are deleted. `scripts/vo-takes.json` is a
  history and keeps its old entries.

### D10. Lore

`docs/characters.md` gets a new amendment, dated when this lands: the masked man takes Hale's call at TAG headquarters
in Tokyo at the end of the slice; Thalassa is the fourth station, after Kessler Deep, Anvil and Meridian, where everyone
died and nobody got up; TAG watches the station's feeds; the Halcyon stays docked. The 2026-11-29 amendment's facts (the
expedition, the warm core, Hale's deal for a seat topside) stay true but are no longer shown. The supporting-cast row
for Topside is updated to the new scene and lines.

## Risks / Trade-offs

- [The recorded feed goes stale when the stinger changes] → The capture is one script run; the tasks note it in
  `docs/` next to the stinger, and the feed's key times are checked against the clip by a test of the data.
- [The clip's key times are measured by hand] → They are checked in the browser in the last shot, and the validator
  ties them to the bass hit and the head tilt, so a wrong value fails loudly.
- [Video decoding stalls or drifts on a slow machine] → The timeline re-seeks on drift (D4); the clip is small.
- [The lean pose shows the hand in or above the table] → Fitted and measured in the scene, as the couch poses were.
- [The phone filter makes Hale hard to understand over the lounge track] → Tuned by ear; the spec requires him to be
  clearly heard.
- [Removing Hale loses the old scene's best shot] → Accepted at the user's request; the hand and phone close-ups carry
  the shallow-focus look instead.

## Migration Plan

The scene ships whole: the rename lands first with no behaviour change, then the rewrite. Rolling back is reverting the
change's commits; the old VO clips come back with them from git.

## Open Questions

- The exact phone and tablet screen designs (layout, type, colours), settled in the browser.
- Whether a faint city ambience outside the shoji helps "Tokyo" read, beyond the card.
- The final shot times, from the recorded VO.

## Implementation notes (2026-11-30, overnight build)

Where the build departs from the decisions above, and why. Each is for review.

- **The coffee table moves (D3, D6).** Measured, its top is at y 0.42 and its near edge 0.84 m beyond the seat's front:
  out of reach of a man on the couch, even leaning hard. The stage moves the table, and the pot, plate and plant on it,
  0.45 m toward the couch (`TABLE` in `topsideCallStage.ts`), which leaves his toes just clear of its base.
- **The lean (D6).** `sitLeanTable` sits him forward with his elbows over his knees and his head up; the right hand rests
  on its fingertips at the table's edge beside the phone. The left forearm rests over the left thigh, not on the
  armrest, which a forward lean takes out of reach. The index finger is held up off the phone and the tap curls it down;
  the phone is placed, and its answer and end buttons drawn, where the finger lands. A change of look target now also
  settles across the cut, as a pose change does, so the turn of his shoulders never drags the hand across the table.
- **The CAM 04 clip (D4).** The stinger's face turn comes about 11 s after the body first stirs, but the scene needs the
  turn some 23 s after the tablet shot starts. The clip therefore plays at speed through the tablet shot (she stirs and
  begins to rise), holds a frame while the tablet is out of view, and plays on to the face turn and the static. It also
  ships as VP9 WebM beside the H.264 MP4, as the splash videos do, for browsers without H.264.
- **The ending (D5).** The face turn is 3.0 s into the last shot, the tilt starts 0.4 s later and lasts 0.8 s, and the
  bass hit comes 0.1 s after the cut to static, which is 1.2 s after the face turn as the stinger has it. The last shot
  keeps the old shot C camera, straight on at the mask's height; the tablet, at table height, cannot be in that frame,
  so only its light is. The spec's "the tablet soft in the frame" is not met.
- **The call-end tone (D8)** is rendered by `scripts/cinematic-audio-render.ts`: the text-to-sound generator made the
  three beeps as one long tone. The buzz and the speaker click are generated (no CC0 recording turned up).
- **Timing.** The recorded lines are longer than the estimates: the bass hit is at 68.2 s, not 64.5 s.
