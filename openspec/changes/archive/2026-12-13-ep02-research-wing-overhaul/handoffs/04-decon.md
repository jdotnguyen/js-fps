# 04 · Dock and dispatch decontamination

**12 December 2026 · 5.1–5.4 verified · Both chambers connected, walked and profiled** — W9 and W0, owner 04, tasks 5.1–5.4. The user authorized end-to-end implementation through the hub after the first study. Baseline captures use the shared working tree based on `0a6aab2` with other owners’ work in flight, before the W0 and W9 edits. Hub registration of `pieces` from `src/world/kit/ep02/decon/campaign.ts` is present. No boundary or setpiece change needed.

[Dock painting](../../../../public/assets/episodes/ep02/concept-art/dock-decontamination.png) · [Dispatch painting, top panel](../../../../docs/concepts/ep02/connectors.png) · [Study page](../../../../sandbox/ep02-decon.html) · [Local comparison](../../../../previews/ep02-overhaul/04-decon/review.html) · [Shared measurements](joins.md)

Open `/sandbox/ep02-decon.html` on a private sandbox server. Use 1–4 for the dock, 5–8 for dispatch and 9 along the pane. Drag to look, WASD to walk, H to hide the controls, G or `?checker` for the metre grid. The slider wipes to the concept painting. The menu holds a pose or changes the story conditions without moving the camera. In W9, R rehearses lock, rinse, drying, PA and release. The emergency presets have no cycle.

## Scope and decisions

- Manually changed `src/data/episodes/ep02/levels/research_wing/rooms/{W9,W0}.json`. New definitions in `src/world/kit/ep02/decon/{campaign,wash,wetPane}.ts` with `campaign.test.ts`. The viewer in `sandbox/ep02-decon.html` and `src/sandbox/ep02/decon/{main,rooms,rooms.test}.ts` copies the seven-room subset into a private Level with the real episode kit, player motor, collision, pressure doors and controllers. It stops in adjacent bays. No active campaign actors, saves, progression or encounter scripting run there.
- W9 retains the W8 PS-3, dock, gantry, W2 cart, PA fixture, paired panes and split doors. A skewed camera replaces the painting’s corner because the window and door are adjacent on the same wall. Epoxy coves, stainless liners, inset grated channels, brass tips, enamel panels, TAG plate, amber lamp and a clipped squeegee frame the work area. A single wet layer sits on the south pane, with no collision or acoustic role. Claude Opus 5.5 High via restricted local CLI contributed the procedural glass film and droplet shader in `wetPane.ts`, reviewed and tuned locally. A shallow runoff shader follows the two strip lights and amber practical. Both effects clear after the rinse and reset on reload. The dock-only manifold wraps the original bar, reducing sprite size and opacity while retaining listeners and ramps.
- W0 uses the second painting’s ivory and green enamel, twin trench drains running toward Dispatch, return rails, round perforated heads, elbow pipes and red lever valves. A cool local light serves the hatch. The rotating ruby beacon keeps the existing emergency event. The south rail stops short of the service door, which has no counterpart in the painting. Dispatch keeps the working pressure door, screens and emergency pry. The north identification plate preserves wayfinding from service.
- The study uses the same `decon:spray`, `wing:sirens` and reset listeners. The R rehearsal follows `wing_arrival` with existing clips, 1.2 s amber, 5 s violet, 1.2 s clearing, completion VO and unlock. A held rinse is silent. Direct clip playback excludes campaign mixing, PA propagation and conversation gates. The study previews a satin leaf finish, warm W8 work light and planar reflection. The campaign retains shared door finishes, W8 lighting and existing render passes, with the W9 local wet glints. No new globally active lights or changed shared materials.

## Openings and staging

Read with `readLevel('research_wing')`. Metres, +X east, −Z north. W9 spans X 82–90, Z 86–90, height 4. W0 spans X 70–74, Z 46–50, height 3.6. Local values below are relative to the fitting pivots (86,0,88) and (72,0,48). The study itself uses world coordinates, with no rotation or translation of the level.

