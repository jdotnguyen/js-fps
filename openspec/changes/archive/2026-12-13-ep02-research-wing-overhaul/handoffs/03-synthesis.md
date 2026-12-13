# 03 · Synthesis Lab | W3

**Approved 12 December 2026 · Campaign transfer verified.** The lab uses seven furniture pieces via the Episode 02 registry. The approved island and Neil’s work position moved together. The BS-03 retains its interaction stop, script and ambient loop. The connected clearance test sweeps Neil’s three segments and the player approach against the campaign props. See [the integration record](joins.md) for current results.

[Work area](../../../../previews/ep02-overhaul/hub/action/work2.png) · [BS-03](../../../../previews/ep02-overhaul/hub/final/closeup.png) · [Door after reload](../../../../previews/ep02-overhaul/hub/action/restored.png)

Neil reached his work station. Josh operated the panel, solved Batch 47, restored the checkpoint and exited with the next objective. The radio release and cart aftermath passed in both physics modes. The settled lab pass measured 16.67 ms at 1280 × 720 on High, with a 59.52 fps 1% low and 2,710 median calls.

## Original study report

12 December 2026 · Dedicated W3 study · 4.1 baseline and 4.2 visual review. Acceptance pending. No approval to transfer, no master checklist edits. Existing checkout `0a6aab2` plus concurrent working tree changes, including W2, its kit and the Episode 02 art. No campaign, shared viewer, dependency, registration or sequence edits here.

[Approved painting](../../../../public/assets/episodes/ep02/concept-art/synthesis-lab.png) · [Study](../../../../sandbox/ep02-synthesis.html) · [Evidence directory](../../../../previews/ep02-overhaul/03-synthesis/) · [Hub join record](joins.md)

The private page at `/sandbox/ep02-synthesis.html` imports `src/sandbox/ep02/synthesis/{main,assemble}.ts`, layout in `src/data/episodes/ep02/studies/synthesis/room.ts` and seven local pieces in `src/world/kit/ep02/synthesis/furniture.ts`. The sweep test is beside the viewer. The art appears only on the comparison slider. Walk with WASD, drag to look, press H to hide the controls. Use 1–9 to reset the view. 3 then E enters the live instrument. Aim and click or use 1–4, R and E. Use the batch menu to change the variant or see finished Batch 47. Neil’s route rehearses the three walks with shortened holds. B previews the locked, red-lit endpoint with Neil absent and the machine finished. Switching endpoints reloads the batch. No story script, audio, profile or save runs in the study.

## Openings and staging

World coordinates, X east, −Z north. W3 remains 12 × 8 × 3.6 m at X 90–102, Z 74–82. Subtract (90,0,78) to obtain hub-local coordinates. Both openings map by that translation without rotation. W2 preview spans its full 8 m width from Z 70 to 86 with temporary end walls. It represents the immediate context only.

| Neighbour and ID | Kind and facing | Bottom centre local → world | Width × height | Frame, pane and collision owner | Change needed |
| --- | --- | --- | --- | --- | --- |
| W2 D_W2_W3 | glass_slide, W3 west / W2 east | (0,0,−2) → (90,0,76) | 2 × 2.4 m | Hub, pivot (88,0,76) at 270° | None. Keep glass leaves, scripted lock, rattle and override. |
| W2 22,20 east / W3 23,20 west | sealed wall_glass_partition, W3 west | (0,0.35,2) → (90,0.35,80) at edge | 3.90 × 2.25 m sheet | W3, single structural frame and collider | W2 leaves east side open and keeps its plinth. W3 trims only the lab side. |

The pane itself sits at X 90.15, top trim begins at Y 2.54. Keep reciprocal visibility, sealed acoustics and the existing W2 reveal depth. No encroachment on the thrown case at (89.17,77.28) or plinth at Z 78.19. Keep the W3 entry sign and W2 facing signage under the existing contract. No shared opening change requested.

