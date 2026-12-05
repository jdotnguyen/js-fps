# Design

## Context

See `proposal.md` for motivation. An audit of all dialogue chapters (`src/data/contentFolders.ts`) confirmed that 100% of Episode 1's lines have valid audio, and exactly 18 lines across Episode 2 still have `"audio": null`:
- `src/data/episodes/ep02/dialogue/wing_breach.json` (11 lines): `crew_pruitt` (4), `crew_kerrigan` (5), `crew_freight_sci` (2) — all pinned to `gemini-3.8-flash-tts` in `scripts/lib/voCast.ts`.
- `src/data/episodes/ep02/dialogue/wing_jay_pass.json` (7 lines): `player` / Jay (4), `chief` / Heins (3) — both pinned to `gemini-3.1-flash-tts-preview` in `scripts/lib/voCast.ts`.

Separately, local Whisper inspection confirmed `public/assets/vo/wing_heins_split_02.mp3` drops its leading `"You"` because Gemini TTS parsed `"You:"` as a speaker prefix. `vo-check.ts` missed it because `PHRASE_CHARS = 6` in `scripts/lib/voCompare.ts` permits dropped words under 6 characters. All six other colon-containing dialogue lines across the game (`amb_pa_morning_01/04/05/07/08`, `intro_priya_05`) were verified intact.

## Goals / Non-Goals

**Goals:**
- Ensure every Episode 2 story dialogue line plays a verified recording on its speaker's pinned Gemini TTS model with zero `"audio": null` entries remaining.
- Fix `wing_heins_split_02`'s dropped leading `"You"` cleanly without changing `voCompare.ts`'s global short-word tolerance.
- Align `wing_jay_heins` and `wing_heins_train_01..03` with the perimeter arrival timeline, Dispatch death location, Episode 2's Security Room ending handoff, and Episode 3's opening stairwell radio reuse of `wing_heins_train_03.mp3`.

