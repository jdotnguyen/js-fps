# Proposal

## Why

The game is becoming episodic (see `add-episode-select`): each episode gets its own content and its own credits. Today the
slice's content is spread across shared-looking folders (`src/data/sequences/`, `src/data/dialogue/`,
`src/data/cinematic/`, root files such as `objectives.json`), and its credits are TypeScript arrays. Agents working on
two episodes would edit the same folders and the same credits module. Moving everything one episode owns into a folder
of its own, before a second episode exists, keeps that work apart, the way the level split did for rooms.

## What Changes

- New `src/data/episodes/<id>/` folders. The slice becomes `ep01`, with a small `episode.json` (id, number, title,
  starting level).
- Everything only Episode 1 uses moves into `episodes/ep01/`: the `slice01` level folder, its scene sequences, its
  dialogue files, the post-credits cinematic, `objectives.json`, `overheard.json` and `coldOpenCall.json`.
- Content more than one episode can use stays where it is: cast, creatures, poses, mocap, body models, items, enemies,
  kills, difficulty, keymap, speakers, UI text, scores, room foley, the kit, test sequences and test levels.
- The credits become data: Episode 1's headline cards and credit roll move from `src/data/headlineCredits.ts` and the
  arrays in `src/ui/credits.ts` into `episodes/ep01/credits.json`. The credits renderer and the opening credits read it.
- The game's loaders, the Node test loaders (`readLevel`, the headless slice) and the scripts in `scripts/` find content
  in the episode folders. Level ids, sequence ids and dialogue line ids do not change, so saves and URLs such as
  `?level=slice01` keep working.
- AGENTS.md's "Where Things Live" map, the docs that name content paths, and code comments citing moved files are
  updated.
- Nothing changes for the player: the slice, its credits and its timings play exactly as before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-layout`: adds one folder per episode for episode-only content, the rule for what is shared, per-episode
  credits data, and episodes in the map of where content lives.

## Impact

- Data: `src/data/levels/slice01/`, most of `src/data/sequences/` and `src/data/dialogue/`, `src/data/cinematic/`,
  `src/data/objectives.json`, `overheard.json`, `coldOpenCall.json`, `headlineCredits.ts` move (with `git mv`).
- Code: loaders in `src/app/levelFiles.ts`, `src/data/levels/readLevel.ts`, `src/script/load.ts`,
  `src/dialogue/load.ts`, `src/dialogue/debug/`, `src/world/headlessSlice.ts`, `src/cinematic/topsideCall.ts`,
  `src/sandbox/topsideCallSandbox.ts`, `src/ui/coldOpenTimeline.ts`, `src/ui/credits.ts`, `src/ui/openingCredits.ts`,
  `src/app/session.ts` (direct JSON imports), plus the VO and capture scripts under `scripts/`.
- Docs: AGENTS.md, `docs/modular-grid-standard.md`, `docs/surface-dressing-standard.md`, `docs/voice-casting-standard.md`
  and any other doc naming a moved path. About 118 files reference the moved paths today.
- Archived changes are history and are not rewritten.
- Follow-up: `add-episode-select` builds on these folders.
