# Design

## Context

See proposal.md (Why). Today the loaders find content by fixed folders:

- Levels: `src/app/levelFiles.ts` globs `data/levels/*.json` and `data/levels/*/*.level.ts`; `readLevel` (Node) reads
  `data/levels/<id>/`.
- Sequences: `src/script/load.ts` eagerly globs `data/sequences/*.json`; `headlessSlice.ts` reads the same folder from
  disk.
- Dialogue: `src/dialogue/load.ts` and the voices debug page glob `data/dialogue/*.json`; the VO scripts read it from
  disk.
- Direct imports: `objectives.json` and `overheard.json` (session.ts), `coldOpenCall.json` (coldOpenTimeline.ts),
  `cinematic/topside_call.json` and `dialogue/topside_call.json` (topsideCall.ts and its sandbox).
- Credits: `HEADLINE_CREDITS` in `src/data/headlineCredits.ts`, and `MUSIC_CREDITS`, `LIKENESS_CREDITS`,
  `MODEL_CREDITS`, `TEXTURE_CREDITS`, `ANIMATION_CREDITS`, `AUDIO_CREDITS` in `src/ui/credits.ts`.

Sequence, dialogue and objective ids already share one namespace across files, so a loader that reads several folders
gives the same result as one that reads one.

## Goals / Non-Goals

**Goals:**
- Every Episode 1-only data file lives under `src/data/episodes/ep01/`, with history kept by `git mv`.
- Loaders read shared folders plus every episode folder; the loaded data is byte-for-byte the same as before.
- Credits are data; the renderer is unchanged in behaviour.

**Non-Goals:**
- No code moves. Episode-specific code (`src/world/setpieces/`, `src/cinematic/`, `src/audio/sounds/<area>.ts`) stays
  where it is; it is already one file per scene or area.
- No asset moves. `public/assets/` (VO, audio, textures) keeps its paths.
- No episode select, unlocks, save changes or `endEpisode`: those are `add-episode-select`.
- Archived OpenSpec changes are not rewritten.

## Decisions

### D1. Folder layout

```
src/data/episodes/ep01/
  episode.json          { "id": "ep01", "number": 1, "title": "Thalassa Deep", "level": "slice01" }
  credits.json
  levels/slice01/       level.json, doors.json, rooms/, slice01.level.ts   (was data/levels/slice01/)
  sequences/            every slice sequence (was data/sequences/)
  dialogue/             slice01, slice01_action, slice01_rounds, cold_open, topside_call, room_commentary,
                        station_overheard, commons_overheard, ambient_pa, barks01
  cinematic/topside_call.json
  objectives.json  overheard.json  coldOpenCall.json
```

Shared and staying put: `data/levels/kit_test.json`, `data/sequences/cutscene_test.json` and `test_drop.json`,
`data/dialogue/speakers.json` and `ui.json`, and every other root data file (`scores.json`, `roomFoley.json`,
`items.json`, `enemies.json`, `kills.json`, `difficulty.json`, `keymap.json`, `kit-manifest.json`, `imported-props.json`,
`body-models.json`, `motion-crew.json`, `mocap-core.json`) and the `cast/`, `creatures/`, `poses/`, `mocap/` folders.

`levels/` inside the episode is plural so an episode can hold more than one level later. The level keeps its id
`slice01`: saves store `level: 'slice01'` and `?level=slice01` must keep working. Renaming the level is not worth a save
migration.

*Alternative:* episode folders that only point at shared folders (a manifest). Rejected by the user: it leaves agents on
different episodes editing the same folders.

### D2. Loaders read shared plus episodes

Each glob gains the episode pattern next to the shared one:

| Loader | Shared | Episodes |
|---|---|---|
| `levelFiles.ts` | `data/levels/*.json`, `data/levels/*/*.level.ts` | `data/episodes/*/levels/*/*.level.ts` |
| `script/load.ts` | `data/sequences/*.json` | `data/episodes/*/sequences/*.json` |
| `dialogue/load.ts`, voices page | `data/dialogue/*.json` | `data/episodes/*/dialogue/*.json` |

