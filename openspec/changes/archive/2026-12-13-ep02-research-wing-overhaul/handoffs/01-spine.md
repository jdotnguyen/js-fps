# 01 · Research Spine and vault posts

**Approved 12 December 2026 · Campaign transfer verified.** W2 retains the 8 × 36 m spine and staggered guard positions. A-09 and B-47 use fixed ID plates above the live displays. Both pendant slots stay on the alarm controller. See [the integration record](joins.md) for current results.

[Guard intercept](../../../../previews/ep02-overhaul/hub/action/guard.png) · [Vault posts](../../../../previews/ep02-overhaul/hub/final/reverse.png) · [Emergency view](../../../../previews/ep02-overhaul/hub/final/trails-reverse.png)

The moving intercept played, and the vault restore resumed the fault. The office sightline, cart impact and silent reload passed in both physics modes. The settled corridor pass measured 17.01 ms at 1280 × 720 on High, with a 29.94 fps 1% low and 7,233 median calls.

## Original study report

12 December 2026 · W2 study owner · 2.1 and 2.2 only · **Awaiting visual review**. Shared checkout at `0a6aab2`, including the pre-existing uncommitted W2, wing_vaults, research study, kit and rendering changes. No transfer, registration or master task edits.

**Hub baseline 2.1** · [josh_spine capture](../../../../previews/ep02-overhaul/hub/josh_spine.png) · [Counters](../../../../previews/ep02-overhaul/hub/josh_spine.json) · [Method](joins.md). High, 80° FOV, level pitch, eye (86, 1.7, 85.40), yaw 0°. Mean 39.45 ms, 1% low 1.43 fps, repeated at 35.27 ms and 3.48 fps. Both ran at 1024 × 576 internally with 7,413 calls. Room-owner repeats varied between 20.58 and 27.56 ms with the same draw count.

## Openings and staging

Measured with `readLevel('research_wing')` and cross-checked with [the hub](joins.md) and [the earlier placement](../../ep02-research-spine-refinement/placement.md). The production origin below is the southwest floor corner (82,0,86), with X east and negative Z north. Coordinates in the table are X,Z. Door bottoms are at Y 0, glass at Y 0.35. Door frames, leaves, collision and state remain with the hub. Glass sizes are sheet extents at the grid boundary, before mullions and trim. Glass centres sit 0.15 m inside each owning room. The top trim starts at Y 2.54.

| Neighbour and ID | Kind facing out of W2 | W2 local → world | Width × height in m | Ownership and requested change |
| --- | --- | --- | --- | --- |
| W1 · D_W1_W2 | Wire bulkhead W | 0,−34 → 82,52 | 2 × 2.4 | Keep fire, pry and exit clear |
| W5a · D_W2_W5a | Bulkhead W | 0,−30 → 82,56 | 2 × 2.4 | Opaque. W2 dresses the stationary header |
| W5b · D_W2_W5b | Bulkhead E | 8,−26 → 90,60 | 2 × 2.4 | Opaque. Keep forced opening and Jay route |
| W5c · D_W2_W5c | Pressure E | 8,−34 → 90,52 | 2 × 2.4 | Keep Observation and Keeper access |
| 02 · D_W2_W4 | Glass slide E | 8,−18 → 90,68 | 2 × 2.4 | Keep lock, jambs and aftermath |
| 02 · W4 23,18,w | Sealed pane E | 8,−14 → 90,72 | 3.90 × 2.25 | W4 frame, pane and solid. W2 open edge and 0.10 m reveal |
| 03 · D_W2_W3 | Glass slide E | 8,−10 → 90,76 | 2 × 2.4 | Keep lock-in and override |
| 03 · W3 23,20,w | Sealed pane E | 8,−6 → 90,80 | 3.90 × 2.25 | W3 frame, pane and solid. W2 open edge and 0.74 m reveal |
| 04 · D_W2_W9 | Split pressure S | 2,0 → 84,86 | 2 × 2.4 | Keep decon threshold |
| 04 · W2/W9 22,21,s | Paired sealed panes S | 6,0 → 88,86 | 3.90 × 2.25 each | Each owns its frame and solid. Only W9 faces a mirror |
| 05 · D_W2_freight | Pressure W | 0,−14 → 82,72 | 2 × 2.4 | W2 sign, 05 connector. Keep fire release |

