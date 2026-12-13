# W9 and W0 · rinse architecture

## Director revision · offset W9 exit

**Director capture complete.** W9 keeps the south dock door at x84 and the sealed view of the berth at x88. The north mirror and its matching sight-glass trim are gone. The x84 north return has a solid wall, pressed enamel panels, louvred extraction grille, stainless splash skirt and a rail leading across to the x88 pressure door. The pressure covers and brush seals use the same door pivots. The clean side has ivory shoulders, a hooded warm lamp and a 3 m destination sign resolved from W2. The sign reads Research Wing / Research Spine. The door label and caged amber lens on the berth side follow the [painting](../../../../docs/concepts/ep02/dock-decontamination.png).

**W2 handoff**. Confirmed the hub's D_W2_W9 at [22, 0, 21] rot 180, `wing_hale_exit` at [88, 0, 80] and updated arrival test. W8’s `hale_exit` still enters at x84. W9’s `hale_spine` turns from (84.6, 88) through (87.2, 87.95), (88, 87.3), (88, 84.6) to the W2 anchor. The player route goes through (84, 90), (84, 88), (88, 88), (88, 86). No W8 or sequence edits needed. W0’s layout, lights and kit placements are unchanged. The shared wash finish samples separate grain on moving leaves. Only W9 adds rinse impacts timed to the two 14-nozzle lines and a broken reflection under the new lamp.

**Checks**. All 11 passed with `npm.cmd test -- ep02 src/world/kit/ep02/decon/campaign.test.ts src/sandbox/ep02/decon/rooms.test.ts src/world/wingArrival.test.ts`. The new doorway check caught 8.5 mm of overlap on the north LCD. Shortened the trim and verified clearance at both screens. A separate headless sweep over the fixed W9 fittings, sampled 1,001 times per walk segment with a 0.35 m capsule radius, left at least 0.317 m beyond Hale and 0.624 m beyond the player. All 27 sight rays to the sign from the pause mark cleared the fittings. These geometry checks exclude the moving leaves and neighbouring rooms. Room diff whitespace check passed.

**Private campaign review**. The first build encountered an in-progress arrivals-art export, resolved by its owner. Retried `npm.cmd run playtest:serve -- ep02` at `http://127.0.0.1:4180/?level=research_wing&debug&slot=scratch&nosplash&perf&jump=wing_dock_decon`. Isolated High 1280 × 720, 80° FOV, 0.95 exposure. Initial rinse 1.20–6.20 s and PA 7.38 s. Walked north through x88 to W2, then from W2 through the offset turn into W8. No new spray until returning from W8 through x84. Re-entry locked both doors, sprayed 26.33–31.33 s and announced completion at 32.52 s, then released the x88 exit. Walked into W2 at (88.05, 84.28). See [walk log](../../../../previews/ep02-director/W9/walk-complete-log.json). No reported shader, page or route errors. Browser closed and port 4180 released. Hale’s path was checked headlessly. The jump tests the player's movement after his departure.

| Director view | Campaign captures in `previews/ep02-director/W9/` |
| --- | --- |
| North exit, same eye | [Locked](../../../../previews/ep02-director/W9/exit-locked.png) · [Released](../../../../previews/ep02-director/W9/exit-open.png) |
| New wall and offset route | [Solid return](../../../../previews/ep02-director/W9/north-wall.png) · [Hale pause mark](../../../../previews/ep02-director/W9/turn.png) · [Spine axis](../../../../previews/ep02-director/W9/spine-door.png) · [From W2](../../../../previews/ep02-director/W9/return.png) |
| Last rinse | [Matched active](../../../../previews/ep02-director/W9/last-rinse.png) · [Warm dock](../../../../previews/ep02-director/W9/dock.png) · [Drains](../../../../previews/ep02-director/W9/floor.png) |

The doorway light blooms at the centre of the direct view but leaves both sign lines readable. The south view retains the dock's real mullions, ivory PS-3 and violet wash. The earlier comparison below predates the offset route.

## Prior review · before narrowing W2

**13 December 2026 · Campaign rebuild and room checks complete**. Rebuild both internals within the existing chamber footprints. Retain D_W2_W9, D_W9_W8, D_W0_W1, D_W0_W6 and D_R16c_W0 in their existing frames, including aperture, movement, active jamb displays, voice and door triggers. No changes to neighbouring rooms or the centre lines walked in `scripts/playtest-ep02.mjs`.

## Acceptance

- **Last rinse** · [painting](../../../../docs/concepts/ep02/dock-decontamination.png). From standing height the occupied dock should show through a beaded, high-sill inspection port. Use rounded reveal and pressure seals, real lower steel lining, twin bright work tubes, a lower return manifold with brass tips, a compact caged amber lamp, dark lettered sign, steel leaves with hand pulls and kick guards, and wet reflections along the two inset channels. Keep the spine mirror and existing light and spray phases.
- **Research Access** · [painting, upper panel](../../../../docs/concepts/ep02/connectors.png). The smaller wash has worn ivory and green returns, chunky short rainheads, round rails and a recessed cyan station opposite the short service return. Retain the working beacon and its power gate, the 70% forced west opening, service lock and lobby route.
- Inspect the active campaign from both gallery positions, plus adjoining, dry, emergency and oblique views. Walk the door paths. Keep renders geometric and powered by the campaign. Show both the closest match and any differences below.