- Baseline from `readLevel('research_wing')` and `wing_lab`. Neil (`freight_sci_a`) works at (95.5,77.8), greets at (92.6,76.3), walks to (100.2,76.5) and returns to work, speeds 1.4 / 1.3 / 1.2 m/s. Josh can use the machine immediately. Keep `wing_lab_met`, `wing_batch47_done`, `chem_variant_bs03`, `cp_wing_batch47` and the scripted restoration.
- Proposed internal change only. Move the island from (95.5,78.75) to (94.5,75.45) and `w3_scientist` with its work spot to (94.5,76.4), facing north. Keep greeting and machine stops fixed. Neil stands and works as in the game. The test sweeps his three segments at 0.35 m radius and a 1.2 m player lane via (88,76), (91,76), (93,77.6) to (99.55,78). Check nav, greeting timing and saved landings again in a connected build after review.
- BS-03 remains (101.25,0,78), 90°, `id: bs03`. The original `chem_synthesizer` runs with `bench: false` on a replacement 0.92 m worktop. Keep `josh_synth`, `bs03_target`, `w3_duct` and the room door trigger. Keep the radio and mug clear of the operating cone. The real ChemOperate controller drives the camera, controls, pours and reactor. The study supplies eye rotation and local flags.
- `wing_breach` first removes Neil, then locks on entry. Keep the corridor throw, the unseen Stalker, the sound route at the vent and Heins’s radio release in campaign hands. Previewing the lock does not test those events or checkpoint recovery. Keep the current join and stock door, no shared sequence edits proposed.

## Camera records and evidence

Campaign source `npm.cmd run playtest:serve -- ep02`, printed `http://127.0.0.1:4181/?level=research_wing&debug&slot=scratch&nosplash` plus the named jump and `&perf`. Headless Chromium, D3D11, 1280 × 720, 1×, Medium, 80° vertical FOV, exposure 0.95. Normal light except breach. Yaw and pitch in degrees. Files below are relative to the evidence directory. Each matched PNG has JSON camera data. Campaign stills hide HUD and use the debug view for off-axis angles. The reverse shows Josh’s own first-person body back at the entrance because the debug camera moved independently. The lab sequence was running, so Neil's position differs from the idle study.

| View | Eye X, Y, Z | Yaw, pitch | Campaign / study PNG stems | Connected |
| --- | --- | --- | --- | --- |
| josh_lab, 1 | 92.2, 1.7, 77.65 | −85.41, −4.28 | base-hero / study-hero | pending |
| josh_lab, 2 | 91.1, 1.7, 76 | −90, 0 | base-entry / study-entry | pending |
| josh_lab, 3 | 99.55, 1.7, 78 | −90, −12.60 | base-station / study-station | pending |
| josh_lab, 3 + E | 100.25, 1.48, 78 | −90, about −9 | base-close / study-close | pending |
| josh_lab, 4 | 99.55, 1.7, 78 | 83.47, −3.04 | base-reverse / study-reverse | pending |
| josh_spine, 5 | 87.6, 1.7, 80.1 | −73.77, −2.37 | base-josh_spine / study-josh_spine | pending |
| josh_breach, 6 + B | 91.65, 1.7, 79.52 | 64.71, −2.93 | base-josh_breach / study-josh_breach | pending |
| josh_batch47, 7 | 91.3, 1.7, 76 | 90, 0 | base-josh_batch47 / study-josh_batch47 | pending |
| josh_lab, 8 | 93.1, 1.7, 80.78 | −51.25, −5.26 | base-island / study-island | pending |

[Matched sheet](../../../../previews/ep02-overhaul/03-synthesis/comparison.png) · [Full review](../../../../previews/ep02-overhaul/03-synthesis/review.html) · [Variant comparison](../../../../previews/ep02-overhaul/03-synthesis/variants.png). The standalone 47° composition in `study-plate.png` uses (92.68,1.7,79.72), yaw −52.08°, pitch −4.64° on 9. Only this composition uses a narrower lens. At the BS-03 the settled pitch differs by 0.13° from the captured glide. The jump to the spine drew C while the lab jump drew A. The active instrument comparison uses A. The study leaves the door open during ordinary review, including the through-glass view. The late alarm view is an endpoint comparison, without a timed throw.

## Visual review

The island, field chart and lamp lead into the marked freezer and lit hood, then the BS-03 and radio. Green drawers and satin tops carry between stations. The machine is smaller in the entrance view than in the painting. Keeping the campaign footprint and the existing machine position gives a broad centre aisle. The west window reads in reverse and from W2, outside the east-facing composition. Keep the current cast and standing work pose. Neil's hands hover at the edge of the pad in some idle frames. Check hand contact and the real greeting with the campaign animator before accepting a transfer. The clock and sink are partly hidden at oblique angles. The south storage wall is simpler than the work side.

The 1 m grid, walk past the island, reverse and side views showed no obvious repeated wear patches. Structural hangers and cabinet fronts repeat by design. Merged surfaces use world UVs and varied sampling on repeating photo materials. The chart, list, signs and instrument keep authored UVs. Only W3's local work surfaces use the satin clone. No imported assets. The preview uses a fixed eye adaptation setting, reduced bloom, no volumetric pass, two shadow spots, local task lights and a planar floor reflection. Those differences affect both brightness and cost. Keep the game's render defaults at transfer.

