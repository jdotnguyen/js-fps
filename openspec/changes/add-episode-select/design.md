# Design

## Context

See proposal.md (Why). This change assumes `episode-content-folders` has landed: `src/data/episodes/ep01/` holds
Episode 1's level, sequences, dialogue, cinematic and `credits.json`, with a minimal `episode.json`
(`id`, `number`, `title`, `level`).

What exists today that this builds on:

- **Menus** (`src/ui/menus/screens.ts`): New game is slot, then overwrite confirm, then difficulty, then
  `game.newGame(slot, difficulty)`. Screens are pushed with `Menu.push`; `confirmScreen` is the pattern for a small modal
  screen.
- **Start intents** (`src/app/coordinator.ts`): `{ kind: 'newGame', slot, difficulty, coldOpen: true }`. The session
  already reads an optional `intent.levelParam` for a new game (`session.ts:315`).
- **Saves** (`src/game/save.ts`): version 3, with `chapter: str` always set to `'slice01'` (`game.ts:71`), `level`, health,
  flags, key items and map data. Weapons owned are flags (`weapon:<w>`, `session.ts:1659`). Ammo is not saved.
- **Storage** (`src/core/storage.ts`): `persistentStore(scratch)` gives localStorage, or memory for a scratch session.
- **The ending**: `stinger_priya` calls `endSlice` (`gameHost.ts:325`), which sets `slice_done` and opens the credits
  with `fromSlice: true`, then quits to the title.
- **Title card**: `TitleCard` and the `titleCard` sequence action (`actions.ts:734`).
- **Combat**: `EnemyDirector.inCombat`; the ambient PA already holds its announcements while it is true.

## Goals / Non-Goals

**Goals:**
- An episode list on New Game driven entirely by `episode.json` files, so adding Episode 2 needs no menu code.
- A completion and unlock record that outlives save slots.
- Saves that hold a loadout, so an episode can hand one to the next.
- The episode title card as a data-placed beat that cannot land in a fight.

**Non-Goals:**
- Starting from the middle of an episode (scene or checkpoint select).
- Loading the next episode with no load at all (streaming). The handoff uses the normal loading screen after the roll.
- Per-difficulty completion, achievements or play statistics.
- Making Episode 2 playable. Its folder holds only `episode.json` and card art.

## Decisions

### D1. `episode.json` grows the select fields

```jsonc
// episodes/ep01/episode.json
{
  "id": "ep01", "number": 1, "title": "Thalassa Deep",
  "status": "playable",
  "description": "3,840 metres down, a routine shift begins at Thalassa's dock.",
  "art": "assets/episodes/ep01/card.webp",
  "level": "slice01",
  "coldOpen": true,
  "card": { "title": "EPISODE 1", "sub": "THALASSA DEEP", "s": 4 },
  "startLoadout": { "weapons": [], "ammo": {}, "health": 100, "items": [] }
}

// episodes/ep02/episode.json
{
  "id": "ep02", "number": 2, "title": "Coming soon",
  "status": "comingSoon",                       // "teaser" is optional; Episode 2 has none yet
  "art": "assets/episodes/ep02/card.webp"
}
```

A validator checks it: numbers are unique and start at 1 without gaps; a `playable` episode names a real level and a card;
a `comingSoon` episode has no level, loadout or cold open. Episodes are found with one glob over
`episodes/*/episode.json`, eager, since the files are tiny and the menu needs them at the title. Episode 1's
`startLoadout` is whatever a new game gives today; the task that fills it in reads it from the current new-game path
rather than guessing.

`coldOpen` is a boolean for now, because the cold open's timeline and audio are Episode 1's code. A later episode with
its own cold open turns it into an id.

*Alternative:* a central `episodes.json` list. Rejected: one file every episode edits is the kind of collision the
folders exist to avoid.

### D2. Menu flow

```
New game -> Episode list -> (playable, unlocked) -> Slot -> [Overwrite?] -> Difficulty -> start
                         -> (comingSoon)          -> Coming soon screen -> Back
                         -> (playable, locked)    -> nothing (focus stays)
```

The episode list is a new `Screen` in `screens.ts`. Each entry is a `button` with an `<img>` (lazy, `decoding="async"`)
and text. Coming soon entries are ordinary enabled buttons, so keyboard and gamepad focus reach them, with an
`aria-label` that says "Coming soon". Locked playable entries use `aria-disabled="true"` and stay focusable so the unlock
hint is read out. The static over Coming soon art reuses `public/assets/ui/cold-open-noise.png` as a CSS overlay, still
when reduced motion or reduced flashing is on.

