# Design

## Context

See proposal.md for the motivation. The facts that shape the approach:

- `createPlaySession` (`src/app/session.ts`, line 606 to the end) holds 67 nullable `let`s that later code captures by
  closure, a 160-line manual `dispose`, and one frame loop (`new Loop({ update, render })`).
- Episode behaviour reaches it three ways today:
  1. **Inline**: freight (about lines 1625 to 1901, plus about 40 scattered references), the research wing's hide
     view, commons, Grow Hall, intercoms.
  2. **`wireX(deps)` modules** in `src/app/` (`stairwellWiring`, `conservatoryWiring`, `relayClimaxWiring`,
     `signalsWiring`): each has its own deps interface, is imported statically, and is called by name.
  3. **The `sessions` object** exported by `src/world/episodes/epNN.ts` and reached through `#episode-world`:
     `wireTagDesks` (Episode 1), `upper` (Episode 4, lazy), `south` (Episode 5, lazy). Episodes 2 and 3 export `{}`.
- Even with (3), the session names each module: `south?.update(dt)`, `upper?.update(dt)`, `tagDesks?.afterActors()` in
  the loop, and Episode 4's `visit` value in seven places.
- Freight touches the session at these points, which is the minimum the contract has to cover: a lazy import during
  loading, voice and sample preloading, the physics step (`freightThrows.update`), a camera and field-of-view takeover
  in `render`, a sidearm gate (`blocksWeapon`), a PA gate (`freightOwnsPa`), the "squad stays out" rule (`solo`), the
  controller's menu navigation over its death overlay, debug jumps, and cleanup.
- Other agents are working on Episodes 1, 3 and 4 in the same checkout and share one git index. `session.ts` had about
  50 uncommitted hunks from them when this was written, including deletions around the stairwell and wiring calls.

## Goals / Non-Goals

**Goals:**

- One way to attach episode behaviour to a play session, which the session runs without naming the episode.
- Phase 1 lands while the Episode 1, 3 and 4 agents keep working, and never leaves the project failing to typecheck.
- Ported code cannot drift back into `session.ts` unnoticed.
- A scoped build for one episode does not include another episode's session module.

**Non-Goals:**

- Splitting the engine side of the session (loading stages, audio wiring, input handlers, the loop itself).
- Changing how any scene looks, sounds, is paced or plays.
- A general plugin or event-priority system. The hook points are a fixed, short list.
- Showing opening credit cards in Episodes 2 to 5 (D10 only supplies the right headline).

## Decisions

### D1. A static entry and a lazy body

Each module is two parts.

```
entry (static, tiny)                      body (lazy chunk)
+--------------------------------+        +------------------------------+
| id                             |        | wire(services) -> hooks      |
| applies(level, launch)         | -----> |                              |
| jumps?   (debug jump table)    |  load  | everything the scene needs   |
| load(): Promise<body>          |        |                              |
+--------------------------------+        +------------------------------+
```

The entry is imported by the episode's world file and is always present for that episode's build. It carries only
what the session needs before the level is wired: whether the module applies, and its debug jumps (the session reads
jump tables in `sessionStartRoom` and `resolveEntryAudioState`, before wiring). The body is imported only when
`applies` returns true.

`applies` takes the level, not an episode id, because rooms are shared between episodes: freight runs "wherever the
level has the hall" today (`rooms.some(r => r.id === 'freight_hall')`), and that test moves into its entry unchanged.

*Alternative considered:* one object with everything, imported statically. Rejected: it is what the `wireX` modules do
now, and it puts every episode's session code in every build.

### D2. Named hook points in a fixed order, not events

`wire` returns an object whose members are all optional:

| Hook | Called | Used today by |
| --- | --- | --- |
| `preload()` | during loading, awaited before control is released | freight voice lines, Episode 4 samples |
| `beforeGame(dt)` | in `update`, before `game.update` | `upper.placeOnEntry` |
| `physics(dt)` | inside the physics step | `freightThrows.update` |
| `update(dt)` | in `update`, after the cast director | `south.update`, `upper.update` |
| `afterActors()` | straight after the cast director moves bodies | `tagDesks.afterActors` |
| `view(frame)` | in `render`, may return a camera pose and field of view | freight cutscene camera, the wing's hide view |
| `gates` | queried when needed (D3) | sidearm, PA, squad |
| `menuButtons()` | controller navigation over a module's own overlay | freight death overlay |
| `dispose()` | session dispose | all |

The session calls each hook for every active module, in registration order.

*Why not events:* the loop's order matters and is commented as such ("After the director: it moves and animates held
mates"). With named hooks the order is readable in one place; with events or priorities it is not.

*Why a fixed list:* a new hook point is a change to shared code and should be visible as one. If a later port needs a
point that is not here, the port adds it to the contract in its own task.

### D3. Gates are queries the session combines

`gates` holds optional functions: `sidearm(): boolean`, `paFree(): boolean`, `squad(): 'with' | 'hidden'`. The session
asks every active module and takes the most restrictive answer. This replaces `!freightThrows?.blocksWeapon`,
`!(freightOn && freightOwnsPa(...))` and the `solo` flag's freight half. Episode 4's half of `solo` (room `U14`) stays
inline until its phase.

### D4. One services object, narrowed by each module

`session.ts` builds one `SessionServices` object after its systems exist and passes it to every module. Its type lives
in `src/app/episodeSession.ts`. A module declares the slice it uses (`Pick<SessionServices, 'events' | 'audio' | ...>`),
so its tests pass small fakes.

Members that are created after wiring, or replaced during play, are getters, not captured values.

