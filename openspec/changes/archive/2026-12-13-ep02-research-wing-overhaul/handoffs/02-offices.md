# 02 · Research Offices · W4

**Approved 12 December 2026 · Campaign transfer verified.** The compact work area sits inside the original 12 × 8 m footprint. The extra bay remains accessible to older saves. The chart moves to its far wall. Desk parts merge by material within each story state. The connected clearance test now walks the route from the rear bay in both states. See [the integration record](joins.md) for current results.

[Shift](../../../../previews/ep02-overhaul/hub/action/new-desk.png) · [Inside the alarm](../../../../previews/ep02-overhaul/hub/action/alarm.png) · [Archive return](../../../../previews/ep02-overhaul/hub/action/archive.png)

The greeting, exit lock, alarm from both sides, cover, unseen swap and archive interactions passed. The three file reads and the uplink read survived a save round trip. The settled office pass measured 16.67 ms at 1280 × 720 on High, with a 59.52 fps 1% low and 2,877 median calls.

## Original study report

12 December 2026 · Wave 1 · Tasks 3.1 and 3.2 · Office study owner. Shared working tree at `0a6aab2`, including the uncommitted research kit, cast, artwork and viewer. The [hub record](joins.md) fixes the openings. **Study review pending.** No transfer or checklist change. Tasks 3.3 and 3.4 stay with the later coordinated pass.

## Review

[Open the paired screenshots](../../../../previews/ep02-overhaul/02-offices/review.html) · [Full capture folder](../../../../previews/ep02-overhaul/02-offices/)

I recommend the 8 × 8 m composition for visual review. Both seated profiles and the two different readings are legible from the hall. The third desk and searchable floor fit. The actual glass post cuts the outer edge of Hartley’s legs and part of the fern at view 2. The desk view keeps both analysts in frame. The painting has softer highlights, more worn fittings and fuller racks. The cast and poses remain the game’s. The stills preview the two endpoints, with additional access for Jay.

- [Double Shift](../../../../public/assets/episodes/ep02/concept-art/office-shift.png) and [Still Recording](../../../../public/assets/episodes/ep02/concept-art/office-breach.png) were opened and compared visually. No paintings on geometry or new external assets.
- The original `/sandbox/research-wing.html?offices` hardcodes its slider south of the glass and has another post immediately north. It still uses the updated interior. Use **`/sandbox/ep02-offices.html`** on the private sandbox port for the review with the production order. The private viewer adapts the research viewer's assembly, cast, post and deck reflection. Shared viewer, researchStudy, registrations, campaign files and sequence data are untouched.
- `1` desks, `2` glass, `3` wing_offices landing, `4` reverse, `5` files, `6` uplink, `7` approach. Drag and WASD, H hides controls. B toggles Josh on shift / locked aftermath at one camera. J switches between the two aftermath visits. Only Jay gets the three folders and open slider. E opens the existing document via its kit interaction and closes the study reader. No campaign triggers, saves, objective UI or checkpoint writes. Motion previews the seated poses.
- Changed `src/data/episodes/ep02/telemetryStudy.ts`, `src/world/kit/telemetryOffice.ts`, `sandbox/ep02-offices.html`, `src/sandbox/ep02/offices/{viewer,offices.test}.ts` and this report. Review evidence lives under `previews/ep02-overhaul/02-offices/`.

## Openings and staging

| Neighbour | Kind and facing | Bottom centre local → world (m) | Width × height | Owner and request |
| --- | --- | --- | --- | --- |
| W2, D_W2_W4 | glass_slide, W4 west | (0,0,−2) → (90,0,68) | 2 × 2.4 | Keep hub door, leaves, frame and collider. W2 pivot (88,0,68), 270°. No relocation. |
| W2, 23,18,w | sealed glass, W4 west | (0,0.35,2) → (90,0.35,72) | 3.90 × 2.25 | W4 owns wall_glass_partition, mullions, acoustic and collider. W2 keeps 22,18,e open and frames the outside. Retain mutual visibleFrom. No added glass. |

The signed separation is +4 m. Both sockets yield the same `joinOffset` (+90,0,+70), with no rotation. The wall plane is the join reference. The physical sheet is inset 0.15 m and the header begins at 2.54 m. Keep the W2 cart clearance at the existing plinth. No projection into W2 proposed.

**Proposed interior** — two by two 4 m cells, X 90–98, Z 66–74, 3.6 m high, down from X 90–102. Retain columns 23/24 rows 17/18. The adjoining hall in the study is a short 4 m slice of the approach. Production W2 keeps its full 8 m width. Rebuild east wall, ceiling fixture order, light links and room visibility at transfer. Check old saves in column 25 before adopting the shorter footprint. If a saved position can be stranded keep the extra depth until a safe solution is agreed. No change to W3, W2 routes or level IDs.

