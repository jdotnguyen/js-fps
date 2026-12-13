# Episode 02 research wing study

Run `npm run dev` and open `/sandbox/research-wing.html` on the printed URL. The sandbox is a developer page, excluded from the production build. It loads the current cast, kit, textures and post-processing without starting a campaign or opening saves.

## Review the bay

Start with **1** and slide **Concept** to compare the painting with the approach. Use a 16∶9 viewport for the closest framing. **H** hides the toolbar and leaves the comparison in place. The other views are **2** through the glass, **3** inside the office and **4** at the checkpoint. Press a number again to reset its camera.

Drag to look. **WASD** moves at a fixed eye height of 1.6 m. **F** toggles free flight with **Q/E** to descend or ascend. Flight shows world coordinates and bypasses collision. The room selector isolates the hall or office. Choosing a view outside the isolated room restores the joined view. Use **1 m grid** to check surface scale, **Exposure** to inspect highlights and **Emergency** for a red lighting study.

The actors start paused for side-by-side comparisons. **Motion** plays or pauses a short loop of conversation, glances and idle movements. The window and bulkheads are closed. Use view **3** to enter the office. Emergency lighting and the reflective floor are preview settings. Check the cost and appearance under campaign lighting before adopting either.

## Compare the research offices

Choose **Offices** or open `/sandbox/research-wing.html?offices`. **Spine** returns to the earlier hallway study. The new 8 × 8 m office shares the observation window with the hallway and uses the next bay for a sliding door.

Press **1** for the paired desks. Drag **Concept** to compare the room with the painting. Press **B** to change both the room and the reference between *Double Shift* and *Still Recording*. The toggle previews the two endpoints of the scene. The ambush and campaign triggers are outside the study.

Use **2** to see the reveal from the hallway, **3** to inspect the entrance from inside and **4** for the approach. In the joined study you can walk through the slider during the shift. After the breach it locks and the observation glass stays intact. Camera presets and flight still let you inspect either side.

[telemetryStudy.ts](../src/data/episodes/ep02/telemetryStudy.ts) keeps the room shell and desk base in place across both states. [telemetryOffice.ts](../src/world/kit/telemetryOffice.ts) supplies the fittings, survey chart, desk base and interchangeable work surfaces. Align the work surface and base at the same origin and rotation.

## Reuse in Episode 02

[researchStudy.ts](../src/data/episodes/ep02/researchStudy.ts) defines the two rooms in local metres. The first office bay is the design under review. The approach and repeated bays beyond the checkpoint provide depth. Both solo views keep the same frontage. In the joined view it is drawn once, with one glass collider.

- Use a distinct `run` name for each continuous painted lane. A named run uses one wear pattern for its full length. The surface shader blends neighbouring samples of each photo set at the original metre scale. Labels, displays and prints retain their own coordinates. Keep recognisable damage local to the place that caused it.
- A socket marks the bottom centre of its opening. Position the guest with [joinOffset](../src/world/roomJoin.ts). Width, height and kind must agree and the faces must oppose. The offset includes elevation. It does not rotate the room.
- [researchBay.ts](../src/world/kit/researchBay.ts) supplies registered kit pieces. Each wall pivots on the edge of a 4 m cell, facing local −Z. The services and portal span one cell. A bulkhead pivots at the cell centre and supplies the entire wall on its north edge. Keep that edge free.
- The station and desk share a pivot. The station expects a 0.775 m top, 1.8 m wide, with the desk's own monitor and papers disabled. Bind the station's pendant slot and each fixture's own light slot when authoring room lights.
- For campaign adoption, carry approved placements into the owning room data. Use the room layout for structural tiles, put shared doors in the level's door list and preserve reciprocal visibility across glass. Recheck paths, NPC anchors, triggers, camera cues and lighting budgets in the connected episode. The study does not write or replace level files.

Run `npm test -- src/world/roomJoin.test.ts src/world/kit/corridor.test.ts` for the connection, enclosure, light and display checks.