| Review category | Campaign → study (0–3) | Evidence |
| --- | --- | --- |
| Art direction | 1 → 2 | Seafoam, warm lights and steel separate the two stations. |
| Hero | 2 → 2 | Same scientist, now visible beside his work. |
| Obstacles | n/a | No enemy staged in the lab. |
| Interaction | 2 → 3 | Tested all capacities, switches by keyboard, drain and return. |
| Environment | 1 → 2 | Separate hood, sample storage, task lamp, duct and chart. |
| Materials | 1 → 2 | Satin metal, drawer gaps, lip chip and local print. |
| Lighting | 1 → 2 | Legible labware and lit alcove, more specular glare than the painting. |
| Motion | 2 → 2 | Same fluid animation plus the route rehearsal. |
| HUD | n/a | Developer controls only. |
| Performance evidence | 2 → 2 | Matched entry samples below. Connected cost outstanding. |

## Verification and performance

- Walked from W3 to W2 and back, walked obliquely through the lab, stopped against the sealed pane and confirmed the shut door blocked movement. Checked the three walks back to the bench and two lighting states. The red indicator updates with the locked leaves. See `study-greet`, `study-at-machine`, `study-oblique`, `study-window`, `study-josh_breach` and `study-checker`. The route rehearsal follows the proposed paths with shortened waits and no player avoidance. It does not validate live NPC navigation.
- Solved A, B and C by keyboard in **both** the machine sandbox and this room. Each took five transfers. Capacity / start / target per cylinder in mL were A 30–50–80 / 20–10–60 / 30, B 90–50–40 / 60–20–40 / 40 and C 50–30–70 / 10–30–50 / 30. See `machine-0/1/2`, `study-close`, `study-close-1/2` and `study-reactor`. In the study E out and back retained A's partial 0–30–60, R reset it, solving stepped back to the 1.7 m eye and a page reload started fresh. Mouse targeting was not independently tested. The real game uses its own tutorial, pointer lock and checkpoint state.
- The entry measurements in `base-perf.json` and `study-perf.json` used the same 600-frame rolling statistic after warm-up, over 11.3 s of collection. Median WebGL draw submissions count all passes between animation frames, including the reflection. Campaign `&perf` also displayed 60 fps, 59 low, 16.7 ms. The standalone page has no game overlay, so both were measured with the same frame and draw counter.

| Entry at 1280 × 720 | Mean ms | 1% low fps | Median draws |
| --- | ---: | ---: | ---: |
| Campaign | 16.67 | 59.11 | 617 |
| Study | 16.67 | 59.17 | 471 |

The 60 Hz ceiling hides headroom. This is not a connected performance estimate. The study held 270 geometries and 112 textures, above the graphics guide's starting budgets for draws (300) and textures (60). The live BS-03 alone has many independently drawn parts. Profile a connected W3 under campaign lighting and compare with and without the optional floor reflection before adopting any additional render pass. No integrated claim from the study.

- `npm.cmd test -- ep02 src/world/wingLab.test.ts src/game/chemStation.test.ts src/game/chemPuzzle.test.ts src/world/wingBreach.test.ts src/sandbox/ep02/synthesis/clearance.test.ts` passed 27/27. Rechecked the clearance file and `npm.cmd run typecheck` after the final visual edits. Both passed.
- Both private sessions held the Wave 1 capture lock. Used the pointer-lock guard in headless contexts and suppressed Vite WebSockets for the sandbox. Closed the browsers and stopped the private campaign server on 4181 and sandbox Vite on 5200 before releasing each lock.

## Decision for the hub

4.1 captured. 4.2 built and shown for review, visual decision pending. Keep the existing openings in [joins.md](joins.md). No shared edits needed for this study. After approval only, register `synthesisPieces` once in `src/world/episodes/ep02.ts` for W3. Use the local layout as a placement guide and retain the existing structural partition, script, ambient loop, sign resolver, checkpoints and actual light controller. Resolve the vent height against the ceiling bundle while retaining the sound anchor. Verify both door states and the actual throw with no added collision on the hall side. Verify Neil’s greeting and return, immediate equipment access, calibration through Batch 47, exit, lockdown and Heins’s override after reload. The connected pass and tasks 4.3–4.4 remain outside this review.