| Neighbour and ID | Kind and facing from chamber | Bottom centre local → world | Width × height | Frame, pane and collision | Request |
| --- | --- | --- | --- | --- | --- |
| W2 · D_W2_W9 | Split pressure N | −2,0,−2 → 84,0,86 | 2 × 2.4 | Hub door | Keep |
| W2 · 22,22,n | Sealed paired glass N | 2,.35,−2 → 88,.35,86 | 3.90 × 2.25 | W9 mirror, W2 clear opposite | Keep |
| W8 · D_W9_W8 | Split pressure S | −2,0,2 → 84,0,90 | 2 × 2.4 | Hub door | Keep |
| W8 · 22,22,s | Sealed paired glass S | 2,.35,2 → 88,.35,90 | 3.90 × 2.25 | W9 clear plus film, W8 clear opposite | Keep |
| R16c · D_R16c_W0 | Pressure W | −2,0,0 → 70,0,48 | 2 × 2.4 | Hub door | Keep pry |
| W1 · D_W0_W1 | Pressure E | 2,0,0 → 74,0,48 | 2 × 2.4 | Hub door | Keep fire exception |
| W6 · D_W0_W6 | Pressure S | 0,0,2 → 72,0,50 | 2 × 2.4 | Hub door, 06 service approach | Retained at existing join with 06 |

Each door's leaf centres move out from ±0.50 to ±1.48 across the wall, with 1.02 m panels. Keep ±1.99 m of pocket behind the frame, clear of the return fittings. Status screens stay at the kit's 1.16 m jamb offset and Y 1.5. The glass coordinates denote the partition edges, with the sheets inset by the existing kit. Keep the clear reciprocal sightline, acoustic seal, structural mullions and dark W9 north face. No second frame, new visibility link or neighbour cutout.

Hale approaches from (94,97) through (93.5,95.4), (90,93.4), (85.2,92.8), (84,91.4) to (84.6,88). His exit passes (84,87.2), (84,84.6), (85.2,82.4) to (86,80). Both walks use 1.7 m/s. Keep the W9 trigger X 82.3–89.7, Z 87–89, Y 0–2.5, the speaker at (82.31,3.2,88), the W0 cross-route and existing blood trail. Flush grilles retain the concrete contact surface. Bar axes stay at Z 87.3/88.7 and 47.3/48.7. No change to anchors, saves, checkpoint landings or door sweeps is proposed.

## Joins and shared work

- All seven openings match the hub’s joins table. Owner 06 retained the service centre and requested separate lamp control, supplied by the W0 slot. No new neighbour apertures, lights, interaction paths, setpieces, shared kit edits or checklist edits requested. The established `D_W0_W6` centre (72,0,50) and door ownership are unchanged.
- Optional future shared controls for per-bar particle density/size and per-face satin finishes would simplify reproduction elsewhere. The port needs neither. Additional real-time reflection passes are excluded from campaign.

## Evidence

All paths below are relative to [the local preview folder](../../../../previews/ep02-overhaul/04-decon/). The private server printed `http://127.0.0.1:4180/?level=research_wing&debug&slot=scratch&nosplash` for the baseline and port 4182 for the first successful connected dock pass. Added `&perf&jump=` plus the jump ID. Disabled tutorial prompts and hid the HUD. Captures use 1280 × 720, High, 80° vertical field of view, renderer exposure 0.95 and eye Y 1.70. Values below list X, Z and yaw in radians with zero pitch.

