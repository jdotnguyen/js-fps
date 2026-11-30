# Tasks

## 1. Baseline snapshot

- [x] 1.1 Write a one-off snapshot script in the scratchpad (D6) that prints the assembled `slice01` level, every sequence, every dialogue line, objectives, overheard, the cold open call and the credits lists as JSON, run it on the current tree and keep the output; verify the file is written and non-empty

## 2. Episode folder and loaders

- [x] 2.1 `git mv` Episode 1's content into `src/data/episodes/ep01/` as laid out in D1 and add `episode.json`; verify `git status` shows renames, not deletes and adds
- [x] 2.2 Add `src/data/contentFolders.ts` (D2), listing the shared and episode folders for levels, sequences and dialogue, with a test that the browser glob patterns and the Node helper find the same files; verify `npm test -- src/data/contentFolders.test.ts` passes
- [x] 2.3 Point the browser loaders at shared plus episode folders (`levelFiles.ts`, `script/load.ts`, `dialogue/load.ts`, the voices page) and the direct JSON imports (`session.ts`, `coldOpenTimeline.ts`, `topsideCall.ts`, the topside sandbox); verify `npm run typecheck` passes
- [x] 2.4 Point the Node readers at the helper (`readLevel`, `levelFileIds`, `headlessSlice`); verify `npm test -- src/data/levels/readLevel.test.ts` passes
- [x] 2.5 Update the tests and `scripts/` that read moved files by path, using the helper where they list a whole folder; verify each touched test file passes

## 3. Duplicate ids

- [x] 3.1 Fail with both file names when two files define the same sequence id, level id or objective id (D3), with a test per kind; verify those tests pass

## 4. Credits as data

- [x] 4.1 Move the headline cards and credit sections into `episodes/ep01/credits.json` with a validator in `src/data/types/` and tests for its shape; verify the validator test passes
- [x] 4.2 Make `EndCredits` and `OpeningCredits` take the parsed credits, pass Episode 1's from the session and shell, delete `headlineCredits.ts`, and update the credits tests; verify `npm test -- src/ui/credits.test.ts src/ui/openingCredits.test.ts src/ui/credits.dom.test.ts src/actors/mocapCredits.test.ts` passes
- [x] 4.3 Add the attribution check (D5): every row of `CREDITS.md`'s 3D model and animation tables appears in some episode's credits, with a commented allow-list for rows left out on purpose; verify the test passes and fails when a row is removed from `credits.json`

## 5. Docs and references

- [x] 5.1 Update AGENTS.md's "Where Things Live" map (episode row, episode credits row, room rows under the episode), the docs naming moved paths, `openspec/specs/` paths, and code comments citing moved files (D7); verify a grep for the old paths outside `openspec/changes/archive/` finds nothing stale

## 6. Verification

- [x] 6.1 Re-run the snapshot script and compare with the baseline; verify the output is identical
- [x] 6.2 Run `npm run typecheck`, `npm test` and `npm run build`; verify all pass (`src/world/shellLightSlots.test.ts` fails on R15b slots 7-10 on the base commit too, before this change; left alone)
- [x] 6.3 Browser-check on `npm run playtest:serve`: New Game through the cold open into the intro, and the ending credits from `?debug&jump=` at the stinger; verify both play as before with no console errors

## Workflow follow-up

- Archive the change once reviewed; `add-episode-select` builds on it.
