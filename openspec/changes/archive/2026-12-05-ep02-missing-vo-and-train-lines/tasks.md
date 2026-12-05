# Tasks

## 1. Dialogue Script Fixes

- [x] 1.1 Update `wing_heins_split_02` in `src/data/episodes/ep02/dialogue/wing_death.json` to replace `"You:"` with `"You - "` (`"You - through decon into Dispatch. Kill your light, nothing in that concourse sees you coming. Wait at the concourse door till I unseal it."`), and verify the file parses cleanly with `npm test -- src/world/wingDeath.test.ts`
- [x] 1.2 Update `wing_jay_heins` and `wing_heins_train_01..03` (text, `direction`, and `minDuration` for the longer `wing_heins_train_03`) in `src/data/episodes/ep02/dialogue/wing_jay_pass.json` to match Design D2, and verify `npm test -- src/world/wingJayPass.test.ts` passes

## 2. Generate & Verify Missing VO and Retake

- [x] 2.1 Record Heins's 4 lines (`wing_heins_split_02,wing_heins_train_01,wing_heins_train_02,wing_heins_train_03`) via `node --experimental-strip-types scripts/vo-generate.ts --ids wing_heins_split_02,wing_heins_train_01,wing_heins_train_02,wing_heins_train_03` (`gemini-3.1-flash-tts-preview`), verify Whisper hears `"You"` at the start of `wing_heins_split_02.mp3` (retaking solo if held or missing `"You"`), and confirm `wing_heins_train_01..03` have non-null `audio` paths pointing to existing `.mp3` files
- [x] 2.2 Record Jay's 4 missing lines (`wing_jay_dock,wing_jay_badge,wing_jay_pass,wing_jay_heins`) via `node --experimental-strip-types scripts/vo-generate.ts --ids wing_jay_dock,wing_jay_badge,wing_jay_pass,wing_jay_heins` (`gemini-3.1-flash-tts-preview`), resolve any Whisper-held clip via solo retake or `--accept`, and verify all 4 clips exist in `public/assets/vo/` and are wired in `wing_jay_pass.json`
- [x] 2.3 Record `wing_breach.json`'s 11 missing lines in three single-speaker `gemini-3.8-flash-tts` batches via `node --experimental-strip-types scripts/vo-generate.ts --ids ...` — Pruitt (`wing_pruitt_readings,wing_pruitt_hatch,wing_pruitt_empty,wing_pruitt_scream`), Kerrigan (`wing_kerrigan_check,wing_kerrigan_cut,wing_kerrigan_theo_call,wing_kerrigan_lab,wing_kerrigan_radio_gone`), and Neil (`wing_neil_radio_hurt,wing_neil_radio_freight`) — resolve any held clip via solo retake or `--accept`, and verify all 11 clips exist in `public/assets/vo/` and are wired in `wing_breach.json`

## 3. Regression Test, Provenance & Integration Verification

- [x] 3.1 Add a unit test assertion (in `src/world/researchWing.test.ts` or `src/world/wingJayPass.test.ts`) verifying that every story dialogue line in `src/data/episodes/ep02/dialogue/*.json` has a non-null `audio` path (or array) whose `.mp3` file(s) exist in `public/`, and run `npm test -- src/world/wingDeath.test.ts src/world/wingJayPass.test.ts src/world/researchWing.test.ts`
- [x] 3.2 Run `node --experimental-strip-types scripts/vo-trace.ts` and `node --experimental-strip-types scripts/vo-check.ts` to confirm zero off-model clips and clean transcripts, confirm `git diff -U0 -- src/data/episodes/ep02/dialogue` introduces zero `"audio": null` additions, and update `docs/voice-casting-standard.md` §2 only if any off-model count changed
- [x] 3.3 Run `npm run typecheck` and `npm test -- scripts/lib/voCast.test.ts scripts/lib/voTts.test.ts scripts/lib/voBatches.test.ts scripts/lib/voReactionBatches.test.ts scripts/lib/voTakes.test.ts scripts/lib/voTrace.test.ts scripts/lib/voArchive.test.ts scripts/lib/voCompare.test.ts scripts/lib/voGate.test.ts scripts/lib/voRecut.test.ts` and verify all checks pass
