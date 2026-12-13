# Design

## Context

See `proposal.md` for motivation and scope. The codebase already supports staged episode development:
- `src/data/types/episode.ts` permits a `comingSoon` manifest to carry `coldOpen: true` and `openingCinematic`, and omits `level`, `card`, `startLoadout`, and `playerBody` until the episode becomes playable.
- `src/app/shell.ts` ignores `comingSoon` episodes when Episode 2's credits end, so adding `ep03` as `comingSoon` leaves Episode 2 untouched.
- `src/app/episodes.ts` and `src/app/coldOpens.ts` auto-discover `src/data/episodes/*/episode.json`, `coldOpen.json`, and `coldOpenCall.json` via Vite globs.
- `src/data/types/coldOpen.ts` already parses `"FOUR MONTHS LATER"` as `120` days (`cardGapDays`).
- `src/cinematic/player.ts` (`CinematicPlayer`) provides the shared lifecycle (prepare, warm-up compile, audio-clock playback, subtitles, skip, full disposal), and `src/render/cameraFeedGl.ts` provides live CCTV render-target feeds already used by `topsideCall` and `securityRoom`.
- All three overlapping Episode 2 `R16a` clips (`wing_train_jay_02.mp3`, `wing_train_okafor_02.mp3`, `wing_heins_train_03.mp3`) already exist as plain VO in `public/assets/vo/`.
- Giles (`src/data/cast/giles/`), Okafor (`src/data/cast/okafor/`), and the Vault A Stalker (`src/data/creatures/stalker/`) already have full rigged 3D assets.

## Goals / Non-Goals

**Goals:**
- Ship `ep03` (`"Surface Relay"`) as a valid `comingSoon` episode with its Meridian cold open and `main_stairwell` opening cinematic ready to play/review without touching active Episode 2 gameplay, level, or ending work.
- Extend the cold-open bake and UI cleanly to support Meridian's non-mid-word breach ending (metal tear + `B-47` roar + layered credited screams with mic overdrive and rapid carrier stutter) and unprefixed non-speech sound captions.
- Build `main_stairwell` on `CinematicPlayer` + `cameraFeedGl` with full memory disposal, zero runtime shader compiles, and a standalone sandbox (`sandbox/main-stairwell.html`).

**Non-Goals:**
- Building Episode 3's playable stairwell, Conservatory, Skybridge, or Relay level (`ep03` stays `comingSoon`).
- Capturing the final New Game card `artShot` (deferred until the playable stairwell room is built; `episode.json` omits `artShot` for now and points `art` at `assets/episodes/ep03/card.webp`, which falls back cleanly on the menu card until captured).
- Retroactively modifying Episode 2's dialogue or sequences.

## Decisions

### D1: Episode 3 `comingSoon` manifest and zero-conflict Episode 2 isolation
- **Decision:** Create `src/data/episodes/ep03/episode.json` with:
  ```json
  {
    "id": "ep03",
    "number": 3,
    "title": "Surface Relay",
    "status": "comingSoon",
    "art": "assets/episodes/ep03/card.webp",
    "coldOpen": true,
    "openingCinematic": "main_stairwell"
  }
  ```
- **Rationale:** Matches Episode 2's initial staged pattern (`ep02-sub-descent-cinematic`). Because `status` is `comingSoon`, `episodeCards.test.ts` skips title-card enforcement, `shell.ts` does not offer "Continue to Episode 3" after Episode 2 credits, and `episodeScreens.ts` gracefully omits the missing `<img>` until the playable stairwell room provides the bottom-up `artShot`. Only `src/data/types/episode.test.ts` needs its shipped-manifest assertion updated to expect `ep03` as `comingSoon`.
- **Alternative considered:** Capturing a temporary `card.webp` from the cutscene sandbox. Deferred per user direction to keep the card art tied to the actual playable stairwell room's bottom-up shot.

