# Tasks

## 1. Kill runtime

- [x] 1.1 Add the `toss` event to `src/data/types/kills.ts` (needs `mark`; `s` and `arc` documented for it) and implement it in `src/ai/npcKills.ts`: release the hold, fly her along the arc to the floor mark, land as a kill impact (voice cut, next line, `kill:impact`), nothing in an instant kill; verify with a `toss` case in `src/ai/npcKills.test.ts` (arc, no frame step over 0.5 m, landing on the mark, impact and cut emitted) and the validator case in `src/ai/killRun.test.ts`
- [x] 1.2 Start the window throw's arc from her current height (design D8), leaving contact and rest as they are; verify the existing throw tests in `src/ai/npcKills.test.ts` still pass

## 2. Medical bay props and anchors

- [x] 2.1 In `R08.json`, move the first cart's load to group `r08_cart_load`, give `r08_cart` a tipped `after` pose (on its side toward the back of the room), add `r08_cart2` with three loose items in `r08_cart2_load` and its tipped `after` pose, and add the anchors `r08_toss_from`, `r08_toss_land`, `r08_crawl_mid`, `r08_crawl_end`, `r08_stalk`, `r08_stab_from`, `r08_exit_past`; verify with `src/world/slice01.test.ts` (2.5 m zone exempting only `r08_cart`, the approach lane, the stand spots)
- [x] 2.2 Rewrite `src/physics/r08.test.ts` for the two tips (loads still before, spill on the tips, stay in the room and off her rest, a played run lands at the recorded `after` poses, the skip layout of all four groups with and without physics), record the instruments' `after` poses with `R08_RECORD=1`, and update `docs/physics.md` (R08 paragraph); verify `npm test -- src/physics/r08.test.ts` passes

## 3. Creature and victim poses

- [x] 3.1 Author `blade_maul_downstab_windup` and `blade_maul_downstab` in `src/data/creatures/blade/poses.json`, map `maul_downstab_windup` / `maul_downstab` in `creature.json`, add humanoid fallbacks in `src/data/poses/maul.json` and `kill_pinned` in `src/data/poses/kill.json`; verify the pose and blade-creature tests pass (`src/actors/blade/poseMap.test.ts`, `src/actors/blade/rig.test.ts`, pose library loading) and check the poses in the blade creature sandbox (`/sandbox/blade-creature.html?pose=blade_maul_downstab`)

## 4. The kill data and the scene

- [x] 4.1 Rewrite the `mauled` beats in `src/data/kills.json` after `impale`: shortened `carry`, `toss`, `crawl`, `stab`, `roar`, unchanged `throw`, `still` without the scream and with `r08_exit_past` first on its walk; layouts for all four groups; verify with `npm test -- src/ai/npcKills.test.ts src/ai/killRun.test.ts` and a headless play of the real style on the slice anchors that ends with her at `priya_rest` (within 5 cm), both carts at their `after` poses and one scream
- [x] 4.2 Update the kill step's marks in `action_security.json` and the restore step and blood pools in `action_restore.json`; update the beat list in `src/script/action.test.ts`; verify `npm test -- src/script/action.test.ts src/ai/npcs.test.ts`
- [x] 4.3 Retarget the medbay score (`kill:slam` to `kill:toss`, add `kill:stab`) in `src/data/scores.json` and `src/audio/medbayScore.test.ts`; verify `npm test -- src/audio/medbayScore.test.ts`
- [x] 4.4 Sync `openspec/specs/` references in code comments where they name the slam beat (`src/ai/npcKills.ts` doc comments, `src/world/kit/slice.ts` cart comment); verify `npm run typecheck` shows no new errors

## 5. Browser check

- [x] 5.1 Playtest jump `r08_attack` (`docs/PLAYTEST.md`) on a private `npm run playtest:serve` copy with `?slot=scratch`: capture the lift and lamp hit, the toss and first cart going over, the crawl and second cart going over, the down-stab, the roar on the blade, the window throw and the end state; then skip mid-crawl and check the same end state (the scene has no skip input in play: a skip mid-crawl is checked headless in `src/physics/r08.test.ts`, and the restored end state in the browser from `jump=r09`)

## 6. Limp landing, getting up, limp on the stab (design D14)

- [x] 6.1 Rewrite the `toss`, `crawl`, `stab` and `roar` beats in `src/data/kills.json` with clip tracks of `infected_rise_prone` and `infected_crawl`, with no convulsion; move the crawl's route and events 1 s later; verify with a headless probe of her spine on every frame (no slide over 0.1 m at the landing or the get-up) and `npm test -- src/physics/r08.test.ts src/ai/npcKills.test.ts`
- [x] 6.2 Add the track piece option `inPlace` (`src/data/types/kills.ts`, `src/ai/killRun.ts`), allowed on clip pieces only; verify `npm test -- src/ai/killRun.test.ts`
- [x] 6.3 Remove the unused `kill_pinned` pose from `src/data/poses/kill.json`
