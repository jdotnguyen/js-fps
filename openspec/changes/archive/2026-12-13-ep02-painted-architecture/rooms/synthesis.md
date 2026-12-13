# W3 · Synthesis Lab

## Scope and acceptance

* From W2, the two sealed 4 m partitions shall reveal a continuous working lab, including a furnished, walkable return in cell [23,21]. W2 owns the corridor trim. Keep the sliding door, vent and breach cues intact.
* From the door, the player shall see Neil's bench, the reagent cabinet and the live BS-03. The workstations shall have turned metal edges, painted drawer fronts, lit shelves, trailing plants and laboratory fittings beneath suspended lights and exposed services.
* Neil shall still greet Josh, show him the machine and return to work. Josh shall still be able to operate every batch variant, see the target and all controls, make Batch 47 and leave by the existing door. The fixed ivory compressor housing must clear the moving assembly.

## Director revision · 13 December

Neil's worktop and the south preparation counter shall meet the finished walls, with chairs on the aisle side facing the desks. The door and both sealed panes shall stay at x = 90. Josh shall reach his operating stop at (99.55, 78) and Neil shall return to his original work pose.

The W3 painting embedded in the [spine study](../../../../previews/ep02-spine/room-concepts/review.html), the asset linked by the [walkable study](../../../../src/data/episodes/ep02/studies/synthesis/room.ts) and [the design reference](../../../../docs/concepts/ep02/synthesis-lab.png) have identical SHA-256 hashes. The revised campaign fits the bench to the wall while retaining the study's foreground work edge, lamp, marine illustration and view down the central aisle to the live machine.

* The new 2.40 × 1.725 m north desk incorporates a 745 mm return. The service rail, drying stand, ledger and sample trays sit on a continuous top. A shallow writing bay with a padded swivel chair closes the gap to the freezer. The north workstation, freezer, hood and sink now form one run. The hood contains paired graduated burettes, receiving flasks and sample vials, with the cable trays routed around the exhaust.
* The former south island became a 4.36 × 1.11 m fitted counter with backed shelves and a central knee recess. Its chair is now on the aisle side at (96.46, 80.29), facing south. Both chairs have curved vinyl backs, tilt brackets, chrome edging and matching collision. The north chair faces the adjoining writing bay so Neil can still stand and walk.
* Measuring the transformed work surfaces from `readLevel` gave z = 74.217 and 81.783 at the wall ends, within 2 mm of the painted panels. The backsplashes cover the seams. Neil, his greeting, both operating stops and the machine are unchanged.
* Three overhead fixtures now provide warm fill for the pipes and high cabinets. Five retain directional shadows. The extractor has its own local fill. The casework, deck and brushed edges use varied texture sampling and wear anchored in world coordinates.
* All 11 focused clearance, lighting and lab story tests passed. The sweep now checks the playtest's approach from the jump via (92, 78) and verifies that the work pose and return anchor agree within 1 cm.

### Director review

Private ep02 campaign, `wing_lab` scratch jump, High at 1600 × 900, HUD hidden. No reported build, shader, page or fixture errors. These are the current review frames.

| View | Observations |
| --- | --- |
| [Batch 47, study lens](../../../../previews/ep02-director/synthesis/final/batch47.png) · [Gameplay lens](../../../../previews/ep02-director/synthesis/final/route.png) | The pipework, clock and freezer are lit. The matched study view rose from 42 to 54 in mean luminance on a 0–255 scale. The standalone study measured 78. Neil stands in his campaign pose, and the BS-03 is farther from the entrance than in the painting. |
| [North](../../../../previews/ep02-director/synthesis/final/north.png) · [Writing bay](../../../../previews/ep02-director/synthesis/final/writing-bay.png) · [Extraction hood](../../../../previews/ep02-director/synthesis/final/hood.png) | The run meets the wall across the desk and moves back around the seated bay. The task light catches the ledger and Neil's shoulder at an oblique angle. Two loose notes overlap on the shared notice board at the right edge of the hood view. |
| [South](../../../../previews/ep02-director/synthesis/final/south.png) · [From BS-03](../../../../previews/ep02-director/synthesis/final/reverse.png) | The chair faces into the knee recess and the aisle remains clear to the glass door. |
| [BS-03, live operation](../../../../previews/ep02-director/synthesis/final/bs03.png) | E opened variant C. All three volume displays, the pour controls and the target line are visible. This pass checked activation and exit. The earlier walkthrough verified a solve. |
| [Annex](../../../../previews/ep02-director/synthesis/final/annex.png) · [From the narrower spine](../../../../previews/ep02-director/synthesis/final/glass.png) | The observer sees through the two panes to the near bench, stocked shelves and sink. A reflection remains near the condenser on the window counter. |

The room reported 196 draw calls, 198,074 triangles and 36 materials. The short 51-frame study view recorded a median interval of 16.7 ms. The browser closed and the server stopped after the review.

## Previous implementation and reference captures