`MenuGameAdapter.newGame(slot, difficulty)` becomes `newGame(episode, slot, difficulty)`. The coordinator's intent gains
`episode`, and sets `levelParam` from the episode's `level` and `coldOpen` from its manifest.

### D3. Card art is captured from the game

A new script, `scripts/capture-episode-art.mjs`, runs against `npm run playtest:serve` the way
`scripts/capture-cam04.mjs` does: opens `?slot=scratch&debug&jump=<scene>`, places the camera from a pose in
`episode.json` (`"artShot": { "jump": "...", "position": [...], "yaw": ..., "pitch": ... }`), hides the HUD, captures,
and writes a 960x400 `.webp` at about 80 KB to `public/assets/episodes/<id>/card.webp`. The shot is data, so re-capturing
after a level change is one command. Episode 2's Coming soon art is a dark capture too (a corridor in shadow under the
static), keeping the tone serious; it can be replaced once Episode 2 has rooms.

The images are plain `public/` assets fetched when the list opens, so the startup bundle is unchanged (startup-bundle
spec).

### D4. The profile record

A new `src/game/profile.ts` keeps `{ version: 1, completed: string[], unlocked: string[] }` under one key in
`persistentStore(scratch)`. That store is memory for a scratch session, so the player's record is untouched there. It
is validated like a save, and a damaged record resets to Episode 1 unlocked rather than blocking the menu.
`unlocked` is stored rather than derived from `completed`, so a future episode could be unlocked another way without a
format change.

*Alternative:* deriving completion from the save slots. Rejected: overwriting a slot would remove the checkmark.

### D5. Save version 4

```
chapter: str                ->  episode: str             ('slice01' -> 'ep01')
                                loadout: { weapons: AmmoWeapon[], ammo: { [w]: { mag, reserve } } }
                                next: nullable(str)       set only on the end-of-episode autosave
```

Health and items keep their current fields. `weapons` mirrors the `weapon:<w>` flags; on load both are set, so code that
reads the flags keeps working. The migration from v3 sets `episode: 'ep01'`, derives `weapons` from the save's
`weapon:*` flags and fills `ammo` with each owned weapon's full magazine and the reserve a new game gives. Today ammo is
not restored at all, so a v3 save loads with no worse ammo than it does now.

### D6. `endEpisode`

`endSlice` is renamed `endEpisode` (the stinger sequence and `gameHost.ts` change together). In order:

1. Mark the episode completed and the next unlocked (profile, D4).
2. Write the end-of-episode autosave (D5) with `next` set to the next episode's id, or `null`.
3. Open the episode's credits with `fromSlice: true`, as now.
4. When the roll ends: if the next episode is `playable`, show the next-episode screen (D7); otherwise go to the title
   as now.

Steps 1 and 2 run before the credits so that Escape at any point keeps them. The `slice_done` flag stays, set as now, for
anything that reads it.

### D7. Next-episode screen and Continue

A full-screen menu screen over the credits' last black frame: the next episode's art, "EPISODE 2", its title, and
Continue / Main menu. Main menu and Escape go to the title. Continue starts a new intent,
`{ kind: 'nextEpisode', save }`, built from the end-of-episode autosave. The session loads the next episode's level with
the normal loading screen (no cold open, cold-open spec), applies the carried loadout instead of the stock one, and
starts the episode from its opening with fresh story flags.

Choosing **Continue** on the title for a slot whose latest save has `next` set runs the same `nextEpisode` intent, so
choosing Main menu loses nothing.

