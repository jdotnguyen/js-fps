# Episode 02 menu to credits

**PASS full, 856 seconds on the integrated build.** On 12 December 2026 the 19:44 Toronto private build ran in a single Chromium tab from New Game to the completion marker. The [run log](../../../previews/ep02-overhaul/hub/walk-full.log) ends at 20:01. New Game → Research Wing → Slot 1 → Story started from a fresh scratch profile.

The test walked the entire playable route. No jumps, player relocation, injected story events, checkpoint restarts, flag writes or save edits were needed. It used simulated keyboard and mouse controls, debug steering and targeting, native pointer lock disabled, Space to skip the two opening movies and fast-forward through the remaining credit roll. A separate [Freight diagnostic](../../../previews/ep02-overhaul/hub/walk-freight.log) exercised the new walking route in 66 seconds. The permanent script matches the tested copy after adjusting the puzzle import for its location.

The fire checkpoint fired at 440 s. Josh entered Freight at 447 s, took the blackout checkpoint at 463 s, walked the cage gap and stairs, restored power and opened the grille at 486 s. He escaped at 498 s and reached Service at 502 s. Jay took the pass at 677 s, operated the override at 696 s and cleared Track Maintenance at 710 s. The train checkpoint fired at 762 s. Both Security Room sequences played at 780 and 827 s, with the credits starting at 810 s. Continue and the New Game list both confirmed completion. Only Research Wing was marked complete.

Research Wing was already selectable on New Game. The integration pass refreshed its card with the in-game hallway and guards. The existing profile supplies the completion marker.

## Repeat on the integrated game

Use Node 22.6+ and a full private `npm run playtest:serve` build. Set PLAYWRIGHT_CORE to the installed playwright-core folder and PLAYWRIGHT_CHROMIUM to a compatible Chromium executable if needed. Substitute the printed port for 4180. During coordinated work hold the shared Episode 02 lock separately for the build and browser run. Allow about 15 minutes for the run.

```powershell
node --experimental-strip-types scripts/playtest-ep02.mjs 4180 full
```

The shorter `dock` run stops after the handoff. The other diagnostic phases use explicit jumps listed at the top of the script. A failed run exits with an error and attempts a screenshot in the temporary folder. Stop your own server with `npm run playtest:serve -- stop 4180`.

## Earlier assisted run

The 18:46 build passed in 841 seconds at 19:34. The following notes describe that earlier version of the script.

- New Game → Research Wing → Slot 1 (empty) → Story. Saw the cold open and opening cinematic and held Space to skip each. E handed over the case and took the radio. Checked both events and the inventory.
- Josh walked through decon, operated BS-03 and solved Batch 47 variant 0 with the number keys from the puzzle solver. Vault, breach, trails and fire checkpoints fired at 213, 314, 415 and 441 seconds.
- The W2 crossing took cp_freight_entry at 448 seconds. E opened the grille, restored power, released the grille after the hoist parked, and dropped the reject bin. Confirmed the dark and open checkpoints and the escape at 478 seconds.
- The service call finished, Josh died in the story and Jay took control. Jay's checkpoint fired at 632 seconds. He read the dock routes, took the pass, passed the ambush and operated the override with E and the number keys.
- D_maint_R16a was locked at the override. Live mouse and keyboard input cleared the group, wing_jay_w13_done fired at 695 seconds and the gate changed to closed. Jay walked through the doorway and stairs without repositioning. The train checkpoint fired at 748 seconds.
- Security Room prelude at 766 seconds, headline credits at 796 and Security Room return at 813. Episode 02 places its second scene at fraction zero of the roll. There is no additional scene after scrolling. Held Space to fast-forward the remaining credits, clicked Main menu and confirmed Continue showed Episode 2 complete. Only Research Wing was marked Completed on New Game. No player deaths, checkpoint restarts or tracked browser errors.

**Assistance and limits.** The full run used no jumps, injected story events, flag writes or save edits. The harness used debug yaw and pitch for steering and aiming, actor positions for targeting and simulated mouse capture with native pointer lock disabled. It used player.placeAtEye at freight_booth and freight_cover. The two freight traversals and native pointer lock remain unverified by this run. Story, keyboard and mouse on a 960 × 540 headless viewport were tested.

## Failures and fix

An earlier connected run stopped at (78.59, 0, 72) inside freight_entry_hall with the lobby fire still the last checkpoint. The camera crossed before the feet. A failing regression reproduced the missed event. Removing only the redundant room-presence check on freight_storage_enter in Episode 02's sequences/freight_storage.json preserves its one-shot room entry trigger. Both the josh_trails diagnostic and the connected run then passed the crossing.

Earlier harness failures came from a 90-second deadline during breach dialogue, walking toward the locked platform before clearing the group and waiting for the scroll track before looking for the second scene. The harness now waits up to 210 seconds for long dialogue, clears the group via controls and observes the scene before the scrolling credits. An isolated jay_tunnel run also passed through completion in 179 seconds.

## Focused verification

`npm run typecheck` passed. `npm test -- ep02 src/data/episodes/ep02/freightEntry.test.ts src/world/setpieces/freight/freightStorage.test.ts` passed all 14 tests, including the new threshold regression.

`npm test -- ep02 src/game/profile.test.ts src/ui/menus/episodeScreens.dom.test.ts src/app/openingCinematic.test.ts src/app/creditsRun.test.ts src/game/chemStation.test.ts src/game/switchboard.test.ts` passed all 54 tests. All three tests in src/data/creditsEpisodes.test.ts passed on rerun after an independent Episode 04 update. `node --check scripts/playtest-ep02.mjs` and `openspec validate ep02-menu-to-credits --strict` passed.
