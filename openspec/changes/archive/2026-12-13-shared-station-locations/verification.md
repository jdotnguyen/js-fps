# Shared station review

Reviewed on 13 December 2026. Use the paired jumps in [PLAYTEST](../../../../docs/PLAYTEST.md#shared-station-locations). The [migration table](migration.md) records the original placements.

The shared system and visits in Episodes 1, 2 and 4 ship together. The South Line checks below cover the local Episode 5 integration. Its visits, save mappings and related checks stay with the separate `ep05-south-line` change.

## Checks and results

| Area | Evidence |
| --- | --- |
| Readers and registration | The lazy entries for `slice01`, `research_wing`, `upper_deck` and `south_line` resolved to the same data as the disk reader. The scoped registry, kit ids, duplicate checks and identity tests passed. |
| Level construction | Immediate and incremental builds retained stable fixture seeds after reordering. Blacking out and disposing one instance left the other usable. The delayed and immediate body test also checked the fallen pose before the first simulation tick. |
| Episode 1 | All 39 tests in `slice01.test.ts` passed in seven isolated groups to limit memory. The checks included geometry, movement, sightlines, train dimensions and moving lights. Reviewed `r15a`, `transit_ride`, `r16`, `r16b`, `r16_finale` and `drop`. At the same view in `r16`, reduced gore removed surface marks while the crew retained their poses. |
| Episode 2 | The 78-test wing run passed, including both acts, the reunion, surveillance and worker paths, and the platform stairs. Reviewed `josh_r16c`, `jay_r16c`, `jay_r16a` and `jay_keeper`. Loading and restarting scratch snapshots retained Dispatch and the correct act. The dock and concourse aligned with Episode 1 under the scripted lighting. |
| Keeper route | Starting at `jay_keeper`, opened the pass door and used the player motor down to the visible override at approximately (88.6, −0.6, 44.7). Sent the puzzle completion and encounter clear events, opened the gates and walked through W13 at (84.3, 0, 44) and down to the dock at (84, −0.6, 37.2). The closed track's rails, ceiling, fog and cap end outside the playable tunnel. |
| Upper Deck | Reviewed `ud_start`, `ud_window` and `ud_quarters_return`. The reader route, stair gate, window sightlines and return tests passed. The same breakfast area and pendants are visible through the landing glass. |
| South Line | Direct jumps covered both dock visits, Dispatch, both through cars and Kessler. The lowered cars now keep their wheels and track glow below the floor. The navigation test traversed each adjacent pair in both directions, checked control reach and checked the boarding gap. |
| Story and saves | In one scratch run from SL01 to K01, reviewed all four feeds, used the lift, made the cut to Jay, tried all three optional conversations, visited Mina and Josh, recovered Batch 47 and descended. Restart returned to `cp_sl_deep`. A synthetic version 4 position (4, 1.65, −34) resolved into SL05. The resaved standing eye stayed at (0, 1.1, −36) on the next read. |
| Campaign | Compared private ep01, ep02, ep04 and ep05 builds with the full campaign. After an Episode 1 scratch end save, the title's Continue command started Episode 2 in the same tab. The new world had its own three Arrival visits and no Episode 1 departure room or probe flag. All private servers and browser sessions were stopped. |
| Build | Type checking and the production build passed. The entry measured 191.8 kB minified and the startup path 233.3 kB gzipped. The campaign registry chunk measured 1,287.4 kB. Vite still reports the mixed static and dynamic imports of `stalker.ts`. |

## Scope of verification

The browser review used private builds, scratch saves and direct jumps. It used scene controls to place the player at South Line station views, invoke enabled interactions, skip dialogue and exercise restore paths. The Keeper run used debug events for the puzzle and encounter. Focused sequence and world tests covered timing, collisions, handoffs and restart behavior. These were targeted checks, with no full uninterrupted campaign playthrough or full repository test run.