No boundary moves requested. This follows the hub's baseline agreement. Preserve the onward W9/W8 split at (84,90) and paired dock panes at (88,90), Freight entry (70,72) and dispatch (70,64). Keep W2 reciprocal visibility with W3, W4, W5c and W9. Keep existing sealed acoustics, portal culling and light spill. No W1, W5a/b/c or W10 interior work.

The local study is 4 × 24 × 3.6 m, between X ±2 and Z −22…2. W2 is 8 × 36 × 4.5 m. Aligning study centre and south edge by (86,0,84) puts its two walls at X 84 and 88. Aligning its east glass (2,0.69,−4) to W4 in plan takes (88,0,76), which misses W2's west wall by 4 m. Its 3.84 × 2.08 m opening is incompatible with the campaign sheet. Do not use a single joinOffset or scale the kit. Refit each bay. Keep both doors 4 m north of their respective panes. Study Transfer and Containment caps are scale cues only.

### Reserved motion and restore space

- Keep the 3 m campaign aisle X 84.5–87.5, the 7.14 m rib span with 6.70 m inside, and the two lane runs at 84.42 and 87.58. Keep paint at 4 mm under the 8 mm trails, with no crossing bars. Keep the west trim north end at Z 58.30 beside Pruitt.
- Retain the [breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json) sweep of cart A (82.78,65.25) → (88.9,73.2) and tip of B at (83.3,63). Keep the east parked pair, transfer cart (82.95,74.55) and loose case landings (84.18,74.36), (89.17,77.28). Office plinth starts X 89.73 against cart X 89.67 restored. Lab plinth reaches X 89.09 only from Z 78.19. No base cabinets in either landing. Preserve the golf cart at (88.3,84.95).
- [Intercept](../../../../src/data/episodes/ep02/sequences/wing_vaults.json) enters Z 65.8–67.6. Kerrigan leaves (89.45,60), pursues the moving player to 1.3 m and returns after cp_wing_vaults. Pruitt leaves (82.55,57.85) for (88.7,55.4) at the B telemetry fault. Keep screen_east and guard_east through (90,52) to Observation and the Keeper, and guard_north via (87,60.6) and (85.4,56.4). Preserve the W1 approach at Z 55.5–58.5.
- [Jay](../../../../src/data/episodes/ep02/sequences/wing_jay_pass.json) restores the forced doors, empty posts and Kerrigan state. Keep the pass return trigger Z 68.8–70.4 and the route out of B. No changes to anchors, checkpoints, restore, actors, objectives, sequences, trails or scene lights requested.

## Owner evidence

[Comparison board](../../../../previews/ep02-overhaul/01-spine/review.html) · [Original painting](../../ep02-research-spine-refinement/research-spine.png) · [Checkpoint painting](../../../../public/assets/episodes/ep02/concept-art/vault-checkpoint.png). Open the board in this checkout. The paintings are linked directly, with no copies or use as textures. PNGs and camera JSON live in `previews/ep02-overhaul/01-spine/`. File stems below omit the extension. Angles below are yaw then pitch in radians, looking north at (0,0).

### 2.1 · Current campaign

Owned private build via `npm.cmd run playtest:serve -- ep02`, printed `http://127.0.0.1:4181/?level=research_wing&debug&slot=scratch&nosplash` plus `&perf&jump=…`. Fresh isolated headless Chromium contexts, ANGLE D3D11 on Radeon RX 7900 XTX, pointer lock stub, HUD hidden for pictures. High, 1280 × 720 viewport, dynamic buffer, FOV 80°, renderer exposure 0.95. North camera at (86,1.7,85.3999), (0,0), steady lights. Measured requestAnimationFrame intervals and median whole-frame renderer counters including shadow passes. Each sample exceeded 11.2 s, after 9.4 s warmup, second in the same scene after the still.

| Run | Frames | Mean ms | 1% low fps | Median / p95 ms | Median calls | Buffer at end |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| perf1 | 407 | 27.56 | 2.70 | 16.7 / 33.4 | 7,413 | 1024 × 576 |
| perf2 | 545 | 20.58 | 25.66 | 16.7 / 33.4 | 7,413 | 1104 × 621 |