All staging below is **local X,Z** in metres. Preserve existing IDs in the port.

- Entry and `wing_offices_jump` (2,−2). North and east equipment, clock, bathymetry, six sonar prints, hanging fern and desk carcasses fixed. Pod (4.94,0), spare desk (3.62,3.44), south bank (6.98,3.44), screen (6.98,3.665) at Y 1.15. Keep `wing_tokyo_uplink` in both acts. Keep the sign over it. The 1.40 m bank spans X 6.28–7.68.
- Seated Petrakis (4.89,−1.19), Hartley (4.91,1.19). Allow each to leave eastward past their own seat, via (5.55,±1.26) and (6.32,±1.26) to the proposed cover anchors (6.32,±0.48). Negative Z for Petrakis. Tested 0.30 m radius from clear of seat, not actual stand-up or nav. Keep the existing `cowerDesk_1` and `cowerDesk_0` settles and instant restore. North slump (5.23,−3.48), sprawl (4.98,2.22). Do not flip the staging.
- Shelf (1.79,3.67), same seed 21 and size 1.2 × 2, fallen obstacle X 1.19–2.39, Z 1.845–3.845, height 0.4. File marker (2.12,−0.42). B47 (1.28,−0.32), transfers (2.12,−0.61), segregation (2.96,−0.29). Keep the three `w4_file_*` IDs and act_jay gating. Restore per-file read flags, optional glow, completion line and cp_wing_jay_archives through the existing objective and wing_jay_pass.
- At 0.35 m player radius sweep through the open slider to (2.12,−2), toward files at (2.12,−1.35), around the north aisle at Z −2.66 then down X 6.83 to Z 2.25, and return. The desk approach and screen remain reachable without crossing the shelf. Keep wall decals clear of leaves and both glazing surfaces.

## Transfer requests for the hub

- W2 owner’s [join table](01-spine.md) and the [hub](joins.md) agree on the existing signed separation and sizes. Keep the 0.10 m W2 reveal on its side. No shared viewer, door, material, registration, renderer or dependency changes requested for this review.
- Keep wing_office's entry, banter, look targets, 14 s reminder, exit lock and restore. Retain door script authority and the alarm's inside/outside distinction. Keep wing_breach's `w4_vent` event and `wing_office_dead` unseen swap. Anchor vent over (5.10,0), desk sound and looks over (4.94,0), chair channel near (3.54,1.91), glass near (0.4,2.2), shelf near (1.79,3.67), monitor channel at the third desk. Recheck audibility from W3 through the sealed pane and door. No sequence edits anticipated unless navigation needs explicit corner waypoints.
- If approved, split state-dependent lights from the static shell, bind the surviving workstation to the existing W4 flicker/backup plan and keep spare desk and one pod screen dark after the breach. Keep the private study's reflection, fill and preview post out of campaign estimates. Validate spill from the hall both ways. Use existing prop gates for shelf, papers, chairs and task equipment, and preserve the current density of photographic stains, reduced-gore behavior and hidden changes. The preview uses a sample of those marks.
- Still outstanding for 3.3–3.4 after review and scheduling: campaign transfer, old and new saves, dialogue and alarm inside/out, cover motion, hidden swap, flicker, Jay search and checkpoint reload, objective glow, through-wall sound, actual W2 plinth/cart clearance, comparison at matched quality, visibility and frame cost. No acceptance inferred.

## Evidence

Used `npm.cmd run playtest:serve -- ep02` on the printed `http://127.0.0.1:4181/?level=research_wing&debug&slot=scratch&nosplash` plus `&jump=wing_offices&perf`, then josh_spine and josh_trails. Debug placement after each jump, pinned standing views, hidden HUD. The plain jump skips story setup. The first pass on Medium showed a roughly 0.2 m camera displacement at the overturned cart. Moved north to Z 71.12 and recorded the final High comparison there. Used `npx.cmd vite --mode playtest --port 5200` for the private study. Isolated headless Chrome, D3D11, DPR 1, pointer lock suppressed before navigation, Vite sockets stubbed. All figures below are 1280 × 720, High, exposure 0.95, eye Y 1.70. Camera angles are yaw then pitch in radians, vertical FOV in degrees.

