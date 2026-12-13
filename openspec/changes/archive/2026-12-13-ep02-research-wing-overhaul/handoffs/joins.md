# Episode 02 · Integrated opening record

12 December 2026 · Wave 1 baseline before study transfers. Read [design D2](../design.md) with these measurements. The hub owns shared openings, doors, visibility, registration and this record. Each owner fits their interior to the boundary below. All coordinates are in metres, X east and Z south. Each grid cell centre is (4i, 4j). The opening centre is two metres from that pivot on the specified edge.

## Production boundaries from readLevel

Door centre lines are at floor level with 2 × 2.4 m leaf openings. For glazing use the structural partition at the named edge. The transparent sheet is 3.90 × 2.25 m at Y 1.475, with a 0.35 m sill and top trim beginning at 2.54 m. Frame and existing reveals further limit the visible area. Keep acoustic and visibility behaviour on the actual partition.

| Owners | Door or passage | Centre X,Z | Pane or condition |
| --- | --- | --- | --- |
| 01 / W1 | D_W1_W2 | 82,52 | Lobby fire route |
| 01 / W5a, W5b | D_W2_W5a, D_W2_W5b | 82,56 and 90,60 | Staggered sealed vault faces. Preserve both live screen pairs. |
| 01 / W5c | D_W2_W5c | 90,52 | Observation owns its two panes onto W5b at 92,54 and 96,54. |
| 01 / 02 | D_W2_W4 | 90,68 | W4 west pane at 90,72. W2 leaves 22,18 east open. |
| 01 / 03 | D_W2_W3 | 90,76 | W3 west pane at 90,80. W2 leaves 22,20 east open. |
| 01 / 04 / W8 | D_W2_W9, D_W9_W8 | 84,86 and 84,90 | Paired panes at 88,86 and 88,90. North mirror faces into W9. |
| 01 / 05 | D_W2_freight, D_freight_entry | 82,72 and 70,72 | Freight owns connector. Spine owns approach sign. |
| 05 | Dispatch passage | 70,64 | 17,16 east and 18,16 west. Preserve moving gate and mutual visibility. |
| 05 / 06 | D_W6_freight | 72,62 | Vestibule south of the join. Confirm one-way story lock. |
| 06 / W7 | D_W6_W7 | 70,52 | Left turn approaching from Freight. |
| 06 / 04 | D_W0_W6 | 72,50 | Released by Comms. |
| 04 / R16c, W1 | D_R16c_W0, D_W0_W1 | 70,48 and 74,48 | Forced passage and fire door respectively. |

## Wave 1 decisions and remaining checks

1. **Spine** — Retain the 18-cell 8 × 36 m envelope X 82–90, Z 50–86 and the 3 m through lane. The 4 m study cannot be translated onto both east and west walls. Rebuild the return bays around the actual openings. Keep the prior [cart clearances](../../ep02-research-spine-refinement/placement.md). The restored cart reaches X 89.67, only 0.06 m from the office plinth at 89.73. The lab plinth reaches X 89.09 only from Z 78.19, beyond the case landing at 89.17,77.28. Preserve the diagonal throw and test both physics modes before accepting a deeper reveal.
2. **Offices** — Campaign X 90–102, Z 66–74. Bind door north and pane south. The original local west pane at Z −2 and door at +2 have the opposite signed separation. Aligning only the pane would land the door at world Z 76, eight metres off and on the lab entrance. For the 8 × 8 m study use local door −2, pane +2, origin (90,0,70) with X from 0 to 8. Preserve north-wall staging. Confirm spare desk, shelf fall and archive, console, both analyst routes and vent before choosing depth.
3. **Lab** — Campaign X 90–102, Z 74–82. For the same local convention use origin (90,0,78), door −2 and pane +2. Preserve access and camera clearance at the existing machine (101.25,78). Any shallower room needs an explicit staging and path check.
4. **Both windows** — The research study's 3.84 m wide pane spans Y 0.69–2.77. Treat it as a visual mockup. Keep the existing partition and fit trim to its real visible limits for the first transfer. Do not attach a second study pane or translate one with a different width and height through `joinOffset`. Validate eye lines, reach and glass sound paths in both directions.

