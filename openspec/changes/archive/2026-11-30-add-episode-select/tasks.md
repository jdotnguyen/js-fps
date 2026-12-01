# Tasks

## 1. Saves that carry the episode and the loadout

- [x] 1.1 Save version 4 (D5): `chapter` becomes `episode`, add `loadout` (`weapons`, `ammo` per weapon `{ mag, reserve }`) and `next`; the v3 migration sets `episode: 'ep01'`, derives `weapons` from the `weapon:*` flags and fills full magazines and the new-game reserve; verify `npm test -- src/game/save.test.ts` passes with a v3 fixture test
- [x] 1.2 Give the viewmodel a way to set ammo, and the game a loadout port the session implements (capture weapons and ammo; apply them); snapshots record the loadout and the running episode, and loading a save from the menus applies it (D11); verify a test saves 7 loaded and 24 in reserve and gets them back on load

## 2. The profile record

- [x] 2.1 Add `src/game/profile.ts` (D4): completed and unlocked episodes under one key in the shell's persistent store, Episode 1 always unlocked, a damaged record resetting to that, and the shell sharing one store with the saves so a scratch session keeps both in memory; verify `npm test -- src/game/profile.test.ts` passes

## 3. Episode manifests

- [x] 3.1 Grow `episode.json` (D1) with status, description, art, cold open, card, stock loadout and art shot; add `episodes/ep02/episode.json` as Coming soon; add a validator and a loader (one eager glob over the manifests) with the D1 checks (numbers from 1 without gaps, playable needs level and card, Coming soon has neither); verify `npm test -- src/data/types/episode.test.ts` passes

## 4. New Game episode list

- [x] 4.1 Add the episode list screen, the Coming soon screen and locked entries with "Finish Episode N to unlock", the "Completed" checkmark, static over Coming soon art and reduced-motion focus styling (D2); New game opens the list before slot and difficulty; verify with a menu test that drives the list on a DOM stub
- [x] 4.2 Carry the episode through `MenuGameAdapter.newGame`, the coordinator's intent and the session: the episode's level, its cold open only when it has one (cold-open, session-loading), and its stock loadout applied at the start; verify a coordinator test that an episode without a cold open shows the loading screen
- [x] 4.3 Add `scripts/capture-episode-art.mjs` (D3) and capture `public/assets/episodes/ep01/card.webp` and `ep02/card.webp` from a private build; verify both files exist at 960x400 and under about 120 KB, and the list loads them only when it opens (the startup bundle test still passes)

## 5. Ending an episode

- [x] 5.1 Rename `endSlice` to `endEpisode` (action, host, game host, stinger sequence): mark completed and unlock the next (profile), write the end-of-episode autosave with `next` and the loadout, then open the episode's credits (D6); verify the action and game host tests
- [x] 5.2 Pass the episode's credits into each showing and report whether the roll ended or was closed (D11); when the roll ends and the next episode is playable, show the next-episode screen with Continue and Main menu; Escape and a Coming soon next go to the title (D7); verify `npm test -- src/app/creditsRun.test.ts src/ui/credits.dom.test.ts`
- [x] 5.3 Add the `nextEpisode` intent: the next episode's level in the same slot at the save's difficulty, fresh story flags, the carried loadout, health and items, no cold open; Continue on the title for a save with `next` runs it, or opens the Coming soon screen when that episode is not playable (D11); verify coordinator and game tests

## 6. The episode title card

- [x] 6.1 Add the `episodeCard` action (D8): it reads the running episode's card, does nothing once the slot has seen it, marks it, waits until the player has control and no enemy is in combat, then shows the card over live play; a skip queues it the same way; verify action tests for the combat wait, the skip and a restart
- [x] 6.2 Place it in `intro_shift_change` after the last opening credit and add the data check that each playable episode places it exactly once; verify `npm test -- src/script/intro.test.ts` and the new check

## 7. Credits on the title menu

- [x] 7.1 Credits on the title plays Episode 1's credits directly when one or no episode is finished, and otherwise lists the finished episodes and plays the chosen one's credits without its post-credits scene (D9); verify a menu test for both cases

## 8. Docs

- [x] 8.1 Update AGENTS.md (episode manifests and card art, the profile record) and `docs/PLAYTEST.md` (the episode list, Coming soon, the end of Episode 1, the title card); verify the documented URLs and steps match the game

## 9. Verification

- [x] 9.1 Run `npm run typecheck`, `npm test` and `npm run build`; verify they pass (apart from failures already on the base commit) (`src/world/shellLightSlots.test.ts` fails on the base commit too: R15b slots 7-10)
- [x] 9.2 Browser-check on `npm run playtest:serve`: New game shows the list with Episode 1's art and Episode 2 Coming soon (its screen, Back); Episode 1 starts through slot and difficulty into the cold open and intro, and the title card shows after the last opening credit; the stinger's credits roll and return to the title, where Episode 1 shows Completed and Continue opens Episode 2's Coming soon screen; no console errors

## Workflow follow-up

- Archive `episode-content-folders` and this change once reviewed.
