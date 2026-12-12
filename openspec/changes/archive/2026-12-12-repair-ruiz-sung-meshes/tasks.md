# Tasks

## 1. Establish the baseline

- [x] 1.1 Match both source files to the SHA-256 values in design.md and record the current runtime GLB sizes, triangle counts and rig mappings for comparison.
- [x] 1.2 Follow the Docking Ring and arrivals check in docs/PLAYTEST.md on a private build at `/?level=slice01&debug&slot=scratch&nosplash` with no jump. Save booth views of Ruiz gesturing, raising and lowering her arms, and Sung approaching, speaking and walking past. Record camera settings and scene cues for repeat captures.
- [x] 1.3 In `/sandbox/cast-motion.html`, capture both hands and sleeves in talk and walk from the front, sides and rear. Record whether Ruiz's left hand or cuff shows any visible defect and keep the reference frames.

## 2. Repair Ruiz's grip

- [x] 2.1 Refine the toolbox cut in `scripts/fix-ruiz-glb.mjs`. Rebuild the curved palm and curled finger surfaces around the grip. Inspect the candidate mesh for a closed boundary, consistent winding and no remaining handle.
- [x] 2.2 Map skin colour and normal detail across the repair, blend wrist weights and preserve the contours through simplification. Only adjust the left hand or cuff if 1.3 identified a defect. Verify the exported patch has usable UV area and log any left-side changes against the baseline.
- [x] 2.3 Rebuild `public/assets/models/squad/ruiz.glb`, document the rebuild command and correct processing details in CREDITS.md where needed. Run `npm test -- src/actors/bodyModel.test.ts src/actors/scanBody.test.ts` and compare the packed result in the cast motion sandbox from palm, edge and back views during talk and walk.

## 3. Separate Sung's sleeve and coat

- [x] 3.1 Support the supplied node transforms in the offline scan reader. Cover equivalent matrix and translation/rotation/scale inputs under a parent with a synthetic test in `src/actors/scanBody.test.ts`. Run that file and verify the supplied scan's scale, facing, glove and tube against the existing skeleton.
- [x] 3.2 Add a prepared-model regression to `src/actors/bodyModel.test.ts` for triangles bridging Sung's right sleeve and torso below the shoulder blend. Verify it detects the shipped defect without relying on particular vertex IDs or triangle counts.
- [x] 3.3 Adapt `scripts/fix-sung-glb.mjs` to separate the right sleeve, close both sides with shaped and textured cloth and isolate skin weights below the armpit. Check the scan separation and closure limits in `imported-body-models` on the candidate with the arm raised 30 degrees.
- [x] 3.4 Rebuild `public/assets/models/squad/sung.glb` and document the source and command. Check embedded attribution against the cast manifest and update CREDITS.md processing notes. Run `npm test -- src/actors/scanBody.test.ts src/actors/bodyModel.test.ts` and confirm the regression passes.
- [x] 3.5 Inspect the packed Sung model in the cast motion sandbox from the side and rear through a full walk cycle and talk gesture. Verify the exposed fabric stays continuous, the coat stays with the torso and the opposite arm and glove retain their appearance.

## 4. Verify both characters in Episode 1

- [x] 4.1 Run `npm run typecheck` and any additional touched test files. Compare both packed models with the recorded sizes and rig mappings and account for any growth or unexpected changes.
- [x] 4.2 Rebuild the private playtest copy and replay `intro_shift_change` using the 1.2 settings. Watch the full motion at normal speed, especially the transition into `ruiz_arms_out` and Sung's arm swing. Check the spec scenarios and confirm faces, clothing, proportions, timing and staging are preserved.
- [x] 4.3 Deliver matching before-and-after booth screenshots and sandbox close-ups for both repairs, including the left-hand finding. Record any remaining defects and close all private browser sessions and servers used for verification.