The next episode loads after the roll, not during it: the credits run outside the session, and loading under them would
mean a second world alive while the post-credits scene holds its own renderer (post-credits-scene spec, "The scene
frees everything it loaded"). A load screen after a full credit roll is acceptable.

### D8. `episodeCard` action

A new sequence action, `{ "do": "episodeCard" }`, with no text of its own. It reads `card` from the running episode's
manifest and shows it with the existing `TitleCard`. It:

- Returns at once if the save flag `episodeCard:<id>` is set; otherwise sets it as the card starts, so a load or restart
  never shows it twice.
- Waits while `enemies.inCombat` is true, polling on the scene timers (which already stop while paused), then shows.
- Does not block the sequence: it plays over live control.

A data check counts `episodeCard` actions across each playable episode's sequences and requires exactly one. For
Episode 1 it goes in `intro_shift_change` right after the last opening credit card. Skipping a sequence applies every remaining step's end state at once (`src/script/types.ts:50`), so on a skip
(`instant`) the action does not show the card on the spot: it queues it to show once the player has control, through the
same combat wait. A checkpoint restore that replays the action instantly finds the flag set and shows nothing.

The existing `titleCard` "THALASSA" at the climax is a separate beat and is left alone.

### D9. Title Credits

The shell's Credits button reads the profile. If one or no episode is completed it opens Episode 1's credits directly,
as now. Otherwise it pushes a small list of completed episodes and opens the chosen one's credits without its
post-credits scene (post-credits-scene spec already forbids it from the title).

### D10. Title preload

The title keeps preparing Episode 1's starting level, which is still `DEFAULT_LEVEL`. No title-preload requirement
changes: a different episode or a Continue into Episode 2 misses the preload and loads normally, which the title-preload
spec already allows.

### D11. Decisions made while planning the tasks

- **A finished slot whose next episode is Coming soon.** The end-of-episode autosave always records `next` (the next
  episode's id). Continue on the title, or loading that save, never puts the player back into the finished episode's
  last moment: when `next` is playable it runs the `nextEpisode` intent (D7); otherwise it opens that episode's Coming
  soon screen (D2). With Episode 2 Coming soon, that is what finishing Episode 1 leaves in the slot.
- **The card plays once per playthrough.** The `episodeCard:<id>` mark is kept in the slot's seen record
  (`SaveStore.markSeen`, already used by `skippableAfter`), not in the save flags (D8 said "save flag"). A death before
  the next checkpoint rolls the flags back, which would show the card again; the seen record is never rolled back and
  New Game clears it with the slot.
- **Where a saved loadout is applied.** Loading a save from the menus (Continue, Load game) applies its weapons and ammo.
  A death restart keeps today's behaviour (ammo carries through the restart), so this change does not retune combat.
  Health and items were already restored and stay as they are.
- **Episode 1's stock loadout**, read from the new-game path: the pistol with a full magazine (12) and 36 in reserve
  (`viewmodel.ts` SPECS), health 100 (`MAX_HP`), no items. The shotgun is not owned at the start.
- **Credits per showing.** `EndCredits.show` takes the episode's credits, so one overlay can play any episode's roll
  (D9), and its close callback says whether the roll ended or was closed, so only a roll that ends leads to the
  next-episode screen.

## Risks / Trade-offs

- [The v3 to v4 migration gives a mid-slice save the wrong ammo] → v3 restores no ammo today, so giving full magazines
  and the new-game reserve is no worse than now. A test loads a v3 fixture and checks the result.
- [The card shows later than intended because a fight runs long] → That is the point of waiting. A debug log notes how
  long it waited.
- [Episode 2 is unlocked in players' profiles long before it is playable] → It shows as Coming soon until its manifest
  says `playable`; the unlock just means it opens on release without replaying Episode 1.
- [A second eager glob for manifests at the title] → Manifests are a few hundred bytes each. Images stay outside the
  bundle.
- [Renaming `endSlice` misses a caller] → The sequence validator rejects unknown actions, so a leftover `endSlice` fails
  the data checks.

## Migration Plan

1. Land `episode-content-folders` first.
2. Saves v4 with its migration and tests, then the profile store.
3. Manifest fields, validator, the Episode 2 manifest.
4. Menus (episode list, Coming soon, locked, checkmark), with art captured by the new script.
5. `endEpisode`, the next-episode screen and the `nextEpisode` intent.
6. `episodeCard`, placed in Episode 1's intro.
7. Title Credits list.

Rolling back a released build would leave v4 saves that a v3 build cannot read; the save loader already shows a damaged
save rather than crashing, and nothing has been released, so this is acceptable.

## Open Questions

- Episode 1's art shot: which room and angle. Chosen when capturing; any calm, wide view fits the spec.
- Episode 2's teaser wording. Deferred; until it is written the Coming soon screen shows no teaser line. Episode 1's
  description is spoiler-free on purpose: it may only use what the cold open and the intro's first minutes show.