Both runs recorded 11,402,927 triangles across passes and 1,975 visible level draws. The 1% low is 1,000 divided by the mean of the slowest 1% of frame intervals, rounded up to whole frames. The tail and internal resolution varied considerably across samples even with one tab. Do not infer a gain from the second sample. Keep the camera and quality for the connected comparison and check shadow and portal counts before adding reflection or more lamps. The study cannot predict campaign cost.

| View or route | Baseline | Study | Connected follow-up |
| --- | --- | --- | --- |
| South approach | josh_spine, eye above | before-1 → study-1, live-1 | Check both analyst and lab sightlines at full distance. The baseline loses the guards under the dark ceiling |
| Posts | wing_vaults at (86,1.7,66) (0,0), west and east from (86,1.7,58) (±π/2,0) | before-4 → study-4, live-4, live-west, live-east | Keep both vaults opaque. Verify IDs at a grazing angle and screen pairs on their correct sides |
| Moving intercept | josh_vaults at (86,1.7,71.5), walk north to intercept at (86,1.7,66.005) (0,0). Kerrigan in wing_vaults_stop step 2, Pruitt still posted | Poses only | Check actual chase, talk and departures on transfer |
| Same north-facing frame · three states | campaign-4, josh_trails-4, jay_vaults-4 at (86,1.699,63.979) (0,−0.129). Guards absent after the breach | alarm-4 and alarm-1 preview red lighting only. live-fault → live-reset isolates the B telemetry event | Verify the complete alarm, cart throw, forced door, trails and empty posts after restore |
| Back to Freight and the dock | campaign-reverse (86,1.7,58) (π,0). From josh_trails, toward-freight (85.993,1.699,63.018) (2.742,−0.12). Jay landing jay_vaults (86.2,1.7,56.6) (−2.321,0) | reverse, live-reverse | Follow both trails, fire and pass return on transfer. No simulated Freight connection in the study |

The debug placements for the matched states and side views used `placeAtEye` after their named jumps. The moving intercept used W. Plain wing jumps skip story gates. No reload or full progression claim in this pass.

### 2.2 · Study scope

Owned changes are the spine section of [researchStudy.ts](../../../../src/data/episodes/ep02/researchStudy.ts), [ep02-spine.html](../../../../sandbox/ep02-spine.html), [instruments.ts](../../../../src/sandbox/ep02/spine/instruments.ts), this report and local review files. No campaign edits, shared viewer edits, new artwork, dependencies, kit registration or shared material mutations. The hub owns checklist and join decisions.

Use `npx.cmd vite --mode playtest --port 5200` on its printed port. Both studies use High, 1280 × 720, DPR 1, exposure 1.0, adaptation off, warm practical lighting, preview fill, two static 1024² shadow spots and 768 × 432 deck reflection. Both use the same placements. The live preview merges both rooms for static occlusion, so their shading can differ slightly.

| Study camera | Position | Yaw, pitch | Vertical FOV |
| --- | --- | --- | --- |
| 1 · Approach | −0.38,1.6,0.046 | −0.215,−0.002 | 47° |
| 4 · Posts | −0.08,1.6,−4.21 | 0,−0.129 | 61° |
| Live 2 / 3 · A / B | ∓0.49,1.6,−7 | ±π/2,0.058 | 61° |
| Live 5 · Reverse | 0,1.6,−12.2 | π,−0.09 | 61° |

- `/sandbox/research-wing.html` retains its 1 and 4, office views 2 and 3, 1 m checker, Emergency, Motion, flight, comparison wipe and joined-room controls. The shared viewer currently runs all meshes through static world UV projection and discards kit ticks. Specimen canvases have an emissive map only, so their faces appear plain blue and black here. The private study below resolves both issues without editing the common viewer.
- `/sandbox/ep02-spine.html` opens on 4 with the existing `specimen_screen` pieces kept out of the merge. Use 1 for the approach, 2 and 3 for the west and east pairs, 5 for reverse, B to toggle the fault on `w2_jugg_tele`, WASD and drag to move, H to hide controls. The pen starts in its hold phase. It follows the authored cycle and the vitals, ECG and log advance while the cast stays posed. Idle redraws are limited to instrument cadence. This is a visual fault preview in its own page. It has no save or scene hooks.
- In the compact study the south display returns occupy a full structural bay. Both doors centre on local Z −12. Their headers read Stalker Vault and Specimen Vault. A-09 and B-47 sit over the readouts where neither shade covers them. Pruitt leans west and Kerrigan faces the approach east in the campaign's Jay looks and respective lean_wall and idle_crossed poses. Keep the existing campaign post offsets, full-size screens and the north-side placement of B telemetry. The local opposed composition cannot be copied onto W2. Keep X 82.36 at Z 59.1/60.3 and X 89.64 at Z 55.4/56.6. Leave those faces clear for Pruitt's fault inspection.
- The study is deliberately compressed. The marks are at X ±1.14 and the two guard collision proxies leave about 2.45 m between them in the local mockup. The production requirement is 3 m. Do not move the posts or cart inward to match this image. Anchor the new service bends to the two existing 4.5 m ceiling runs and stationary heads at real spacing. Do not put trim on a moving leaf.