| Jump / view | Camera | Baseline | Study | Connected |
| --- | --- | --- | --- | --- |
| `josh_dock` · Hale behind glass | 87.60, 92.10, 0.48 | baseline/hale.png | study/hale.png | connected/hale.png |
| `josh_dock` · rinse | 86.90, 86.81, 2.89159 | baseline/rinse.png | study/rinse.png | connected/rinse.png |
| `josh_dock` · drying | same | baseline/tail.png | study/cycle.png captures active rinse | connected/tail.png |
| `josh_dock` · after release | same | baseline/idle.png | study/idle.png | connected/idle.png |
| `wing_dock_decon` · looking south | same | baseline/wing_dock_decon.png | study/open.png | connected/wing_dock_decon.png |
| `wing_dock_decon` · mirror | 86, 89.12, 0 | baseline/reverse.png | study/reverse.png | connected/reverse.png |
| `wing_dock_decon` · looking in | 86.74, 84.53, −2.76159 | baseline/spine.png | study/spine.png | connected/spine.png |
| `wing_dock_decon` · oblique | 89.16, 87.10, 2.07 | baseline/along.png | study/along.png | connected/along.png |
| `wing_decon` · W0 north | 72, 49.28, 0 | baseline/wing_decon-inside.png | study/wing_decon-inside.png | connected/wing_decon-inside.png |
| `wing_decon` · facing Dispatch | 73.27, 48, 1.57080 | Additional concept view | study/dispatch.png (alarm) | connected/wing_decon-dispatch.png |
| `josh_service` · initial landing | 72, 60, 0 | baseline/josh_service.png | Outside subset walk limit | connected/josh_service.png |
| `josh_service` · lock | 72, 52.85, 0 | See landing | study/before.png | connected/before.png |
| `jay_r16c` · service side | 72, 50.98, 0 | baseline/jay_r16c-approach.png | study/jay_r16c-approach.png | connected/jay_r16c-approach.png |
| `jay_r16c` · W0 north | 72, 49.28, 0 | baseline/jay_r16c-inside.png | study/jay_r16c-inside.png | connected/jay_r16c-inside.png |
| `jay_dock` · empty berth | 86.90, 86.81, 2.89159 | baseline/emergency.png | study/emergency.png | connected/emergency.png |

**5.1–5.3 dock findings.** The original spray largely hid the PS-3, frame and panel. The new jet and mist sizes leave the vehicle and locked red jamb visible through the rinse. The north pane reads black looking out, clear looking in from W2. The `wing_dock_decon` landing itself started a rinse, so the two instantaneous mirror and through-glass shots vary in water level. The campaign W8 work area is cooler and the original leaves darker than the study. The heavy frost of the first iteration was thinned to individual irregular trails. Oblique travel, adjacent bays and the one-metre checker views (`study/check9.png`, `study/check0.png`, `study/oblique.png`) showed coherent scale and no obvious duplicate stains. The grating teeth and pipe clips are manufactured repeats.

The real arrival started at the dock with Hale, handoff and radio. The test used camera placement for the viewing stations, E for the exchange and keyboard travel across the thresholds. Hale carried the case through to W2 and despawned. The connected event trace in `connected/repeat-log.json` shows Hale spraying at 43.45–48.45 s then the PA at 56.32 after Voss. Josh’s walk in triggered spray at 76.83–81.83, PA at 83.02 and `cp_wing_spine` with the objective active. Travel W9 → W2 → W8 added no events. Re-entry from W8 triggered exactly one more rinse at 117.03–122.03 and one PA at 123.22. This trace ends during the PA. The debug study also completed a timed five-second spray, released north, crossed both dock doors both ways and took all three W0 routes. Before Comms the study motor stopped against the lock at Z 50.4901. Afterward it crossed in both directions with the lobby sealed.

**Automated checks.** `npm.cmd run typecheck` completed without errors. `npm.cmd test -- ep02 src/world/wingArrival.test.ts src/world/researchWing.test.ts src/world/wingDeath.test.ts src/sandbox/ep02/decon/rooms.test.ts src/world/kit/ep02/decon/campaign.test.ts` passed all 35 tests, including headless validation, route and checkpoint conditions, floor contact/nav, wet-film isolation, drying, reset and study subset integrity.