The level id is still the folder name, so `levelIdOf` is unchanged. Node readers get one new helper module,
`src/data/contentFolders.ts`, that lists the folders to scan for a kind of content; `readLevel`, `levelFileIds`, `headlessSlice` and the scripts use it rather than each
hardcoding paths.

Every load stays as eager or lazy as it is now. In particular the sequence and dialogue globs stay eager, so the startup
bundle is unchanged (startup-bundle spec). Making them per-episode and lazy is `add-episode-select`'s choice.

### D3. Duplicate ids fail the checks

Merging several folders makes a duplicate id possible where one folder made it impossible (two files with the same name).
The loaders already reject a duplicate dialogue line; the same check is added for sequence ids, level ids and objective
ids, naming both files.

### D4. Credits as data

`episodes/ep01/credits.json`:

```jsonc
{
  "headline": [ { "eyebrow": "...", "title": "THALASSA", "accent": true }, ... ],   // was HEADLINE_CREDITS
  "sections": [
    { "title": "Original Music", "entries": [ ... ] },                               // was MUSIC_CREDITS
    { "title": "Likeness", "entries": [ ... ] },
    { "title": "3D Models", "models": [ ... ] },                                      // was MODEL_CREDITS
    { "title": "Motion Capture", "entries": [ ... ] },
    { "title": "Textures & Surface Materials", "entries": [ ... ] },
    { "title": "Additional Audio", "entries": [ ... ] }
  ],
  "postCredits": "topside_call"
}
```

The section order and titles are the current render order. `EndCredits` and `OpeningCredits` take the parsed credits
instead of importing constants; `headlineCredits.ts` is deleted. A validator in `src/data/types/` checks the shape. With
one episode, the session and shell pass Episode 1's credits; choosing by episode is `add-episode-select`.

`postCredits` names the scene; the end-credits and post-credits-scene behaviour is unchanged.

### D5. Attribution check

A test parses `CREDITS.md` for its third-party asset entries and fails when one appears in no episode's `credits.json`.
Today `MODEL_CREDITS` and the others are hand-copied from `CREDITS.md`; the test makes the link checkable. Where
`CREDITS.md` lists something the current roll leaves out on purpose, the test keeps a short, commented allow-list.
The test checks the 3D model and animation tables row by row. The roll sums up textures and audio in a few lines (one
per texture library, one for the infected voices), and listing every sound would change what the player sees, so those
tables are not matched row by row.

### D6. Proving nothing changed

Before moving anything, a one-off script snapshots the loaded data: the assembled `slice01` level, every sequence, every
dialogue line, objectives, overheard, the cold open call and the credits as rendered lists. After the move the same
script must produce identical output. The snapshot is a verification step, not a committed test. The full test suite,
typecheck and build must pass, and a browser run plays New Game through the cold open into the intro, plus the ending
credits from `?debug&jump=` at the stinger.

### D7. Path references

About 118 files name the moved paths: loaders, tests, scripts, docs and code comments. All but the archive are updated in
this change: AGENTS.md's map gets an episode row and an episode-credits row, and room rows point at
`src/data/episodes/<episode>/levels/<level>/rooms/<id>.json`. Comments that cite a design decision (`<change> D3`) keep
the citation and only change the path.

## Risks / Trade-offs

- [Another agent edits a moved file mid-move] → The move is one commit made while nothing else is in flight. `git mv`
  keeps history so later merges and blame still follow the file.
- [A loader is missed, so content silently disappears] → The D6 snapshot compares every loaded id and value; a missing
  file shows as a diff. Dialogue and sequence loaders already fail on a reference to an unknown id.
- [Eager globs over `episodes/*/` grow the startup bundle as episodes are added] → Accepted for this change (one
  episode). `add-episode-select` loads an episode's content when it starts.
- [Vite glob patterns and Node paths drift apart] → Both come from the one list in D2; a test checks that the browser
  globs and the Node helper find the same files.

## Migration Plan

1. Snapshot (D6) on the current tree.
2. `git mv` the files (D1). Add `episode.json` and `credits.json`.
3. Update loaders (D2), duplicate checks (D3), credits (D4, D5).
4. Update tests, scripts, docs, AGENTS.md and comments (D7).
5. Snapshot again and compare; run the tests, typecheck and build; browser-check New Game and the ending.

Rollback is reverting the commit; no saved data changes shape.