No campaign transfer is approved by this record. Section 1.1 passed 19 checks with `npm.cmd test -- ep02 src/world/roomJoin.test.ts src/world/kit/corridor.test.ts`. The tests cover the socket rules and kit contracts. Current locations above were checked against live level data and the earlier placement notes.

## Campaign baseline · 1.2

Capture folder `previews/ep02-overhaul/hub/` in this checkout. Each jump has an early PNG, a settled PNG and JSON including the camera, internal resolution and measurements. Separate scratch contexts on an Episode 02 private build, High preset, FOV 80°, 1280 × 720 viewport, Radeon RX 7900 XTX via ANGLE D3D11. The camera was left at its jump landing, HTML overlays hidden. After 3.8 seconds, sampled 10.5 seconds of animation-frame intervals and whole-frame renderer counters. The two noisy views were repeated in `warm/` after 12.8 seconds. The 1% low uses the slowest 1% of frame intervals. Calls are the median across all passes, including shadows. Review matched runs before attributing any change to art.

| Jump | Camera XYZ | Mean ms | 1% low fps | Calls | Observation |
| --- | --- | ---: | ---: | ---: | --- |
| josh_spine | 86, 1.7, 85.4 | 39.45 → 35.27 | 1.43 → 3.48 | 7413 | The dynamic buffer fell to 1024 × 576 on both runs. The sign reads, but the long dark hall loses the guards. |
| wing_offices | 92, 1.7, 68 | 16.67 | 59.52 | 3382 | Racks dominate the left side and the far analyst is hard to read. |
| josh_lab | 91.1, 1.7, 76 | 17.27 | 27.96 | 2646 | Neil advances into the centre. The synthesizer is difficult to distinguish beyond him. |
| josh_breach | 91.4, 1.7, 76.4 | 16.72 | 46.45 | 2215 | Red side light in the vacated lab. This landing faces into the room. Check the cart action in reverse on transfer. |
| freight_entry | 78.5, 1.7, 72 | 24.92 → 16.67 | 2.52 → 59.52 | 123 | Entry connector before the double doors. A separate view inside the warehouse is needed for the encounter cost. |
| josh_service | 72, 1.7, 60 | 16.75 | 41.89 | 741 | The approach reads dark. Check the turn into Comms during a full sweep. |

The other five views retained 1280 × 720. The persistent spine outlier warrants a visibility and shadow-pass profile before any added lights. The timing samples include possible shared-machine stalls. They set a comparison point, not a frame-rate guarantee.

Verified `/sandbox/research-wing.html` and `?offices` on the isolated sandbox server. See `spine/hero.png` and `offices/{shift,breach}.png`. A transient unknown kit name during a concurrent office edit cleared on retest. Both B states rendered. The sandbox still reports a nonfatal shader gradient warning.

## Registration and control · 1.3

The existing Episode 02 module already registers the accepted components. `CORRIDOR_PIECES` includes `BAY_PIECES` and `OFFICE_PIECES` for W2 and the W4 study. W3 uses `CHEM_SYNTH_PIECES`, W0/W9 use `DECON_SPRAY_PIECES`, and Freight uses `FREIGHT_PROPS` plus `freightStorage`. The vault approaches and observation room use `SPECIMEN_SCREEN_PIECES` and `TAG_CASE_PIECES`. No duplicate registration or shared contract change was needed for this baseline. Keep later study-only additions private pending review. Add approved registrations through `src/world/episodes/ep02.ts` as part of each transfer.

The unscoped private build loaded `slice01` at `r16b` with the existing concourse finishes and actors. See `r16b.png` and `r16b.json`. All hub browser and server sessions closed.

## Wave 1 review preparation

All three study owners have reported compatible campaign boundaries. No door, pane, corridor footprint or shared viewer change is requested for review. The new sandbox pages are independent. Their interiors and lighting remain candidates.

- [Spine](01-spine.md) — The first vault revision split a four-metre bay. The current study returns the bulkheads to full modules. The original perimeter check now passes unchanged. Retain the campaign stagger rather than copying the opposed study transforms. Compare the room owner's 20.58–27.56 ms repeats with the hub runs. All four samples submitted 7,413 calls, even as timing and internal resolution varied.
- [Offices](02-offices.md) — The proposed 8 × 8 m office now maps both openings with the same translation. Before dropping column 25, check saved positions, cover paths, shelf fall and interaction access in the level. The sealed partition stays with W4.
- [Lab](03-synthesis.md) — Keep the full depth and fixed machine stop. Review the moved island alongside the live operator view and Neil’s return route. The six local furniture pieces are candidates for episode registration after review.

