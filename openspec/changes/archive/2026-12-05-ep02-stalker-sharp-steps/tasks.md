# Tasks

| Group | Model, effort |
|---|---|
| 1–4 | Sonnet, medium |

Prerequisite: archive `ep02-breach-hide-polish` first (this delta modifies the same requirement, written against its
version). Run only the touched tests (`npm test -- <file>`). The working tree carries other sessions' uncommitted edits:
commit only this change's files and hunks.

## 1. Sources and the derive pass (D1, D2)

- [x] 1.1 Move the four `stalker-step-bound-concrete-{1..4}.mp3` to `scripts/creature-src/`, and point generator group 6
  there. Remove generator group 5 and delete `stalker-step-prowl-concrete-{1..4}.mp3`.
- [x] 1.2 Add `--derive` to `scripts/creatures-generate.ts`, with the D1 table's chains verbatim. Run it. Then
  run `--loudness`.
- [x] 1.3 Listen-check: one derived file from each pool matches the matching `listen3` render's character (scratchpad
  `stalker-audition/`). Compare peak timing too: each file peaks within about 60 ms of its start.

## 2. Wiring (D1, D3)

- [x] 2.1 Point `stalkerStepBoundConcrete` (12 files) and `stalkerStepProwlConcrete` (8 files) in
  `src/audio/sounds/creatures.ts` at the new files.
- [x] 2.2 In `freightCuePlays`, give `stalkerStep*` cues no echo copies. Add a `freightCue` test: a step in the hall
  gives one play, unoccluded, with no cutoff. A roar in the hall still gives three plays. A step heard from outside the
  hall is unchanged.

## 3. Levels and guards (D4, D5)

- [x] 3.1 `npm test -- src/audio/stalkerAudio.test.ts`. If a pool is out of range, adjust `STALKER_STEP_GAIN` only.
- [x] 3.2 Add the onset-hiss guard (D5), in the test if ffmpeg is available there, otherwise in the derive pass.
- [x] 3.3 Update the `CREDITS.md` Stalker steps row (the derived files, the sources' new home, the processing).

## 4. Integration

- [x] 4.1 `npm run typecheck`, and the touched tests.
- [x] 4.2 Browser check on your own `npm run playtest:serve` (`freight_*` jump, `?debug&slot=scratch`): the Stalker's walk
  and charge in the hall sound sharp and clean, with no hiss at step onsets, and steps line up with its feet. From the
  exit vestibule they are still muffled.
- [x] 4.3 `openspec validate ep02-stalker-sharp-steps --strict`.