W3 has seven cells, up from six. The new wall and ceiling tiles replace the dock panels and generic services. The four-panel deck uses satin painted concrete. A second preparation island faces Neil's bench, clear of the approach at z = 78. The observation counter wraps into a wet lab with a sink, condenser, storage, microscope and hanging sword fern. All practical lights use room slots for the alarm. No episode-external art, gameplay or camera edits.

### Study correspondence

The [03 handoff](../../ep02-research-wing-overhaul/handoffs/03-synthesis.md), [review pairs](../../../../previews/ep02-overhaul/03-synthesis/review.html) and [composition](../../../../previews/ep02-overhaul/03-synthesis/study-plate.png) establish the view. W3 uses the same seven pieces registered by `synthesisPieces` as [the walkable study](../../../../src/data/episodes/ep02/studies/synthesis/room.ts). It retains Neil at (94.5, 76.4), his island at (94.5, 75.45), the writing pad and brass lamp, microscope, samples and marine plate, the freezer at x = 96.98, extraction hood at x = 99.04 and the east-facing player's view of the radio, chipped cup and BS-03 at (101.25, 78). The casework is 15 cm deeper at the island. The north fittings allow for the campaign's thicker walls. The working basin, stock shelves, glassware and painted casing expand the study's detail. The second island displaces the south console and stool east. The operating stop, greeting, door, alarm and vent sound anchor stay fixed.

## Review

* 11 focused tests passed across `src/sandbox/ep02/synthesis/clearance.test.ts`, `src/world/wingLab.test.ts` and `src/world/kit/ep02/synthesis/lights.test.ts`. Neil's clearance sweep caught a 1.04 m worktop clipping the route to his greeting. The corrected 0.98 m worktop passes.
* Private ep02 campaign, scratch profile, High, 1600 × 900. [First composition](../../../../previews/ep02-rebuild/synthesis/draft/batch47.png) reproduces the study's camera at (92.68, 1.7, 79.72), 47° vertical. [Route](../../../../previews/ep02-rebuild/synthesis/draft/route.png) shows the usual gameplay angle. [First close-up](../../../../previews/ep02-rebuild/synthesis/draft/bs03.png) shows the BS-03 in operation. The bright reflection on its middle readout prompted shifting the task light 0.628 m along the fitting. The darker freezer prompted another pendant over the aisle. The [annex](../../../../previews/ep02-rebuild/synthesis/draft/annex.png) shows the sword fern above the window counter. Switching off W2's `spine_synthesis_sill` in memory removed the glare on the right of the [north view](../../../../previews/ep02-rebuild/synthesis/draft/north.png). W2's author reduced the source and added the low-glare pane option.
* On the same build the lab section of `scripts/playtest-ep02.mjs`, stopping after walking back to W2, passed with no captured errors. Josh walked from `josh_lab` through (92,78) to the operating point, pressed E, solved variant A with 1,3,2,4,2, received `cp_wing_batch47` and the northbound objective, and walked out through the original door. No automated input or camera changes ship with the room.

### Campaign gallery

| [Original gallery](../../../../previews/ep02-overhaul/index.html) | Campaign captures with the HUD hidden |
| --- | --- |
| W3 · Batch 47 | [Study framing](../../../../previews/ep02-rebuild/synthesis/final/batch47.png) · [Normal gameplay lens](../../../../previews/ep02-rebuild/synthesis/final/route.png) |
| W3 · BS-03 | [Operating the machine](../../../../previews/ep02-rebuild/synthesis/final/bs03.png) · [Alcove](../../../../previews/ep02-rebuild/synthesis/final/machine.png) |
| W2 to W3 | [Looking north at (86, 1.7, 85.4)](../../../../previews/ep02-rebuild/synthesis/final/north.png) · [West glass](../../../../previews/ep02-rebuild/synthesis/final/pane.png) · [Wet lab](../../../../previews/ep02-rebuild/synthesis/final/annex.png) |

The dimmer W2 sill leaves a narrow glint on the mullion. The fern clears both the glass and the counter. The additional freezer light reveals the taped inventory and brushed steel. Eight ceiling lights and six local lights registered in the game. The 0.628 m offset [moved the reflection over the left display](../../../../previews/ep02-rebuild/synthesis/draft/bs03-left.png), so the final lamp has a shorter throw and sits 0.31 m off centre.

After the last adjustment, pressing E opened variant B. The reflection falls between the left and centre displays and all three volumes are visible. A bright glint remains on the lower collection cylinder. The west glass and annex views precede this last change to the task light above the machine.

The campaign uses the live Neil animation and amber puzzle fluids in place of the painting's seated pose and blue liquid. The ceiling and floor are darker than the study. Mean image luminance was 42 versus the study's 78 on a 0–255 scale. The 47° lens was used only to compare the composition in a scratch session.

W3 reports 195 draw calls, 180,590 triangles and 35 materials. Over 51 frames of the study view on a Radeon RX 7900 XTX, the whole scene including shadow passes had medians of 3,233 calls, 6,965,264 triangles and a 16.7 ms frame interval. This short sample excludes the breach and traversal.
