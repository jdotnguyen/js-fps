# Berth and security architecture

## Director reconstruction

This pass supersedes the dimensions and gallery evidence below. Campaign room edits are confined to W8 and W1. No door, script, shared kit or shared test changes.

- **W8 Berth 14** now spans 20 × 12 m. The west shop moved four metres closer to the sub and the crane track shortened to 17.4 m. The working well grew from 8 × 4 m to 10 × 5.2 m, bounded by x82–92 and z94–99.2. Six floor cells carry the opening, with cut steel walkways along the south and east. The water, strip reflections, shore hose, stanchions, drains, guard cables and safety markings follow the new perimeter. A rope-wound capstan replaces the near bollard. The hull, hatch, hook, handover and south counter coordinates remain fixed.
- **W1 Security** retains the W0 entrance, W6 glass, W2 exit, scripted fuel sites and camera feed. The detector now faces the seats, with a 2.2 m opening across the diagonal route. Hinged staff gates, floor markings and sensor case align with it. The drinks cabinet, clock housing, plant and cage light flank the desk from the waiting area. The monitor racks have brass-edged returns and a duty clipboard. The double lamp housings share the two original ceiling circuits, with three total lamp slots in smoke. Both intact and charred sets follow the new plan.
- **Traversal** was checked against the real collision geometry. The first Recast run found the route from W9 to the south counter cut off. Moving the cable drum east and turning the west cart restored paths around the pool. A new regression test checks the gate, counter approach, pass approach and return in Jay's act. Hale still crosses the south W9 door at about x84.25, within 0.25 m of the x84 centre.
- **Checks** passed all 25 scoped tests across arrival-art/campaign, arrival-art/navigation, wingArrival, wingLobby and researchWing. The six-cell test samples the whole well at 10 cm intervals to detect breaks in the perimeter, blocked internal seams and gaps in the deck. No wall clashes appeared in the isolated W8/W9/W1 fixture.
- **Rendered campaign review** in the [director gallery](../../../../previews/ep02-director/berth/review.html) includes W8 `berth-side.png`, `berth.png`, `decon.png`, `hale.png`, `empty.png`, `routes.png`, `pass-prompt.png` and W1 `desk.png`, `desk-close.png`, `lobby-spine.png`, `burning.png`, `smoke.png`, `charred.png`. All 26 gallery references resolve. A private ep02 scratch run with pointer lock disabled confirmed the enlarged water surface, clear bow, W9 registration, scanner orientation, fire and damaged state. Jay opened the route terminal via E, dismissed it with Escape and took the pass with E. Both flags were true in playing mode. The browser and server on 4180 closed cleanly.
- **Remaining differences** include brighter water reflections than in the painting, a separate W0 door between the cabinet and desk and the actual waiting seats farther back. The frames revealed a bright reflected spot on the sign and an overly simple plant near the drinks cabinet. After the frozen build I changed the sign varnish, eased the three lobby lights and replaced the near plant with a folded-leaf palm. All ten arrival-art, navigation and lobby tests passed on those edits. They need a fresh frame in the next approved browser slot. Two external NPCs (`wing_arrival_pier`, `wing_arrival_east`) warned about their `office` look falling back to crew.

## Earlier painted architecture pass

## Acceptance

- W8 shall show a weathered ivory PS-3 with a dark waterline, bowed glazed nose, three task lights, portlights, bolted skin, exposed machinery and railings. The same hull shall show through W9. Its aft hatch, external envelope, pool clearance and departure in Jay's act shall match the campaign.
- The working bay shall frame the vessel with an overhead crane, sloped striped coamings, segmented rails, rippling water, drainage, a west workbench and south route terminal. Hale's path and Jay's route and pass prompts shall remain usable.
- W1 shall use a deep green reception desk below four bulky analog monitors with a screening lane and waiting furniture. Retain the separate six-tile camera feed, the W6 sightline, the fire sources and independent charred state. Keep at least 1.4 m clear through the detector.
- Both rooms shall use built plate walls, ribs, exposed overhead services and warm lights with controlled emission. Art shall be procedural geometry and surface finishes, preserving the W0, W2, W6 and W9 connections.

## Gallery targets

The original rows are W8 “Berth 14” and W1 “Security”. W9 “Last rinse” is the shared comparison for the view through the glass. The first pass had a charcoal barrel hull, sterile green graphs, exposed shelf boxes and clipped white lights.

## Implementation