The combined check on the current study data passed 22 tests across the room join, corridor, offices and synthesis clearance suites. Project typecheck passed. Study approval and campaign transfers remain separate tasks.

## Wave 1 approved for campaign transfer · 12 December 2026

The user approved the three playable studies together (2.2, 3.2, 4.2). Integrate in order, keeping the measured openings and current cast.

1. W2 keeps its full length, staggered posts and 3 m aisle. Fit the approved service drops, lights and IDs around the live screens and moving doors.
2. W4 keeps its north door and south window. Fit the compact office after checking old saves, cover, the shelf fall and interaction paths.
3. W3 retains the BS-03 stop and partition. Register the lab furniture in the episode once and use it in both viewers and campaign.

Each connected room needs its own playtest and restore checks. Wave 2 may develop in parallel through study review only.

## Integrated art direction · 12 December 2026

The end-to-end request authorizes all remaining campaign transfers and new concept work. This supersedes the earlier study-only checkpoint. The extra connection reference is [the connector study](../../../../docs/concepts/ep02/connectors.png). Keep the accessible space and the room boundaries where existing mechanics or restored player positions need them.

- W9 and W0 · The dock rinse leaves the vehicle silhouette and locked jamb visible. The emergency path keeps a dry, uninterrupted sightline. Retain the distinct handedness and the pass-through door dimensions in [Decon](04-decon.md).
- W6 · The white line turns with the wall, leaving the cabinet faces visible under both the ceiling strips and the rotating red pool in [Service](06-service.md). Keep both door locations and the floor height.
- W4 · Keep the two desks in a compact front office with a reachable four-metre archive behind them. The rear bay protects older saves, which restore player coordinates directly. The lab machine and glass remain in the same places. W2 has its original eight-metre width for traffic and the moving guard encounter. Full-size instruments use asymmetric service feeds.

- Freight · Keep the silhouetted double doors and indexed aisles at encounter scale. The unlit booth falls to the control lamps during blackout. On essential power, the booth window frames the racks and dispatch has a green exit signal. Keep the dispatch threshold, blackout switches and both connector directions unchanged. Recheck the shelf glare in the [campaign](05-freight.md).

The original wall-clearance exceptions no longer apply. The two plates in W8 and observation and the keeper board now sit level with the fronts of their pilasters. The cross-level test applies the same standard in the wing as in every other level.

## Campaign verification · first three interiors

The `hub/final/` captures are in [the working review folder](../../../../previews/ep02-overhaul/hub/final/). They use High, 1280 × 720 and an 80° field of view. Camera placements in individual rooms and debug jumps were used for these comparisons. The separate menu playthrough uses a fresh profile.

- **W3.** Neil met Josh at the door and returned to his typing pose at the island. E engaged the functioning BS-03. Keyboard inputs 4, 2, 3, 1, 3 completed variant 1. Restart at `cp_wing_batch47` kept Batch 47 and the objective for Lab B. Josh walked back out through the open leaf to the spine. See `hero`, `island`, `machine`, `closeup`, `batch-restore` and `exit`. The machine keeps its actual valve layout and illuminated cylinders. The free path in front of the island is wider than in the painting.
- **W4.** Both analysts stayed in the chairs at the central desk. The banter led into the greeting. Josh walked out at Z 68. The door shut, locked and remained locked across a manual save round trip. `office-intact` and `after` show the same approach to the pane before and after the incident. `archive` shows Jay inside. The final trim extends into the storage bay. Desk parts and books are merged separately per state. The shelf test verifies contact bounds, triangle counts by material and both collider arrangements.
- **W2.** `posts`, `west2`, `east`, `reverse` and `lab-pane` show the two posts and both sides of the spine. The blank strips alongside the walkable route leave room for carts. `trails` and `trails-reverse` show the alert state. The darker windows still expose the offices. `josh_trails-reload` restored the aftermath flags.
- **Surfaces.** The original ivory paint repeated a conspicuous group of dark chips. The office and lab now use a quiet painted panel. Equipment wear, skirting, striping and the work surfaces carry the detail at eye height. Compare `hub/wave1/desk` to `hub/final/desk` and the two `hero` frames.

