# Tasks

Groups 1-3 were built before this change was written; their boxes record what is on disk and how it was checked.

## 1. First-person body sandbox

- [x] 1.1 Add `sandbox/body-awareness.html` and `src/sandbox/bodyAwarenessSandbox.ts`: the game's Player, Viewmodel and Flashlight in a test room with a body under the camera, third-person view, toggles and sliders (D1, D2); verify `npm run typecheck` passes and the page loads on a private dev server
- [x] 1.2 Place the body by its neck bone, 2 cm behind the eye by default (D3); verify by screenshot that jogging while looking 70° down shows the front of the chest, not the back
- [x] 1.3 Swing the eye about a 16 cm pivot as the view pitches down (D4); verify by screenshot that the chest is in view at 60° down while standing
- [x] 1.4 Turn the legs toward the movement, reverse the walk past 110°, turn in place past 55°, cap the view at 85° past the body (D5); verify by third-person screenshot that strafing twists the hips 70°
- [x] 1.5 Give each body its own gun default (Jay, Giles, Okafor armed; Heins, Priya, Voss unarmed) and start on Jay; verify that picking Heins puts the gun away and unticks the toggle

## 2. Jay's body

- [x] 2.1 Add `scripts/fix-jay-glb.mjs`: atlas the four materials with double-width cells for repeating textures (D7), bake, simplify within 0.4 mm (D8), skin with the neck rule, jaw mask and no hand rig (D9), keep torso weight below the neck joint (D10), 2048 px colour and 1024 px normal WebP; verify it writes `public/assets/models/squad/jay.glb` (~1.1 MB, ~12.4k triangles, 24 bones)
- [x] 2.2 Register the body: `src/data/cast/jay/body.json` (streamed, no hand rig, credit) and `src/data/bodyModelFiles.ts`; verify `npm test -- src/actors/bodyModelLibrary.test.ts src/app/bodyModelRange.test.ts src/actors/crewBodies.test.ts` passes
- [x] 2.3 Credit it: a CREDITS.md row (Sketchfab Standard), and Jay's body in `creditsAttribution.test.ts`'s list of assets not yet on a roll; verify `npm test -- src/data/creditsAttribution.test.ts src/ui/credits.test.ts` passes
- [x] 2.4 Add Jay to the scan-body checks in `src/actors/bodyModel.test.ts` (arms, neck with an 8 cm column, jaw), leave him out of the fist check with the reason beside Ruiz and Sung's; verify `npm test -- src/actors/bodyModel.test.ts src/actors/handPhysics.test.ts` passes
- [x] 2.5 Add Jay to the sandbox at 1.85 m (D11); verify the prepared body's eyes measure 1.70 m (± 3 cm) at that height, and by screenshot that he idles and jogs without tearing in third person

## 3. Specs

- [x] 3.1 Run `openspec validate first-person-body --strict` and fix anything it reports

## 4. Playtest

- [x] 4.1 Play the sandbox with a mouse as Jay and as Heins (walk, sprint, strafe, backpedal, turn in place, jump, flashlight with the body shadow on and off) and note what reads badly in `design.md` Risks; this needs a person at the keyboard

## Workflow follow-up

- Decide from 4.1 whether the game adopts the body under the camera (a separate change).
- Archive this change once it is reviewed and committed.