- The new arrival_ps3 model has a swept ivory hull with a painted wrap, individual seam fasteners, a curved transparent bow over a small cockpit, three caged lamps, the port-side cabin windows, starboard portlights, hoses, propulsors, guards and a hatch at the original cue. Its hull and hardware span 7.275 × 3.358 m with 2.715 m above deck and 0.225 m to the crane hook. The shared dock_sub kit and cinematic assets are untouched.
- W8 now has a transverse crane and portal frames, a sloped striped rim, guard cables and a separate shore connection, a new workbench against the west wall, and warm caged wall lamps. The south counter still holds the actual terminal and pass. W8 and W1 use new plate walls and new ribbed ceiling tiles with paired controllable lamps.
- W1 now has a rolled metal counter, a four-tube analog station with an intercom, banker’s lamp and files, a steel detector case, a leather sofa and a bottled drinks machine. The tube atlas depicts three different surveillance stills and static. The existing live six-tile feed is on the north wall beyond the scanner. Opus 5.5 High contributed the CRT module. I reviewed the code, clipped the feeds to their individual atlas tiles and adapted it to the desk.
- Updated the Episode 02-specific researchWing and wingLobby tests to exercise the replacement pieces directly. Unchanged checks cover the vessel envelope, route clearance, fuel registration, charred copies and the light budget. New tests check the well guard and surface parity and verify the bulbs retain their controller bindings.
- The locally merged arrival_desk_fittings produced 9 meshes and 3,736 triangles in the focused Node fixture, down from the 151 meshes originally reported for this gate. The test requires one mesh per material and checks that the burned copy does not affect the intact one. These counts exclude the new separate CRT station and browser-only print materials.
- All 19 focused checks passed in the scoped campaign, researchWing and wingLobby suites.

## Campaign verification

The first private build was blocked by an in-progress cinematic import. Retried after the module landed. On the first playable scratch build, captured wing_dock, wing_lobby, jay_lobby, jay_dock, the fire via wing:lobby_approach in josh_trails and the opening with Hale, with pointer lock disabled. Jay read wing_dock_routes via E, closed it with Escape and collected P_track_maint_pass via E. Both read:wing_dock_routes and wing_jay_pass_taken were true in playing mode.

The first W9 comparison exposed a reversed port marking. Corrected the UV orientation. I also found rear-facing viewport geometry and visible lettering inside the cabin, then corrected the glass and gasket winding, lined the cabin, softened lamp emission, and distinguished the interactive DOCK CONTROL desk from the BERTH W-1 workbench.

First-pass visible room groups at player height were 105 meshes and 197,066 triangles for W8, 94 and 144,302 on return, 292 and 78,826 for W1 and 315 and 79,000 after the fire. These are room-group counts, excluding other rooms, first-person models, shadow passes and post-processing. Performance for the full route belongs to the integration run.

The 8 × 4 m guarded pool has less visible water than the reference because the cockpit and machinery fill the existing collision envelope. The detector crosses the real offset route between W0 and W2. The seats and drinks machine stay in the south half, so they appear in the reverse view. The original scripted fire remains at the counter, bin, sofa and bench.

## Gallery mapping

The [comparison gallery](../../../../previews/ep02-rebuild/berth/review.html) pairs paintings and actual game frames. The captures use a scratch save, headless browser, disabled pointer lock, player-height viewpoints and a hidden HUD except for interactions. The opening uses the game's own camera.

| Original row | Files under `previews/ep02-rebuild/berth/` |
| --- | --- |
| W8 “Berth 14” | `berth-side.png` matches the painted angle. `berth-old.png` repeats the first gallery camera. `bow.png`, `office.png`, `empty.png`, `routes.png` and `pass-prompt.png` show the close detail and return. |
| W9 “Last rinse” | `decon.png`, `dock-door.png` and `hale.png` supplement the W9 owner's captures. |
| W1 “Security” | `desk.png` shows the counter and detector. `waiting.png` shows the seating. `service-glass.png` shows the W6 join. `burning.png`, `smoke.png`, `charred.png` and `jammed.png` cover the fire and aftermath. |

The second private build confirmed the outward glazing, correct lettering on both sides of the hull and three distinct lamp lenses. I shortened the visible corners of the cockpit liner, added a lower bow guard and replaced both south racks with latched equipment cases. The same 19 checks passed after those edits.

The final private run showed the new cases and a clean window perimeter from the bow and southeast walkway. Through W9 the port registration reads correctly. The visible W8 group now totals 107 meshes and 203,302 triangles, or 96 meshes and 149,846 triangles in Jay's act. Rechecked the opening, empty pool, route document and pass in the scratch campaign. Both interaction flags were true after returning to play. All 26 comparison gallery paths resolve. Closed the browser, stopped port 4180 and released the shared capture lock. The hub covers the complete menu-to-ending playthrough and project-wide typecheck.