| View or route | Campaign baseline, XYZ | Study, local X,Z | Yaw / pitch / FOV and result |
| --- | --- | --- | --- |
| 1 · desk pair | — | 0.64,0.46 | −1.5 / −0.055 / 56. study-1-shift and study-1-breach |
| 2 · observation | 89.16,1.70,71.12 | −0.84,1.12 | −1.386 / −0.07 / 53 in study-2 pair. Also 80 in matched-2 pair and campaign-josh_spine / campaign-josh_trails |
| 3 · entry | 92,1.70,68 | 2,−2 | −π/2 / 0 / 80. campaign-entry and study-3-shift. Study B from inside is inspection only |
| 4 · reverse | 96.74,1.70,68.30 | 6.74,−1.70 | 1.86 / −0.12 / 80. campaign-reverse and matched-4-shift. Preset 74 |
| Additional interior angle | 90.64,1.70,71.37 | 0.64,1.37 | −1.39 / −0.063 / 80. campaign-desks and matched-1-shift. Distinct from preset 1 |
| Access and scale | Connected pass pending | See study.json | study-files, study-tokyo, study-oblique, study-crossing, study-grid-entry and study-checker |

**Browser checks.** Walked obliquely along the hall and through the slider in both directions. Open shift and Jay both passed. In the locked aftermath a straight approach stopped at X −0.50. The sealed pane stopped the walk at X −0.361. B leaves the desk pair, fern, chart, racks and clock still. One pod display, one desk lamp and one ceiling strip survive along with the independent console and side lamp. The tipped chair was moved out of Hartley’s silhouette and checked from overhead (check-chair.png). The Vite socket stub needed a no-op send for its ping. Final pass clean. E opened the Tokyo status in both visits and each of the three correct file titles for Jay. Verified on-screen status after protecting the kit’s emissive UVs. No access through the shelf required.

**Materials and light.** Checked the 1 m grid across the north run, reverse, shared threshold and deck. No obvious duplicated dirt or lane chips in adjacent bays. World projection and surface variation on repeating finishes, distinct lane seeds and stock, asymmetric rack loads, two drawer wear patterns, individual chart and sonar prints. The structural pitch, folder format and filing spines intentionally repeat. Campaign uses its own fog, automatic adaptation, ordinary lighting and post-breach alarm/flicker. Study uses High post without volumetric fog or eye adaptation, two 1024 shadow spots, reflected concrete, warm practical fills and a dimmer steady return. This does not prove campaign exposure or transition behavior.

### Timing

600 warmed frame intervals per reading. 1% low uses the slowest six. Mean calls across passes measured between frames with renderer auto-reset disabled. The overlay and raw rAF readings are in the jump JSONs and study.json. Separate sessions, 60 fps cap in campaign.

| High · 80° | Mean ms | 1% low fps | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| wing_offices entry, repeat | 16.67 | 59.35 | 3,382 | 4,496,532 |
| josh_spine at pane | 16.67 | 59.52 | 5,980 | 9,276,906 |
| josh_trails at pane, repeat | 16.67 | 59.52 | 4,282 | 4,983,767 |
| Study at pane, Motion on, shift | 16.67 | 59.17 | 355 | 438,374 |

The earlier entry interval included loading stalls (20.70 ms, 2.48 low), the initial return measured 16.84 ms and 29.97 low. Both settled after 11.5 s plus pre-roll on a fresh run. The independent hub entry also recorded 3,382 calls and 59.52 low. The study used 168 geometries and 124 textures. Calls and texture count exceed the graphics skill’s generic 300/60 starting targets. Treat repeated rendering of reflected and shadowed geometry and both loaded states as costs to check before transfer. No campaign speedup claim.

### Visual assessment

| Category | Campaign → study, 0–3 | Evidence |
| --- | --- | --- |
| Art direction | 1 → 2 | Survey station reads through the glass |
| Hero subject | 2 → 2 | Existing two profiles framed by jointed lamps |
| Obstacles | 2 → 2 | Tipped seats, sealed glass and shelf tested with collision |
| Interactions | 2 → 2 | Real archive and screen pages, study-only reader |
| Environment | 1 → 2 | Different shelf loads, chart, cables, rolling stock and clock |
| Materials | 1 → 2 | Steel trim, enamel, paper trace, applied wear and distinct prints |
| Lighting | 1 → 2 | Faces readable, right display dark after the breach |
| Motion | 2 → 1 | Conversation loop and discrete swap only, no alarm choreography |
| UI | — | Developer controls only, no campaign UI changes |
| Performance evidence | 2 → 2 | Matched warmed samples, no connected post-transfer run |

**Verification.** `npm.cmd test -- ep02 src/sandbox/ep02/offices/offices.test.ts src/world/kit/corridor.test.ts src/world/roomJoin.test.ts src/world/wingOffice.test.ts src/world/wingBreach.test.ts` passed 47/47 and `npm.cmd run typecheck` passed. Stopped the frozen copy using `npm.cmd run playtest:serve -- stop 4181`, closed headless contexts and browsers, quit private Vite on 5200, then removed only the empty lock acquired for this run. Review remains in this conversation.