### D2: Meridian cold-open voice cast and script (`ep03/dialogue/cold_open.json`)
- **Decision:** Add two radio-only speakers on `gemini-3.8-flash-tts` (matching Ep 1 and Ep 2 cold opens, zero overlap with Ep 2 named cast or Ep 1/2 cold opens):
  - `meridian_comms` — male, voice **`Algieba`** (previously only Ep 1 blackout radio / Grow Hall overheard).
  - `meridian_recovery` — female, voice **`Achernar`** (previously only Ep 1 boardroom legal overheard).
  - Opposite genders make the two speakers immediately distinguishable under the single `Meridian [radio]: ` subtitle prefix.
- **Lines (3 spoken takes):**
  1. `cold_meridian_01` (`meridian_comms`): `"TAG vessel, this is Meridian—our distress relay's been held at HQ for six hours. We have eleven people left."`
  2. `cold_meridian_02` (`meridian_recovery`): `"Meridian, this vessel is not fitted for evacuation. Clearance is requested for lower-bay recovery."`
  3. `cold_meridian_03` (`meridian_comms`): `"What the fuck do you mean you're not fitted for evacuation?! Wait—it's through the bulkhead!"`
- **Metadata (`src/data/episodes/ep03/coldOpen.json`):**
  - `lead`: `["TAG STATION MERIDIAN · SURFACE RELAY", "EMERGENCY CHANNEL · DISTRESS QUEUE: HELD"]`
  - `aftermath`: `"SITE MERIDIAN: CLOSED · LIVE RECOVERY: 1 · CREW: NOT RECOVERED"`
  - `later`: `"FOUR MONTHS LATER"`
  - `gapDays`: `120`
  - `caller`: `"Meridian"`
  - `clip`: `"coldOpenCallEp03"`