## Routes and state

The menu playthrough reached the lab, vault intercept and lobby fire. At the Freight threshold the camera entered before the player's feet. That revealed a duplicate presence condition on the one-shot objective and checkpoint. The episode now handles the entry event directly. [Detailed reproduction and regression test](../../ep02-menu-to-credits/handoff.md).

Four document views passed in `hub/action`. Jay walked into the unlocked office and used E to open and close the B-47 acquisition file, transfers, core segregation and Tokyo uplink. Completing the folders set `wing_jay_archives`. A manual save and reload kept all four read flags. The earlier diagnostic pass hid the document overlay and prevented keyboard focus. The successful check used the visible UI.

Kerrigan approached Josh at the vaults, handed control back before walking to his post and called in. Restoring `cp_wing_vaults` resumed the fault, the instrument change and Pruitt's passage through observation into Keeper. See `guard`, `return`, `telemetry` and `keeper`.

The 114-case integration suite passed, including both cart modes, scene restores, gate and office behaviour, study clearance and the pane and portal contracts. The 26 audio and additional kit checks passed. Both level-filtered glass and wall suites passed on the unscoped registry. These test acoustic paths and sealed panes programmatically. They do not rate a listener's mix.

## Alarm and reload

The guard intercept and checkpoint restore ran in the same session as the inside-office alarm. After Pruitt entered Keeper, Josh crossed the office threshold. The alert left the door free until he walked back out. The lock then latched, and the analysts took cover east of the desk. The separate outside run took the normal route from the guard post toward W3. Restarting at the breach kept the office closed.

Through the W3 door, the office occupants disappeared out of sight, Neil and Josh exchanged their radio lines, and the cart and two cases flew across the glazed view. At `cp_wing_trails`, a checkpoint restart retained the open lab door, the trails and the office aftermath. The cart was at its authored rest point (88.9, 0, 73.2). See the `hub/action` captures `alarm`, `cower`, `lab`, `throw`, `cases`, `impact` and `restored`. The manual document checks above cover the return in Jay's act.

The final desk view `hub/action/new-desk` shows the compact composition, a clear view of both faces, visible chart and unbroken dado panelling in the deeper room. The album also includes the actor's approach in `hub/action/guard`. The menu uses the reverse view of the two working posts, captured with `capture-episode-art.mjs --only ep02` from `josh_spine`.

## Integrated performance and visual comparison · 8.4

Open [the paired concept and campaign views](../../../../previews/ep02-overhaul/index.html) from the working checkout. Measurements below come from live worlds on private production copies. The original study and campaign captures remain in each room's folder. The camera, frame and counter records are under `previews/ep02-overhaul/hub/`. All use the same High preset, FOV 80° and 1280 × 720 viewport, using time between animation frames for at least 10 seconds and median renderer submissions including shadow and auxiliary passes. The original W2 sample scaled internally to 1024 × 576. The new pass retained 1280 × 720. The machine was shared across projects, so these are observed timings.

| Location | Evidence | Original mean → latest ms | 1% low fps, latest | Original → latest calls |
| --- | --- | ---: | ---: | ---: |
| Spine from the rinse | `perf/josh_spine` | 35.27 → 17.01 | 29.94 | 7413 → 7233 |
| Offices | `perf/wing_offices` | 16.67 → 16.67 | 59.52 | 3382 → 2877 |
| Synthesis | `final/josh_lab` | 17.27 → 16.67 | 59.52 | 2646 → 2710 |
| Breach from W3 | `action/josh_breach` | 16.72 → 16.67 | 59.52 | 2215 → 2368 |
| Dock decontamination | [W9 settled](04-decon.md) | 16.83 → 16.67 | 59.5 | 2054 → 2269 |
| Freight connector | `perf/freight_entry` | 16.67 → 16.67 | 59.52 | 123 → 81 |
| Service | `perf/josh_service` | 16.75 → 16.67 | 59.52 | 741 → 831 |

