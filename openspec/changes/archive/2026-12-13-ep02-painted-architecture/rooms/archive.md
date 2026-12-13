# W4 · Research offices

## Scope

W4 shall keep the sealed observation partition, sliding door, both occupied seats, the working ceiling vent, the analysts' escape to cover and the archive search. Its interior shall frame the paired workstations with a low, serviced ceiling, stocked instrument racks, warm task lighting, survey boards and suspended planting. The depth and change of state must read from W2 and again as the player enters.

* Before the breach, the player can see the analysts, their active instruments and an intact work area.
* After the breach, the same view shows the displaced furniture, darkened equipment and the open vent. Jay can reach all three folders and the uplink, including after loading a save.
* The occupied desk shall face into the window bay as in the [four-metre spine study](../../../../previews/ep02-overhaul/01-spine/live-1.png). Each CRT shall face its own seated operator. Both analysts must be able to leave their chairs and take cover.

## Window bay revision

The four-metre approach in `researchStudy.ts` supersedes the earlier central seating arrangement. A 1.8 m writing desk turned 119° faces two separate seats 0.67 m and 0.99 m from the sealed partition. Each monitor, bezel and support shares one transform with its own display. Individual keyboards, lamp, mug and papers sit under a dropped panel ceiling and two suspended three-tube housings. The study's instrument and records shelves frame the bay. The fern hangs over the window seats. The north rack wall stops 1.22 m short of the chart bench, leaving the entrance and archive connected.

The original rear bench under the working vent stays in use as an unstaffed chart station. Its two CRTs now face opposite seats. The side workstation sits beyond the Tokyo console. The falling archive shelf moves east along the south wall. Both bodies and the tipped chairs are now in the front bay. The three folders and marker moved 1 m north to keep them in the walk-in line. Jay can read the group from (92.12, 67.65) and the Tokyo screen from (96.83, 72.25).

The first navigation check found the original study spacing trapped Hartley. The north shelving now extends into the adjoining cell and both ends of the desk have clearance. The occupied swivel seats block the player and allow each assigned actor to stand. The focused office check now builds a local Recast mesh and verifies a route from each actual seat to its own cover anchor.

### Director review

The [approach](../../../../previews/ep02-director/W4/live/shift-approach.png), [80° window](../../../../previews/ep02-director/W4/live/shift-window.png), [reverse](../../../../previews/ep02-director/W4/live/occupied.png), [after the alarm](../../../../previews/ep02-director/W4/live/after-close.png) and [floor files](../../../../previews/ep02-director/W4/live/files.png) are campaign frames from the first live review of this layout. Josh's exit locked the door. Jay focused and read all four documents, and the four flags persisted after reloading the scratch snapshot.

The overlapping window bars partly obscured Hartley's face, and the window bay read dark beside the spine. After these frames Hartley's seat moved 25 cm north and Petrakis's 17 cm north. The fern moved, both practicals brightened and the screens turned with the seats. The hub owns the slimmer mullions and final hall review. The 15 focused tests in `offices.test.ts` and `wingOffice.test.ts` passed on the revised layout. Measuring each generated display plane's horizontal normal against its own chair centre gave errors of 2.21° for Hartley and 0.10° for Petrakis. All three rear screens were within 1°.

## Earlier campaign pass

The following notes and measurements refer to the superseded central seating layout.

* Six floor and ceiling cells use new structural pieces. The walls use two-tone recessed panels, skirting and a high service band. Paired tube housings hang below flanged beams. Copper lines, clamps and a vent return follow the overhead structure.
* The east bank is a chart chest with twenty drawers, a map and a pinned survey. It brings the rear surface forward by about 1.2 m. The original saved route through x = 100 stays open. The north racks are now individually stocked with lit receivers, cable coils, book files and metal cases. A short wooden cabinet faces the window.
* The paired desks have enamel pedestals, separate drawer fittings, swivels, cabled CRT housings, task lamps with pivot joints and a bent roll of chart paper. Two suspended sword ferns and framed artwork occupy the south side. The archive that falls and the interactive uplink retain their existing kit pieces.
* Flagged pieces swap the three failed tubes, right and side screens, left lamp, mug, chart, spilled papers and tipped chairs. Actor positions, door, glass, vent, anchors, document positions and scene scripts retain their original owners.

