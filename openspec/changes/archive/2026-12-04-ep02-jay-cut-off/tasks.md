# Tasks

## 1. Lines and VO

- [x] 1.1 Add the nine `wing_cut_*` lines to `src/data/episodes/ep02/dialogue/wing_death.json` and the seven `wing_train_*` lines to `dialogue/wing_jay_pass.json`, with the text, speakers, channels and directions in design D2; verify the dialogue loading tests pass and no line id clashes across episodes
- [x] 1.2 Generate the VO by `docs/voice-casting-standard.md` with the existing `player`, `engineer`, `medic` and `chief` voices (`node --experimental-strip-types scripts/vo-generate.ts --ids <ids> --apply`); verify every new line has an `audio` path whose file exists and plays

## 2. Sound

- [x] 2.1 Add `jayRunCutOff` (and `concourseMetalTear` and `doorHeavyBlow` unless existing sounds fit, design D3) to `src/audio/sounds/wing.ts` by `docs/audio-assets.md`, crediting any third-party source in `CREDITS.md`; verify the audio manifest tests pass

## 3. The cut-off in the dark

- [x] 3.1 Split `wing_josh_death` in `sequences/wing_death.json` as design D1: it ends after the state switch and emits `wing:jay_cut_off`; new `wing_jay_cut_off` (`skippableAfter: "wing_jay_cut_off"`) plays the dark scene of D2 and emits `wing:jay_fade_in`; new `wing_jay_fade_in` plays the card "ARRIVAL DISPATCH" with no sub, the fade, the control reset, `wing_jay_josh`, `cp_wing_jay` and `wing:jay_goal`; verify `npm test -- src/world/wingDeath.test.ts` after updating its order checks (card without "LATER", cut-off lines between the black and the card)
- [x] 3.2 Add tests in `src/world/wingDeath.test.ts` that the cut-off is not skippable before it has been watched, that a skip on a replay still leaves Jay's act state, the card, Jay's line and `cp_wing_jay`, and that loading `cp_wing_jay` doesn't replay it; verify they pass

## 4. The radio call at the train

- [x] 4.1 Insert the squelch and the `wing_train_*` lines into `wing_jay_heins` (`sequences/wing_jay_pass.json`) between `wing_jay_heins` and `wing_heins_train_03`, before the objective and `cp_wing_jay_train`; verify `npm test -- src/world/wingJayPass.test.ts` with a new order check, and that loading `cp_wing_jay_train` doesn't replay the call

## 5. Docs and playtest

- [x] 5.1 Add a `docs/characters.md` amendment (2026-12-04, Episode 2: Jay cut off from the squad): option B, the dark scene, Giles and Okafor climbing the main stairwell past the dead lift to the surface distress relay, held by TAG, to be picked up later; Jay goes on with Heins. Verify the amendment names every decision in design D2
- [x] 5.2 Playtest with `npm run playtest:serve` at `?level=research_wing&debug&slot=scratch`: jump `josh_r16c`, play the end through the black to the fade-in, then replay and skip it; jump to the switchboard and play the platform call; verify timing and mix by ear and that nothing is drawn during the black

## Workflow follow-up

- Archive the change once reviewed, syncing its `research-wing` delta.