W1 and W4 are visible from the same spine position. In an intermediate pass they accounted for 854 and 659 room draws. After grouping the lobby fittings and archive books by finish inside each story state, those counts fell to 548 and 478. The full-frame count fell from 8657 to 7233. A separate warmed W5c close-up confirmed focus on Hale's directive and measured 16.67 ms, 59.52 fps low, 6080 calls at the same eye as the 25-frame outlier. See `perf/jay_vaults`. The slow 100 ms interval did not repeat.

The full build loaded `slice01` at `r16b` (16.67 ms, 59.52 fps low, 342 calls) with its own arched lights and cast. Episode 01 is under independent revision and its R16b file changed during the comparisons. This control checks isolation from Episode 02's gold pillars, board and platform. It cannot establish pixel stability of Episode 01 against the earlier frame. This work left that level alone.

## Alternate physics and door release

Repeated the live lab sequence with `physics=off` on a full private build. Both runs showed the cart and case events at the closed lab leaf, followed by the radio release and the trails checkpoint. Both restored to the identical cart position with the lab open, the office aftermath and the trail objective intact. Compare `hub/action` (physics on) and `hub/off` (physics off).

The W12 override leads to a locked platform door. The sign and objective used to direct Jay to the train without explaining that the W13 encounter must clear first. The objective now explains the unlock. The two motor checks in `wingW13Chase.test.ts` cover the workers' route and the player's passage up the stairs through the released doors. In the campaign Jay used the three switches, cleared the encounter, walked onto the platform, met Heins, took the train and reached both Security Room scenes. The title screen showed Episode 2 complete. See [menu verification](../../ep02-menu-to-credits/handoff.md) for the separate continuous run.

## Connected campaign · 12 December 2026

**Passed in 14 min 16 s.** The full private production build started from New Game → Research Wing → empty Slot 1 → Story. The [log](../../../../previews/ep02-overhaul/hub/walk-full.log) covers the case, radio, BS-03, both sides of the alarm, fire, the full warehouse traverse, Josh's service call, Jay's return, the pass and override, Track Maintenance, train, both Security Room scenes and the return to the title. Continue and New Game showed the completion marker for Episode 02. [Reproduction and limits](../../ep02-menu-to-credits/handoff.md) include the earlier assisted run. The final run used automated inputs and camera steering on a scratch profile. No relocation, checkpoint jumps, state edits or restarts. Opening movies were skipped and the final scroll was accelerated. Native pointer lock, subjective audio balance and other difficulty settings are outside this run.

The Freight entry sequence formerly checked the feet during a camera crossing and could lose the only entry event. The corrected one-shot fired at 447 s, before the dark and open saves at 463 and 486 s. Josh ran under the grille at 498 s. Service and Comms saved at 502 and 602 s. Jay took control at 651 s. The [Freight](05-freight.md) and [Service](06-service.md) room runs also covered reloads, the shut return door and Jay's locked approach.

The [comparison gallery](../../../../previews/ep02-overhaul/index.html) pairs 30 reference and campaign views. All 60 local image paths resolve. The rooms keep usable clearances at the cart, office archive, hoist and actor crossings. The frames document where that changes the silhouette or sightline from the paintings. The gallery and browser logs are local review material in the ignored previews directory. The in-game card comes from the live W2 view.

## Closeout

The two additional `physics=off` runs from `freight_entry` reproduced the outcomes in the physical campaign. With a [6.4 second pause](../../../../previews/ep02-overhaul/hub/rack-6400.log) after the hoist parked, rack A fell. With [immediate release](../../../../previews/ep02-overhaul/hub/rack-0.log), rack B fell. Each run waited up to 13 seconds for each impact. The missed rack stayed upright, as allowed by the encounter, and both routes reached `freight_escaped` in 93 and 87 seconds respectively. The deterministic setpiece tests additionally exercise both impacts together, restore and replay, cargo and route parity across the two modes.

All six room reports are in this directory. Typecheck and the full production build passed on the integrated tree. Focused suites included the 114 integration cases above, the 68 progression checks and 19 cross-episode wall and glass checks. The Vite output still warns about bundle size and the mixed imports of `stalker.ts`. All owned test browsers and private servers closed. No PR was opened and the complete unfiltered test suite was not run.