- **Alternative considered:** Solo Meridian caller (closer to Ep 1's *Halcyon*). Rejected because contrasting human panic/rage against calm passive-voice TAG procedure gives Episode 3 its own identity on the cold-open ladder.

### D3: Cold-open bake extension for breach SFX, overdrive, and rapid carrier stutter
- **Decision:** Extend `scripts/cold-open-bake.ts` with a new `breach` (or `sfxMix`) piece kind used by `ep03` (keeping `ep01` and `ep02` outputs bit-identical):
  1. Mix `public/assets/audio/ambience/oneshot-concourse-metal-tear.mp3` (0.0 s), `public/assets/audio/ambience/oneshot-r16-monster-roar.mp3` (~0.25 s, `B-47`'s canonical roar), and layered credited screams from `public/assets/vo/` (e.g. `react_petrakis_scream_01.mp3` + a background female scream at lower level to sell a room of survivors, never TTS).
  2. Drive the mix hot (`+8–10 dB`) into the existing `300–3400 Hz` radio bandpass + `asoftclip=type=tanh` so the capsule crunches/clips authentically.
  3. Apply an accelerating **rapid carrier-breakup stutter** over the final ~2.0–2.5 s (alternating short `50–120 ms` audio slices and `40–80 ms` band-passed pink-noise static bursts, speeding up into the hard end with no fade) so the channel audibly chokes in and out in fast succession right before `coldOpenSquelch` kills it to flat silence.
  4. Emit a non-speech cue `{ at, end, text: "[ roar, screaming ]", caption: true }` into `src/data/episodes/ep03/coldOpenCall.json`.
- **UI support (`src/data/types/coldOpen.ts`, `src/ui/coldOpen.ts`, `src/ui/styles/coldOpen.css`):** Allow optional `caption?: boolean` on a cue. When `caption: true`, render the cue text with CSS class `caption` (`::before { content: none; }`, matching `gap` styling but at full readable subtitle contrast) so `[ roar, screaming ]` appears cleanly without `Meridian [radio]: ` prepended.
- **Rationale:** Reuses existing credited assets and the proven single-file baked cold-open architecture (`coldOpen.ts` still decodes just one `call` buffer, zero extra runtime nodes).

### D4: Main Stairwell cutscene architecture (`src/cinematic/mainStairwell*.ts`)
- **Decision:** Mirror the modular split of `subDescent` and `securityRoom`, subclassing `CinematicPlayer`:
  - `src/cinematic/mainStairwellData.ts` — validates `src/data/episodes/ep03/cinematic/main_stairwell.json` (shots, camera keys, focus keys, cast poses, event cues for rumble/shake, terminal chirp, CCTV Stalker run, door impacts, PA chime, red beacon, and integrity readout).
  - `src/cinematic/mainStairwellAssets.ts` — loads Giles & Okafor body GLBs/poses, Stalker rig (`src/data/creatures/stalker/`), stairwell/corridor textures, and audio buffers (3 reused `R16a` clips + 7 new VO clips + stairwell ambience/rumble/slam/roar/stinger/chime SFX). Frees everything it loaded on `dispose()`.
  - `src/world/stairwellTower.ts` — shared canonical **8-deck, `12 m x 12 m` (`3 x 3` modular cells) open metal-grate side-by-side switchback stairwell tower** reused by both `mainStairwellStage.ts` and the future playable Episode 3 chase (`ep03-stairwell-chase`):
    - Two side-by-side `2.2 m` open metal-grate flights per `4.0 m` deck (`10` steps x `0.20 m` rise x `0.48 m` tread, `22.6°` slope, `3.86 m` clear headroom on every step), rising 8 full stories (`32 m` climb, `36 m` tower ceiling) beside a `7 m x 9 m` open vertical shaft.
    - Always-closed brushed-steel `LIFT 01` double doors recessed into the North shaft column (`DECK 1`–`DECK 9`) under `MAIN STAIRWELL · DECK 1` and an amber `FAULT / DOORS SEALED` panel.
    - One mounted electrical power appliance (alternating breaker cabinet / transformer box with separable parts) on every deck's hairpin corner landing.
    - Angled down-and-across dynamic `SpotLight`s (`~-38°` pitch, tight `8.2–9.6 m` range) grouped per deck circuit (`setDeckPower(deck, 0..1)`), casting crisp open-grate shadows on Decks 1–3 in the standalone cutscene (keeping native shadow spots safely inside GPU texture-unit limits) while letting lower decks drop cleanly to pitch black when shut off.
  - `src/cinematic/mainStairwellStage.ts` — mounts `buildStairwellTower(...)` plus Deck 1's sealed armored concourse pressure door (`DECK 1 · CONCOURSE ACCESS`), overhead red warning beacon, wall surveillance terminal (`cameraFeedGl` + `80%` integrity bar), and the wide (`4.8 m x 3.8 m x 22 m`) off-stage CCTV station corridor where the animated Vault A Stalker charges toward the camera.
  - `src/cinematic/mainStairwellTimeline.ts` — pure time-sampling function driving camera + subtle rumble shake / impact jolt (both zeroed when `reducedMotion` is true), terminal alert state, Stalker corridor progression, beacon pulse (held steady when `reducedFlashing` is true), falling dust particles, and integrity readout (`100%` -> `80%`).
  - `src/cinematic/mainStairwellAudio.ts` — Web Audio scheduler with three clean voice buses:
    1. **Live Stairwell Bus:** short metallic stairwell reverb/early-reflections for Okafor (`wing_train_okafor_02`, `stairwell_okafor_01/02`) and Giles (`stairwell_giles_01`–`04`).
    2. **Handheld Radio Bus:** `350–3000 Hz` bandpass + soft-clip + static crackle tail for Jay (`wing_train_jay_02`) and Heins (`wing_heins_train_03`), degrading into static on Heins's final words.
    3. **Station PA Bus:** subtle PA chime + slight hallway slapback/band-limit for `stairwell_pa_01`.
    Plus continuous stairwell pressure-hull ambience bed, deep rumble, motion chirp, Stalker dread stinger, two heavy pressure-door slams (`stalker-hand-slam-metal` layered with low sub-thud), and a muffled Stalker roar (`oneshot-stalker-catch-roar-1.mp3` low-passed through steel).
  - `src/cinematic/mainStairwell.ts` — `MainStairwell extends CinematicPlayer`, registered lazily in `src/app/openingCinematic.ts` under key `main_stairwell`.
  - `src/sandbox/mainStairwellSandbox.ts` + `sandbox/main-stairwell.html` — standalone shot scrubber & playback harness (following `sandbox/sub-descent.html`).
- **Rationale:** Reusing `CinematicPlayer` and `cameraFeedGl` guarantees compliance with `opening-cinematic` (pre-compiled shaders, clean disposal, skip hold, subtitles, reduced motion/flashing) with minimal new plumbing.

### D5: Main Stairwell new dialogue lines & voice recording plan
- **Decision:** Keep new dialogue in `src/data/episodes/ep03/dialogue/main_stairwell.json` and reuse Episode 2's three overlap lines by referencing their existing `assets/vo/wing_train_*.mp3` / `assets/vo/wing_heins_train_03.mp3` clips (or loading those three clips directly in `mainStairwellAssets.ts` alongside `wing_jay_pass` metadata — loading the 3 clip paths via episode-local `main_stairwell_overlap_*` line entries avoids duplicating IDs while keeping `ep03` self-contained and passing `content-layout`'s unique-ID check!).
  - Wait — important check on `vo-generate.ts --mode all` (per `docs/episode-roadmap.md` §1): pointing overlap entries at existing `assets/vo/wing_train_jay_02.mp3` etc. keeps `line.audio` non-null; generating new VO uses `--ids` explicitly for the 7 new line IDs:
    - **Giles (`engineer`, `Algenib`, `gemini-2.5-flash-preview-tts`) & Okafor (`medic`, `Charon`, `gemini-2.5-flash-preview-tts`) — 1 shared 6-line batch:**
      - `stairwell_giles_01`: `"Lift's hung halfway to Deck Three. No power, no shortcuts. Six decks up to the surface relay, straight through the upper dome."`
      - `stairwell_okafor_01`: `"Then we climb. Nobody else dies down here waiting on TAG."`
      - `stairwell_giles_02`: `"Relax, Doc. Big bastard's still tearing up the concourse. Four inches of hull steel between it and us."`
      - `stairwell_okafor_02`: `"Four inches wasn't enough in Lab B."`
      - `stairwell_giles_03`: `"Wait. That's not the big one."`
      - `stairwell_giles_04`: `"Eighty percent on one hit?! Stairs, Tomas—MOVE!"`
    - **Station PA (`pa`, `Gacrux`, `gemini-3.1-flash-tts-preview`) — 1 single-line request:**
      - `stairwell_pa_01`: `"Attention. Main stairwell access bulkhead integrity: eighty percent. Personnel are advised to clear the deck."`
- **Alternative considered:** Moving `wing_jay_pass.json` to shared `src/data/dialogue/`. Rejected because active Episode 2 agents are editing `wing_jay_pass.json`, and Episode 3 only needs 3 of its clips with radio-filtered vs. live playback tailored to the stairwell cutscene.

## Risks / Trade-offs

- **[Risk] `gemini-2.5-flash-preview-tts` / `gemini-3.1-flash-tts-preview` free-tier 10 req/day quota or safety filter on `"fuck"`** -> Mitigation: Giles + Okafor's 6 lines fit in a single 2.5-flash request (`--batch-size 4` if slow dread lines drift), Station PA is 1 single 3.1-flash request, and Meridian's 3 lines run on `gemini-3.8-flash-tts` (separate quota, recorded one speaker per request per `voice-casting-standard.md` §2). If `cold_meridian_03` is ever safety-filtered, inspect raw response and retry or adjust phrasing only with user approval.
- **[Risk] `scripts/vo-takes.json` and `docs/voice-casting-standard.md` have concurrent edits from active Episode 2 VO work** -> Mitigation: Append entries cleanly after checking latest working-tree contents right before recording; never run `--mode all`.
- **[Risk] Live `cameraFeedGl` Stalker feed adds extra render-target pass + shader compile cost during cinematic** -> Mitigation: Only render the CCTV feed while the terminal is in view (or warm-up compile during `prepare()` via `stage.reveal()`, matching `securityRoom`), and dispose the render target cleanly in `stage.dispose()`.
- **[Risk] Signature Stalker musical dread stinger isn't authored yet as a standalone asset** -> Mitigation: Check `public/assets/audio/` during implementation; either layer/author a clean dread stinger clip via ElevenLabs SFX/music convention (`docs/audio-assets.md`) or build a focused synthesized/sampled dread motif cue in `mainStairwellAudio.ts` that can later be shared into Episode 2 Freight Storage and Episode 3 gameplay.
