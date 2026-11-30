# Proposal

## Why

Thalassa is becoming episodic. The slice is a complete episode, with a cold open, credits, a post-credits scene and a
stinger, and the next episode will come later. New Game should let the player pick an episode: Episode 1 now, and
Episode 2 shown as Coming soon. Finishing an episode should be remembered, and a player should be able to carry their
playthrough into the next episode once it exists. This builds on `episode-content-folders`, which gives each episode its
own folder.

## What Changes

- **New Game opens an episode select** before slot and difficulty. Each episode is a wide card with art captured from
  the game, its number, title and a one-line description. Episode 1, "Thalassa Deep", is playable; Episode 2 is listed as
  Coming soon.
- **Coming soon entries can be focused and clicked.** Clicking opens a small menu screen with the art under signal
  static, "Coming soon", a teaser line and Back. It never starts a game.
- **Episodes unlock and show completion.** Episode 1 is always unlocked. Finishing an episode unlocks the next one and
  shows a checkmark with the word "Completed" on its card. Progress is kept in a profile record separate from save
  slots, so deleting a slot never loses it, and a scratch session never touches it.
- **Starting an episode from the select always starts at its beginning with that episode's stock loadout.**
- **`endEpisode` replaces `endSlice`.** At the end of an episode the credits roll as now. As they begin, the episode is
  marked completed, the next one is unlocked, and an end-of-episode autosave is written that carries the loadout (weapons,
  ammo, health, carried items). When the roll ends and the next episode is playable, a Continue / Main menu choice
  shows. Continue starts the next episode in the same slot with the carried loadout. Otherwise the game goes to the title
  as it does now.
- **Saves record the loadout and the episode** (save version 4, migrated). The hardcoded `chapter: 'slice01'` becomes
  `episode: 'ep01'`.
- **Each episode shows its title card** ("EPISODE 1 / THALASSA DEEP") at a calm moment its sequences choose. If combat
  is active, the card waits until it ends. It plays once per playthrough of the episode, never again on a load or restart.
- **The cold open belongs to an episode.** Episode 1 keeps it; an episode without one starts from its own opening.
- **The title menu's Credits lists finished episodes' credits**, so they never spoil an unplayed episode. With one
  episode, it plays Episode 1's roll directly as now.

## Capabilities

### New Capabilities

- `episode-select`: the New Game episode list, card art, Coming soon screen, completion checkmarks, unlocks and
  which episodes can start.
- `episode-progression`: the end of an episode, the completion and unlock record, the end-of-episode autosave, the
  carried and stock loadouts, the Continue / Main menu choice, and saves that record the episode and loadout.
- `episode-title-card`: the per-episode title card, where it plays, waiting out combat, and playing once.

### Modified Capabilities

- `session-loading`: New Game picks an episode before the slot and difficulty.
- `cold-open`: the cold open plays on New Game only for an episode that has one.
- `slice-stinger`: the stinger ends Episode 1 through the episode ending rather than going straight to the title.
- `end-credits`: credits are the finished episode's own; the roll can end on the next-episode choice; Credits on the title
  menu lists finished episodes.

## Impact

- UI: `src/ui/menus/screens.ts` (new episode and Coming soon screens), menu styles, a card art loader.
- Data: `src/data/episodes/<id>/episode.json` gains status, description, teaser, art, card text, cold open and stock
  loadout; a new `episodes/ep02/episode.json` for Coming soon. Card art in `public/assets/episodes/<id>/card.webp`, made by
  a new capture script under `scripts/`.
- Saves: `src/game/save.ts` (v4 and migration), `src/game/game.ts`, a new profile store next to the save store.
- Session: `src/app/coordinator.ts`, `src/app/session.ts`, `src/app/shell.ts` (episode in the new-game intent, the end of
  an episode, the next-episode handoff), `src/script/gameHost.ts` and `src/script/actions.ts` (`endEpisode`,
  `episodeCard`).
- Sequences: Episode 1's opening sequence gains its `episodeCard` action; the stinger calls `endEpisode`.
- Depends on `episode-content-folders`, which must land first.