**5.3–5.4 Dispatch and emergency findings.** A fresh private campaign build served all four jumps on port 4180. From the `josh_service` landing the player walked to the service lock and into W7. The complete call ran through `wing_heins_radio_open` and the checkpoint advanced from `cp_wing_service` to `cp_wing_comms`. The W6 side changed from locked to open. The lobby stayed sealed and Dispatch jammed open. Reloaded a scratch manual snapshot via the game’s load path at the Comms checkpoint. From the W6 approach the player walked north into W0 then west through the 70% opening into R16c. The blackout left the operational door panel visible, without spill from W0 (`connected/after.png`, `post-comms.png`, `blackout.png`). In Jay’s act, reloaded scratch snapshots at each chamber. Walked R16c → W0 → W1 → W0 → R16c, then W8 → W9 → W2 → W9 → W8. All emergency traces contain zero spray or decontamination PA events, including after load. See `connected/{locked,heins,comms,comms-restore,post-comms,blackout,jay-lobby,jay-dispatch,jay-dock-both}-log.json`. These are targeted in-session restores. Menu and whole-episode coverage belong to the hub.

**Performance.** AMD Radeon RX 7900 XTX, headless Chromium D3D11, one tab, warmed 10.5 s RAF samples with the perf path. Each cell shows mean ms / 1% low FPS / median renderer calls including auxiliary passes. 1% low is the reciprocal of the slowest 1% mean. Raw samples and camera metadata live in the capture folders. The study used a seven-room subset with extra preview lighting and reflection, so it cannot establish game performance.

| Jump | Baseline | Study | Connected |
| --- | --- | --- | --- |
| `josh_dock` idle | 16.67 / 59.5 / 2078 | 16.67 / 59.5 / 459 (held rinse) | 17.67 / 29.9 / 2383 (first lamp) |
| `wing_dock_decon` settled | 16.83 / 32.3 / 2054 | See dock | 16.67 / 59.5 / 2269 (final lamp) |
| `wing_decon` | 16.96 / 24.7 / 735 | — | 16.67 / 59.5 / 1023 |
| `josh_service` | 16.67 / 59.5 / 740 | — | 16.67 / 59.5 / 831 |
| `jay_r16c` | 16.72 / 46.4 / 280 | 16.67 / 59.5 / 214 (warm repeat) | 16.67 / 59.5 / 306 |
| `jay_dock` | 16.77 / 38.1 / 576 | — | 16.67 / 59.5 / 656 |

**Final dock check.** The first connected `wing_dock_decon` run cost 17.56 / 29.9 / 2359. Reduced the lamp’s range to 1.9 m, removed its extra shadow pass and skipped dry-film shading. At the same settled eye, a later build returned to 16.67 / 59.5 / 2269. Draw count remains above the initial baseline. Neighbouring rooms and shared code also changed between builds, so these differences cannot all be assigned to the washes. No extra planar reflection in the campaign. The story arrival row retains the first connected measurement. See `connected/wing_dock_decon-recheck.json`.

The final build also confirmed a complete second release. The landing sprayed from 1.20–6.20 s and announced at 7.38. The walk across W2 into W8 added no rinse. On re-entering, the spine locked, spray ran at 49.40–54.40, PA started at 55.58, the north door opened and the dock door closed. A manual reload then restored both doors to ordinary closed states with the trigger disarmed. The event history was unchanged after 9.7 s. See `connected/{repeat-release,repeat-restore,quiet}-log.json`, `connected/repeat-rinse.png`, `repeat-idle.png`, `mirror.png`, `clear.png` and `dry-along.png`. The comparison viewer uses these latest rinse and idle shots. The original campaign captures remain available above.

**Disposition for hub.** Mark 5.1–5.4 complete. Retain the current joins and episode registration. No outstanding W9/W0 route issues. The final study pass recaptured the adjusted risers, rail and beacon. Repeating its anomalous W0 result of 18.23 / 7.1 / 267 (p95 16.8 ms) produced 16.67 / 59.5 / 214 in `study/warm-6.json`. Chromium reported a shader gradient-loop warning in the study. Neither checker inspection nor the final captures revealed a rendering failure. Baselines, study, connected screenshots and comparison viewer are local under the ignored preview directory. The initial campaign retry followed an unresolved adjacent Dispatch kit reference during parallel registration. Fresh builds loaded after the hub registered it. All private campaign servers, sandbox servers, browsers and contexts were closed. The capture lock was released between phases and after the last run.
