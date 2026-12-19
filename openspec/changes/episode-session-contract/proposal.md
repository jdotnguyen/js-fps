# Proposal

## Why

`src/app/session.ts` is one 4,170-line function (`createPlaySession`) with 212 imports and no test of its own, and it
was edited in every one of the last 60 commits. Episode behaviour is attached to it in three different ways (inline
blocks, `wireX(deps)` modules imported statically, and the `sessions` registry behind `#episode-world`), so agents
working on different episodes keep editing the same file, and a scoped episode build still carries other episodes'
session code. Episode 2 has no active agent right now, which makes its freight block a safe first port.

## What Changes

- Add one contract for episode session modules: a small static entry per module (which levels it applies to, its debug
  jumps, a lazy loader) and the hooks the session calls at fixed points (frame steps, camera, gates, dispose).
- Add a `sessionModules` list to each episode's world entry, beside the existing `sessions` object, and have the
  session run every module that applies to the loaded level without naming it.
- Port Episode 2's freight encounter and the Episode 2 debug jump tables out of `session.ts` onto the contract
  (phase 1). Play is unchanged.
- Add a guard test that fails when `session.ts` names or imports anything already ported, so ported code cannot drift
  back.
- Build the opening credits from the running episode's own headline instead of Episode 1's (phase 1). Nothing visible
  changes, because only Episode 1's intro shows opening credit cards today.
- Later phases, each waiting until no other agent is working on that episode: port Episode 3 (the `stairwell` level's
  chase, objectives and checkpoints, the conservatory, the signals wing, the relay climax), Episode 1 (commons, Grow
  Hall, tag desks, intercoms, its remaining data imports), Episode 4 (`upper` and the `visit` value) and Episode 5
  (`south`), then remove the old `sessions` object.
- Add the new folder to the "Where Things Live" map in `AGENTS.md`.

Out of scope: splitting the session's engine concerns (loading stages, audio wiring, the loop itself), any change to
how a scene plays, and moving `src/app/upperDeck.ts` or `src/app/southLine.ts` before their phases. Showing opening
credit cards in Episodes 2 to 5 is also out of scope: each needs its cards placed in its own opening, which is authored
work for a change of its own. This change only makes the right headline available to it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-layout`: adds the rule that behaviour belonging to one episode's play session lives in an episode session
  module plugged in through a shared interface, that a scoped build leaves out other episodes' session modules, and
  adds episode session modules to the map of where content lives.

## Impact

- `src/app/session.ts`: phase 1 removes about 500 lines of freight wiring and the Episode 2 jump tables, and adds the
  generic module runner. Other agents have uncommitted edits in this file; see design.md for how the port avoids them.
- New: `src/app/episodeSession.ts` (the contract), `src/app/episodes/ep02/` (freight session module and jump tables),
  `src/app/sessionEpisodes.test.ts` (the guard).
- `src/world/episodes/ep01.ts` to `ep05.ts` and `all.ts`: one added `sessionModules` export each.
- `AGENTS.md`: one row in the "Where Things Live" table.
- No change to data files, assets, saves or public behaviour.