*Alternative considered:* a bespoke deps object per module, as `wireSouthLine` and `wireUpperDeck` have now. Rejected:
each call site is 15 to 30 lines inside `session.ts`, which is exactly where agents collide.

*Trade-off:* the services type can grow into a god object. A member is added only when a module being ported needs it,
and helpers that only one module uses (such as `equipRifles`) move into that module.

### D5. A new `sessionModules` export beside `sessions`

Each `src/world/episodes/epNN.ts` gains `export const sessionModules`, an array of entries, and `all.ts` concatenates
them. The existing `sessions` object is left as it is and loses a key each time a module is ported; the last phase
deletes it.

Every episode file needs the export from phase 1, because a scoped build resolves `#episode-world` straight to one
episode's file. For Episodes 1, 3, 4 and 5 that is one appended line (`export const sessionModules = [];`). This is the
only edit phase 1 makes to files the active agents own.

*Alternative considered:* change `sessions` itself to the new shape. Rejected: it would break the Episode 1 and 4
agents' call sites mid-work.

### D6. Where the modules live

New and ported session modules go in `src/app/episodes/<episode>/`. Phase 1 creates `src/app/episodes/ep02/` with the
freight module, the hide-view module and the jump tables. `src/app/upperDeck.ts`, `src/app/southLine.ts` and the four
`*Wiring.ts` files stay put until their phase moves them.

Scene logic stays where it is (`src/world/setpieces/`). A session module is only the glue between a set piece and the
session's systems (audio, HUD, camera, input).

### D7. The guard names what has been ported

`src/app/sessionEpisodes.test.ts` reads `session.ts` as text and fails if it contains an import path or identifier
from a list of ported things. After phase 1 the list is: imports from `world/setpieces/freight/`, from
`data/episodes/ep02/` and from `app/episodes/` (modules are reached only through `#episode-world`), and the
identifiers `freight` (any case), `FREIGHT_JUMPS`, `WING_JUMPS`, `STORY_JUMPS` and `coverView`. Each later phase adds
its own names. The final phase replaces the list with "no episode id and no import under an episode folder".

*Why not a ceiling on the count of episode names:* a ceiling fails the Episode 1, 3 and 4 agents whenever they add a
line to code that has not been ported yet. A ported-names list can only fail someone who puts ported code back.

The failure message says where the code belongs.

This is a rule test in the test-suite spec's sense (a structural contract any edit could break), not a restatement of
authored data.

### D8. Build beside, then swap

Each port is done in this order so the project typechecks at every step and other agents are never broken:

1. Write the new module and its entry as new files. Nothing imports them yet.
2. Register the entry in the episode's `sessionModules`.
3. Remove the inline block from `session.ts` with a few exact-string edits. Both must not run at once, so steps 2 and
   3 are made together and typechecked before anything else.
4. Add the ported names to the guard.
5. Stage only this change's hunks and commit at once (the index is shared).

An exact-string edit fails if another agent has changed the text it targets. That is the safety property: a failed
edit means re-read and redo, never a silent overwrite.

### D9. Phases and their gates

| Phase | Ports | May start when |
| --- | --- | --- |
| 1 | Contract, runner, guard; Episode 2 freight, hide view, jump tables | now |
| 2 | Episode 3 (it owns the `stairwell` level): stairwell chase, objectives and checkpoints, conservatory, signals wing, relay climax | no agent is working on Episode 3 |
| 3 | Episode 1: commons, Grow Hall, tag desks, intercoms, the `commonsDepartures` and `overheard` data imports | no agent is working on Episode 1 |
| 4 | Episode 4: `upper`, the `visit` value, the `U14` half of `solo` | no agent is working on Episode 4 |
| 5 | Episode 5: `south`; delete `sessions`; tighten the guard | phases 2 to 4 done |

Phases 2, 3 and 4 are independent of each other and can run in any order.

## Risks / Trade-offs

- [A ported scene behaves differently] → Each port ends with the scene's existing unit tests and a browser check of
  its playtest jumps on a scoped copy. Freight's jumps are `freight_entry`, `freight_dark`, `freight_booth`,
  `freight_open`, `freight_cover` and `josh_service`.
- [Hook order differs from the inline order] → The runner calls each hook at the exact line the inline call occupied.
  Where two modules used the same point in a particular order, registration order preserves it.
- [Another agent edits the freight block during the port] → Edits fail to match and are redone (D8). Nobody is
  assigned to Episode 2, so this is unlikely.
- [Another agent's commit sweeps up staged hunks] → Stage and commit in one step, only this change's hunks.
- [The lazy import adds a load hitch] → Bodies are awaited during the loading screen, as `upperDeck` and `southLine`
  are now; none loads during play.
- [The services type grows without limit] → D4's rule, and module-only helpers move into the module.
- [Shader warm-up misses something a module adds late] → Modules are wired before the warm-up stage, as freight is
  today, so what they add to the scene is warmed with everything else.

## Migration Plan

Phase 1 can be reverted as one commit: the old inline block comes back and the new files are unused. No save data,
level data or asset changes, so there is nothing to migrate for players.

### D10. The opening credits take the running episode's headline

The opening credits object is built from Episode 1's `credits.json` headline whatever episode is running. Every
episode's `credits.json` has a headline (four or five cards), but only Episode 1's intro sequence uses the `credit`
action, so the wrong headline has never been visible.

Phase 1 replaces the static Episode 1 import with the running episode's headline, loaded with `loadEpisodeCredits`
during the loading screen. This removes an Episode 1 import from `session.ts` and is the plumbing a later change needs
to show cards in Episodes 2 to 5 (Justin, 2026-12-18: every episode should show opening credits). Placing those cards
is authored, per-episode work and is not part of this change.

## Open Questions

None.