## Campaign comparison

[Side-by-side gallery](../../../../previews/ep02-rebuild/rinse/index.html) using [the previous rows](../../../../previews/ep02-overhaul/index.html). Selected captures under `previews/ep02-rebuild/rinse/02/` use the original eye positions and campaign rendering at 1280 × 720 on High, FOV 80°, exposure 0.95. HUD and tutorial prompts were hidden.

| Row | Original file under `04-decon/connected/` | Rebuild | Additional view |
| --- | --- | --- | --- |
| W9 · Last rinse | `repeat-rinse.png` | [renewed.png](../../../../previews/ep02-rebuild/rinse/02/renewed.png) | [released.png](../../../../previews/ep02-rebuild/rinse/02/released.png) |
| W0 · Research Access | `wing_decon-dispatch.png` | [wing_decon-dispatch.png](../../../../previews/ep02-rebuild/rinse/02/wing_decon-dispatch.png) | [josh_spine-dispatch.png](../../../../previews/ep02-rebuild/rinse/02/josh_spine-dispatch.png) |

**Framing**. Last rinse uses (86.90, 1.70, 86.81) yaw 2.89159. Research Access uses (73.27, 1.70, 48) yaw π/2. The occupied berth is visible through the actual W9 mullions alongside the pressure door. The yellow sub and perpendicular window of the painting differ from the live ivory PS-3 and the aligned dock. The warning wash remains violet in the active phase. W0 retains the side opening to service and its original jamb controls. The closer painting match is `josh_spine-dispatch.png`, captured with the west door locked from the same eye position using the Josh story state. `wing_decon-dispatch.png` retains the previous gallery’s open door. `released.png` shows warm lighting with a slightly wider view of the W9 right wall.

## Campaign rebuild

- The two hand-edited room files use `floor_wing_wash`, `wing_wash_fittings` and listener-backed emitters via the existing `src/world/kit/ep02/decon/campaign.ts` export. `architecture.ts` builds a pan ceiling at 3.47 m in W9 and 3.19 m in W0 with paired task tubes in real trays, formed jamb surrounds, compressed brush seals, hinges, overhead supply lines and roll-formed corners. The former roof heights were 4 and 3.6 m. Original shell, collision plane and neighbours stay intact behind these interiors.
- `pressings.ts` tracks the pressure slides’ actual travel with room-facing stainless skins, three guide shoes, drawn pulls and bolted kick guards in W9 and flush pressings in W0. Their travel reads the shared pressure leaf after it moves. The arrangement preserves the visible controls, working pockets and original centre lines. `campaign.test.ts` checks that contract against the real door kit.
- `wash.ts` and `wetPane.ts` raise the viewing ledge from 0.36 to 0.87 m, add a radiused layered rubber port, four sill plates and a steel intercom, widen both drain beds and form a lower riser circuit and louvred service hatch. The manifold now emits narrow gravity-accelerated drops from the brass outlets. `surfaces.ts` adds metre-scale rolled grain, edge scuffs, low enamel loss and irregular mineral streaks. A read-only Opus 5.5 High consultation contributed the scratch and wear model. No newly downloaded assets or painted background planes.

## Playtest

- Used private `npm.cmd run playtest:serve -- ep02` builds and the printed scratch URL. Initial inspection on 4180 showed excess violet mist, trim over jamb screens and rainheads obscuring letters in Dispatch. Adjusted spray, metal response, wet highlights, control reveals, head spacing, label width and the settling delay before capturing. Excluded the first run’s two jump landing frames. Inspected the revised build at `http://127.0.0.1:4181/?level=research_wing&debug&slot=scratch&nosplash` in the second slot the hub released. No concurrent copies for this room pair. All browser sessions and servers closed.
- `wing_dock_decon` sprayed from 1.20 to 6.20 s with a single PA at 7.38 s. Walked W9 → W2 → W8 without a new cycle. Re-entry from W8 sprayed at 24.10–29.10 s, PA at 30.28 s, then released north. A manual scratch reload replayed neither event. See `02/restored-log.json`, `02/mirror.png`, `02/spine.png` and `02/steel.png`.
- `wing_decon` crossed from the service side through W0 to R16c and back to W1. The `josh_spine` camera inspection confirmed a locked west door and clear lettering. `jay_r16c` retained its jammed door over a manual reload, with keyboard movement from R16c through W0 to W1 and back past the pressings. See `02/jay-lobby-log.json` and `02/jay-dispatch-log.json`. No page, route or shader errors reported.
- The shared rotating beacon still flares when aligned with the camera in the emergency state, as seen in [Jay’s alarm view](../../../../previews/ep02-rebuild/rinse/02/jay_r16c-dispatch.png). The reference combines a lit red beacon and a closed door. The story gates the siren independently, so the normal closed-door view is unlit at that fixture. The floor approximates broken reflections from practical lights. The dock and its windows remain darker than the painting.

**Focused checks**. All five passed with `npm.cmd test -- ep02 src/world/kit/ep02/decon/campaign.test.ts src/sandbox/ep02/decon/rooms.test.ts`, including the real pressure kit at closed, 70%, open, 45% and closed again. `git diff --check` passed on both rooms. Hub retains full build/typecheck and menu QA.