## Study correspondence

The [office handoff](../../ep02-research-wing-overhaul/handoffs/02-offices.md) and [study review](../../../../previews/ep02-overhaul/02-offices/review.html) define the 8 × 8 m working area. The campaign keeps its translation of (+90, 0, +70) m inside the retained 12 × 8 m shell. Both profiles, both cover routes, both bodies, the pod and hanging vent, the archive spill, seed 21 shelf and Tokyo display follow that staging. The spare desk moves 15 cm away from the south wall to clear the lining. The chart chest uses the study's actual `telemetry_survey` with larger print dimensions to compensate for the longer room. The instrument housings reuse the study's three channel displays. W4 keeps the campaign's existing gate and checkpoint logic.

The first browser pass showed a service riser over the chart, bright glare off a metal case and loss of the ceiling in the shadows. The revised room moves the riser, shades the survey lamp, reduces tube and indicator output and adds a warm bounce on upper finishes. The shared partition owner opted W4 into reduced glare. The treatment of repeating finishes follows the study's surface sampling.

## Verification

The focused Episode 2 run passed all 29 checks in `offices.test.ts`, `wingOffice.test.ts` and `wingBreach.test.ts`. This covered both door and glass joins, both shelf states, the restored rear route, cover paths, exit lock and breach ordering. The browser pass used the private episode build, High, scratch profiles, headless D3D11, a pointer-lock stub and one context at a time. The analysts sat in their assigned spots and the door locked after Josh walked out. Jay opened the three folders and the Tokyo screen with E. A scratch snapshot and reload retained all four read flags.

## Gallery correspondence

The [paired review](../../../../previews/ep02-rebuild/archive/review.html) shows each painting, the original study, matching campaign cameras and 80° gameplay views. All new frames come from the campaign. Comparison shots hide the HUD. The [arrival](../../../../previews/ep02-rebuild/archive/final/arrival-hud.png) and [Jay's return](../../../../previews/ep02-rebuild/archive/final/jay.png) keep it.

| Original W4 row | Campaign at the study lens | Campaign at 80° |
| --- | --- | --- |
| [Shift change](../../../../previews/ep02-overhaul/hub/action/new-desk.png) | [Desk](../../../../previews/ep02-rebuild/archive/final/study-1-shift.png) · [Glass](../../../../previews/ep02-rebuild/archive/final/study-2-shift.png) | [Desk](../../../../previews/ep02-rebuild/archive/final/desk.png) · [Glass](../../../../previews/ep02-rebuild/archive/final/study-2-shift-80.png) |
| [After the alarm](../../../../previews/ep02-overhaul/hub/final/after.png) | [Glass](../../../../previews/ep02-rebuild/archive/final/study-2-breach.png) · [Desk](../../../../previews/ep02-rebuild/archive/final/study-1-breach.png) | [Hall](../../../../previews/ep02-rebuild/archive/final/after.png) · [Glass](../../../../previews/ep02-rebuild/archive/final/study-2-breach-80.png) |

Both seated profiles, displays and task lamps are visible from the glass at both lenses. At the wider hall angle the fixed steel window frame obscures parts of the fallen analysts. Jay's first-person view covers the lower centre of the desk. The surviving fluorescent flickers, so the illumination varies between captures.

The original gallery desk frame had 0.626% bright pixels (RGB above 241, 223, 193), the first rebuild had 0.874% and the revised desk has 0.058%. The new desk frame is also darker overall. [Renderer sample](../../../../previews/ep02-rebuild/archive/final/stats.json) at 1600 × 900 on an RX 7900 XTX measured 16.7 ms median and 16.8 ms p95 over 139 warm frame intervals at the desk. The room inventory reports 386 draws, 160,634 triangles and 48 materials across both states. The whole scene across all passes measured 3,453 median draws and 6.60 million triangles.

The desk measurement covers only a stationary, warmed camera. The debug overlay at Jay's doorway showed 2 FPS and 175 ms GPU time shortly after the jump. Duration and cause of the slow entry remain unmeasured.