**Non-Goals:**
- Changing `scripts/vo-generate.ts`, `scripts/lib/voCompare.ts`, or `scripts/lib/voCast.ts` speaker/model pins.
- Touching `src/data/episodes/ep02/sequences/wing_jay_pass.json`, `src/data/episodes/ep02/credits.json`, or Episode 2's ending cutaway/cinematic (owned by a separate change).
- Re-recording the 7 `wing_call_*` lines in `wing_death.json` (which intentionally reuse Episode 1's `r15a_*.mp3` clips).

## Decisions

### D1: Replace `"You:"` with `"You - "` in `wing_heins_split_02`
- **Decision:** Change `wing_heins_split_02.text` from `"You: through decon into Dispatch..."` to `"You - through decon into Dispatch..."` and retake only `wing_heins_split_02` via `--ids`.
- **Rationale:** Gemini TTS strips `<Word>:` at the start of a line as a speaker turn prefix. Using `" - "` preserves the crisp verbal pause while keeping `"You"` inside spoken dialogue.
- **Alternative considered:** Changing `voCompare.ts` to fail on any 3-letter dropped word — rejected because Whisper frequently drops short exclamations (`"Hey"`, `"Oh"`) across unrelated lines and `docs/voice-casting-standard.md` explicitly relies on the 6-character threshold.

### D2: Exact revised `R16a` platform dialogue texts (`wing_jay_pass.json`)
- **Decision:** Update four lines (and their acting `direction` cues where needed) before recording:
  - `wing_heins_train_01` (`chief`): `"Jay! You made it off the car. I came through the concourse—thought I'd lost you too."` (direction updated: coming down the stairs relieved after crossing the ruined concourse, not surprised the train woke).
  - `wing_heins_train_02` (`chief`): `"Burrill, from Lab B. I sent him through decon into Dispatch. Did you see him?"`
  - `wing_jay_heins` (`player`): `"He's in Dispatch, Chief. He didn't make it."`
  - `wing_heins_train_03` (`chief`): `"Always do, Tomas. Come on, Jay—we're running Car B back to Departure. We'll need a full-access card to open the rest of the compound... there's a spare in Security. Move."` (direction updated: steady, answering Okafor on the radio first, then turning to lead Jay toward Car B; `"Security"` sits inside the sentence before `"Move."` so Episode 2's ending can use a 1 s turn + L-cut rather than a jarring cut on the word `"Security"`, while still letting Episode 3 replay `wing_heins_train_03.mp3` over radio from Giles & Okafor's stairwell).
- **Rationale:** Matches the exact `W7 -> R16a` timeline (Heins already knew Jay was on Car One and took the perimeter route), accurately places Josh's corpse in `R16c` Dispatch, and bridges cleanly into both Episode 2's Security Room ending and Episode 3's opening radio cutscene.

### D3: Generate via explicit `--ids` batches, never `--mode all`
- **Decision:** Invoke `node --experimental-strip-types scripts/vo-generate.ts --ids ...` in five model- and speaker-safe batches:
  1. **Heins (4 lines, `gemini-3.1-flash-tts-preview`, General American accent pinned in `voCast.ts`):** `wing_heins_split_02,wing_heins_train_01,wing_heins_train_02,wing_heins_train_03` (or retake `wing_heins_split_02` solo if the Whisper gate holds any cut).
  2. **Jay (4 lines, `gemini-3.1-flash-tts-preview`):** `wing_jay_dock,wing_jay_badge,wing_jay_pass,wing_jay_heins`.
  3. **Pruitt (4 lines, `gemini-3.8-flash-tts`, single-speaker batch):** `wing_pruitt_readings,wing_pruitt_hatch,wing_pruitt_empty,wing_pruitt_scream`.
  4. **Kerrigan (5 lines, `gemini-3.8-flash-tts`, single-speaker batch):** `wing_kerrigan_check,wing_kerrigan_cut,wing_kerrigan_theo_call,wing_kerrigan_lab,wing_kerrigan_radio_gone`.
  5. **Neil (2 lines, `gemini-3.8-flash-tts`, single-speaker batch):** `wing_neil_radio_hurt,wing_neil_radio_freight`.
- **Rationale:**
  - `scripts/vo-generate.ts --mode all` scans for missing `public/assets/vo/<id>.mp3` files rather than checking `line.audio`, so it would mistakenly queue 9 already-wired lines (7 `wing_call_*` lines reusing `r15a_*.mp3` and 2 `hurt_jay_*` pools).
  - `gemini-3.8-flash-tts` rejects multi-speaker requests (`docs/voice-casting-standard.md` §2), so Pruitt, Kerrigan, and Neil must each run in their own `--ids` batch.

### D4: Verification & regression guard
- **Decision:** Verify all 19 generated/retaken clips through `scripts/vo-generate.ts`'s built-in Whisper gate (re-taking any held clip solo with `--ids <id>` and spot-checking `wing_heins_split_02` specifically to confirm `"You"` is audible), run `scripts/vo-trace.ts` to confirm zero off-model clips, verify `git diff -U0 -- src/data/episodes/ep02/dialogue` introduces zero `"audio": null` lines, and add/confirm test coverage ensuring no Episode 2 story dialogue line has `audio: null`.

## Risks / Trade-offs

- **[Risk] `wing_heins_split_02` accent or delivery drift on a short retake** -> Mitigation: `chief` already has `accent: 'General American'` pinned in `scripts/lib/voCast.ts`; run Heins's 4 lines together or spot-check `wing_heins_split_02.mp3` against `wing_heins_split_01.mp3` and confirm Whisper hears `"You"` at the start.
- **[Risk] Whisper gate holds short/broken-off lines like `wing_pruitt_scream` (`"Wait. There's something on the... no. No, no—"`), `wing_kerrigan_theo_call`, or `wing_heins_train_03`** -> Mitigation: Listen to any clip held in `previews/vo-staging/` and either ship with `--accept` (per `docs/voice-casting-standard.md` §6) or retake the single line with `--ids <id>`.
- **[Risk] `wing_jay_heins` / `wing_heins_train_*` `minDuration` mismatch after rewriting lines** -> Mitigation: `scripts/vo-generate.ts` writes actual clip durations or we update `minDuration` if needed so subtitles and sequence timing stay crisp (note: `wing_heins_train_03` is slightly longer than the old line, so bump `minDuration` from `3.2` to `~6.0` or match the recorded clip length).
