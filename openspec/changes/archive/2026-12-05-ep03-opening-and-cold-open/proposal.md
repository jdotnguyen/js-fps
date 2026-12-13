# Proposal

## Why

Episode 3 ("Surface Relay") is ready to begin staged production without interfering with the active Episode 2 changes in flight. Following the same pattern used when Episode 2 began (`ep02-sub-descent-cinematic`), introducing Episode 3 as a `comingSoon` episode with its Meridian cold-open radio call and its Giles & Okafor Main Stairwell opening cutscene lets us record, bake, direct, and visually review the opening in isolation before building Episode 3's playable stairwell and upper-deck levels.

## What Changes

- Register Episode 3 (`ep03`, title `"Surface Relay"`, status `"comingSoon"`) in `src/data/episodes/ep03/episode.json` with `coldOpen: true` and `openingCinematic: "main_stairwell"`, leaving `artShot` and playable level data for the later level-building change so Episode 2's ending flow stays untouched.
- Add Episode 3's cold-open radio call from **Station Meridian** (`FOUR MONTHS LATER`, `gapDays: 120`): two new radio-only speakers (`meridian_comms` and `meridian_recovery` on `gemini-3.8-flash-tts`), baked into a single radio clip (`coldOpenCallEp03`) that lets the caller finish their angry/terrified lines before a metal tear, `B-47`'s roar, and layered credited screams clip the mic with rapid carrier stutter into a hard cut and squelch.
- Broaden the `cold-open` spec and subtitle rendering so a cold open can end on a hard cut after a finished line/breach (rather than forcing every episode to cut mid-word) and display unprefixed non-speech sound captions (`[ roar, screaming ]`) when subtitles are on.
- Build Episode 3's 3D opening cinematic (`main_stairwell`, ~50–55 s) on the shared `CinematicPlayer`, registered in `src/app/openingCinematic.ts`, with a standalone sandbox page (`sandbox/main-stairwell.html`) for shot-by-shot review:
  - Context overlap reusing Episode 2's already-recorded `R16a` clips (`wing_train_jay_02`, `wing_train_okafor_02`, `wing_heins_train_03`) from Giles & Okafor's stairwell landing perspective (Jay and Heins radio-filtered, Okafor live on stage).
  - Giles lays out the six-deck climb past the hung-up dead lift; a deep rumble and subtle shake are dismissed as the Juggernaut down in the concourse.
  - A sharp motion-alert chirp pulls their eyes to the wall surveillance terminal, whose live `cameraFeedGl` CCTV screen shows the real 3D Vault A Stalker charging toward their stairwell door.
  - A heavy metallic slam rocks the pressure door with a muffled Stalker roar; the calm Station PA announces bulkhead integrity at `80%` (establishing the percentage-degradation countdown for Episode 3 gameplay), a second slam hits, and Giles orders Okafor up the stairs on a hard cut to black.
- Record the new dialogue VO for Meridian (`meridian_comms`, `meridian_recovery`), Giles & Okafor's new stairwell lines (one shared `gemini-2.5-flash-preview-tts` batch), and the Station PA bulkhead-integrity line (`Gacrux`, `gemini-3.1-flash-tts-preview`).

## Capabilities

### New Capabilities
- `main-stairwell-scene`: Episode 3's 3D opening cutscene in the Main Stairwell — staging, lighting, depth of field, context overlap with Episode 2's `R16a` radio call, live Stalker CCTV reveal, pressure-door impact and PA integrity warning, sound design, reduced-motion/flashing behavior, and standalone sandbox review.

### Modified Capabilities
- `cold-open`: Extend the cold-open ladder with Episode 3's Meridian call (`FOUR MONTHS LATER`), allow a call to end on a hard cut and squelch after a breach/finished line as well as mid-word, and support unprefixed non-speech sound captions when subtitles are on.

## Impact

- **New isolated Episode 3 data & modules:** `src/data/episodes/ep03/` (`episode.json`, `coldOpen.json`, `coldOpenCall.json`, `dialogue/cold_open.json`, `dialogue/main_stairwell.json`, `cinematic/main_stairwell.json`), `src/cinematic/mainStairwell*.ts`, `src/sandbox/mainStairwellSandbox.ts`, `sandbox/main-stairwell.html`, `public/assets/audio/ambience/cold-open-call-ep03.mp3`, and new VO clips in `public/assets/vo/`.
- **Minimal shared touchpoints (no overlap with active Episode 2 gameplay/level/cinematic work):**
  - `src/app/openingCinematic.ts` (register `main_stairwell` lazy factory)
  - `src/audio/sounds/coldOpen.ts` (register `coldOpenCallEp03`)
  - `scripts/cold-open-bake.ts` (add `ep03` bake with SFX mix, mic overdrive, rapid carrier stutter, and unprefixed caption cue support)
  - `src/ui/coldOpen.ts`, `src/ui/styles/coldOpen.css`, `src/data/types/coldOpen.ts` (support optional unprefixed `caption` cues alongside `gap`)
  - `src/data/dialogue/speakers.json`, `scripts/lib/voCast.ts`, `scripts/vo-takes.json`, `docs/voice-casting-standard.md` (add `meridian_comms` and `meridian_recovery` + record new takes)
  - `src/data/types/episode.test.ts` (update shipped-manifest assertion for `ep03` `comingSoon`)
- **Non-goals (deferred to later Episode 3 changes):** Playable Episode 3 stairwell/Conservatory/Relay level, playable first-person Okafor setup, Episode 3 credits, and final `artShot` capture from the playable stairwell room.
