# Tasks

## 1. A quiet spawnGroup for an expected repeat

- [x] 1.1 Add the `unlessSpawned` option to the `spawnGroup` step in `src/script/actions.ts` (and its schema, if step options are validated there). When it is set and the group is already triggered, the step does nothing and does not warn. An unknown group still warns. Telling "unknown" from "already triggered" uses the narrowest host query (design D2). Update the step's doc comment. Verify with action tests in `src/script/action.test.ts`: a repeat with the option logs no warning and triggers nothing new, a repeat without it still warns, and an unknown group with the option still warns.

## 2. Spawn the tunnel group behind the door

- [x] 2.1 In `src/data/sequences/action_tunnel.json`, add `spawnGroup r09_tunnel` to `medlab_door` immediately before the `render:warm R09` emit (design D1), and give the `spawnGroup` in `tunnel_enter` `"unlessSpawned": true` (design D2). Verify by updating the medlab door test in `src/script/action.test.ts`. It must check that `r09_tunnel` is triggered before `door D_R07_R09 open` is logged, that `trigger:r09_enter` afterwards spawns nothing new, and that the existing `noWarnings` still holds.
- [x] 2.2 Add an action test for the fallback: with `medlab_open` set and `r09_tunnel` untriggered (as after a restart at `cp_flooded`, or the `r09` debug jump's flags), `trigger:r09_enter` triggers the group without warnings. Verify the test passes with `npm test -- src/script/action.test.ts`.
- [x] 2.3 Run `npm test -- src/script/action.test.ts src/world/slice01.test.ts` and `npm run typecheck`, and verify both pass.

- [x] 2.4 Add the `tunnel_restore` sequence to `action_tunnel.json` (design D4). Verify with action tests: the group comes back after a death once `tunnel_enter` has finished and while it runs, a load spawns it only between the door and the valve and never when cleared, a pause spawns nothing, and nothing warns. Then `npm test -- src/script/action.test.ts src/world/slice01.test.ts` and `npm run typecheck` pass.

## 3. In the game

- [x] 3.1 In a private build (`npm run playtest:serve`, see AGENTS.md "Shared Machine"), play from `cp_security` through the biometric door. Check that `r09_floor_1` is already standing still in the water when the door opens, that nothing appears when stepping onto the landing, and that the splash behind the shut door is not a distraction (design D3). Verify with screenshots from the doorway before and after stepping in. Stop the server and close the browser when done.
  - 2026-11-30, private build, `jump=r07` (`cp_security`): the group spawned about 9 s before the door moved;
    `r09_floor_1` stayed dormant at (13, -1.2, 44) through the opening; stepping onto the landing added no enemy and no
    `[seq]` warning. `r09_vent` emerges behind the shut door and it and `r09_floor_2` walk toward the bend before the
    door opens, then idle (design D1 expected all of them dormant and settled).
  - Splash behind the shut door: the author played it from `jump=r08_attack` and reported it fine.
- [x] 3.2 In the same build, open the `r09` debug jump and die in the tunnel. Check that the tunnel group is there after the jump and again after the restart. Verify by noting both in the task, with a screenshot.
  - 2026-11-30, private build before D4: a death after `tunnel_enter` had finished restarted with an empty tunnel
    (`trig_r09_enter` already spent). Fixed by 2.4.
  - 2026-11-30, private build with D4: all four are there after `jump=r09`, and again after a death deep in the tunnel,
    a second death on the landing, and a death while `tunnel_enter` was running. No `[seq]` warning. Screenshots
    taken after both restarts show `r09_floor_1` standing ahead of the landing.
