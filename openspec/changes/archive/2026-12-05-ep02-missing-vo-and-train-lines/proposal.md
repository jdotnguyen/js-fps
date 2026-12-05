# Proposal

## Why

Episode 2 currently ships 18 story dialogue lines with `"audio": null` (falling back to procedural emotes instead of recorded voices across `wing_breach.json` and `wing_jay_pass.json`), one broken recording (`wing_heins_split_02`, where a leading `"You:"` colon caused Gemini TTS to treat `"You"` as a speaker label and drop the word from the clip), and four `R16a` platform reunion lines (`wing_jay_heins` and `wing_heins_train_01..03`) whose wording either misstates where Josh died ("in the concourse" instead of Dispatch) or conflicts with the confirmed Episode 2 -> 3 -> 4 timeline and ending handoff. Recording the missing VO and fixing these five scripts now ensures every Episode 2 dialogue beat plays with consistent cast voices and accurate story continuity before Episode 2's ending cinematic and Episode 3 build on `wing_heins_train_03`.

## What Changes

- Fix `wing_heins_split_02` in `src/data/episodes/ep02/dialogue/wing_death.json` by replacing the leading `"You:"` colon with `"You - "` (preventing Gemini TTS from parsing it as a speaker prefix) and re-record `public/assets/vo/wing_heins_split_02.mp3` on Heins's pinned model (`Kore`, `gemini-3.1-flash-tts-preview`).
- Update `wing_jay_heins` in `src/data/episodes/ep02/dialogue/wing_jay_pass.json` to place Josh accurately in Dispatch (`"He's in Dispatch, Chief. He didn't make it."`).
- Rewrite Katie Heins's three `R16a` platform lines (`wing_heins_train_01`, `wing_heins_train_02`, `wing_heins_train_03`) in `src/data/episodes/ep02/dialogue/wing_jay_pass.json` to match the perimeter timeline (she already knew Jay was on the train and came down through the concourse), preserve the radio handoff to Okafor so `wing_heins_train_03.mp3` is reusable over radio in Episode 3's opening cutscene, and set up the Episode 2 ending / Episode 4 objective (heading back to Departure on Car B to get a full-access card from Security).
- Record and wire all 18 currently unrecorded (`"audio": null`) Episode 2 dialogue lines using `scripts/vo-generate.ts --ids` on each speaker's pinned Gemini TTS model:
  - `wing_breach.json` (11 lines, `gemini-3.8-flash-tts`, single-speaker batches): Pruitt (4), Kerrigan (5), Neil (2).
  - `wing_jay_pass.json` (7 lines, `gemini-3.1-flash-tts-preview`): Jay (4), Heins (3).
- Update `openspec/specs/research-wing/spec.md` (`The squad's radio call at the train` and Episode 2 voiced dialogue coverage) and record provenance in `scripts/vo-takes.json`.

## Capabilities

### New Capabilities

_(None — all changes fit existing `research-wing` story dialogue and `voice-playback` casting/manifest rules.)_

### Modified Capabilities

- `research-wing`: Update `The squad's radio call at the train` to reflect the corrected `wing_jay_heins` ("He's in Dispatch...") and rewritten `wing_heins_train_01..03` dialogue on `R16a`, and require every Episode 2 story dialogue line in `src/data/episodes/ep02/dialogue/*.json` to ship with a verified voice recording (with `wing_heins_split_02` speaking its opening `"You"` cleanly).

## Impact

- **Dialogue data:** `src/data/episodes/ep02/dialogue/wing_death.json`, `src/data/episodes/ep02/dialogue/wing_jay_pass.json`, `src/data/episodes/ep02/dialogue/wing_breach.json`.
- **Audio assets & manifest:** 18 new clips plus 1 retake in `public/assets/vo/*.mp3`, provenance updates in `scripts/vo-takes.json`, and verification via `scripts/vo-check.ts` and `scripts/vo-trace.ts`.
- **Specs & tests:** `openspec/specs/research-wing/spec.md`; dialogue/VO unit tests (`scripts/lib/vo*.test.ts`, `src/world/wingDeath.test.ts`, `src/world/wingJayPass.test.ts`, `src/world/researchWing.test.ts`).
- **Out of scope:** Episode 2's ending cutaway/cinematic, `wing_jay_pass.json` sequence steps (`endEpisode`), and `src/data/episodes/ep02/credits.json` (handled separately in the Episode 2 ending & credits change).