### Shared requests and review gate

1. **Optional viewer change for the hub.** In `src/sandbox/researchWing.ts`, leave time-dependent kit objects in their room group after applying their placement matrix. Exclude those meshes from AoMergeBuilder, retain each visible piece's `tick(t, dt, eye)`, and advance those with Motion. Initialise on a held blueprint frame for still comparisons. Confirm outlines, text orientation, independent ticking, isolated-room visibility, emergency and both `?offices` endpoints. The private viewer demonstrates the behaviour. No change to production merge, screens or renderer requested.
2. **Transfer proposal only.** Reuse existing bay, sign and coolant pieces without a new shared API. Preserve the two independent wear seeds on continuous W2 lane runs. Fit the branch endpoints to actual headers and lamp drops. Keep backup patterns, rotating sirens and static headers separately controlled. The two preview fill lights at the posts and the reflection are study tools. Measure existing practical lighting first. No new permanent lights proposed.
3. **Await review here.** Recommend carrying the visible IDs, continuous services, separate hanging lamps and differentiated returns into the existing staggered shell. Hub to confirm acceptance and schedule any future transfer. No approval inferred. Campaign checks for 2.3–2.4, including true guard exits, glass from the connected rooms, cart physics on/off, full story transitions, illuminated and dark restores and connected cost, remain outside this pass.


### Verification and visual comparison · 12 December

[Campaign and live study](../../../../previews/ep02-overhaul/01-spine/comparison.png) pairs the same subjects across different footprints and FOVs. Rows 04 and 05 of the [review board](../../../../previews/ep02-overhaul/01-spine/review.html) compare the original and revised shared study at identical settings and camera positions.

- The strongest match to the Spine painting is the TAG fascia over the approach, with the office visible through glass and the overhead runs converging above the two worn stripes. The strip lights are brighter and deck glare is strongest looking south. Check that balance again in the wider hall under actual scene lighting.
- Against the checkpoint painting, the independent pendants, downward service bends and differing guard stances carry the composition. The cyan IDs are on fixed display supports so the opaque leaves can move freely. The guards occupy less of the frame. The light-coloured elbows and side-by-side widescreen displays use the existing kit. Screen width is compressed to 0.73 m here versus 1.10 m in W2.
- Walked north from 4 through the posts, turned south at (−0.08,1.60,−13.51), yaw −3.141 and pitch −0.129, and inspected the lane paint, wall returns and ceiling at oblique angles. No obvious repeating stains, paired scratches or wear restarts across bays. The lamp and rib cadence remains intentionally regular. Checked the metre grid at 4, both sides of the study glass, Emergency, Motion and both office states. The side grid close-up is partly blocked by Kerrigan. Use grid-4 for scale.
- In the private study, walked through the posts, checked both live pairs, toggled B telemetry off and back on, and checked reverse. Stationary view 4 drew 151 WebGL calls and 336,262 triangles per redraw across passes with cached shadows (study-live-draws.json). Idle redraws follow the instruments at roughly 6 Hz. This makes idle frame time and 1% low unsuitable for comparison to campaign play.
- An enclosure test caught a gap in the first half-bay arrangement. Restored standard full walls with doors centred at −12. Final `npm.cmd run typecheck` passed and `npm.cmd test -- ep02 src/world/kit/corridor.test.ts src/world/roomJoin.test.ts src/world/wingVaults.test.ts src/world/wingBreach.test.ts` passed all 40 tests. Visual choices were checked in the browser. Closed the isolated browsers, stopped the owned campaign and Vite servers and released the capture lock. Awaiting study review before any connected work.
