# Containment and the perimeter lock

## Director reconstruction, 13 December

This pass supersedes the positions and lighting in the earlier gallery review below. Match the supplied four paintings at standing height while retaining the two sealed windows, the working door leaves and the pacing, roar, guard, Heins and Jay state changes. Keep the occupied specimen room isolated and scatter light onto its number plate and floor only after the pane cracks.

| Gallery row | Campaign change | Prepared capture in previews/ep02-director/vault |
| --- | --- | --- |
| W5a Stalker containment | Extended the pen to 12 × 8 m with cells [21,14] and [21,15]. The inner jamb now stands at x84.66 z60 behind the W2 door at x86. Three service runs cross three frames above the enlarged wear circuit. The pendant lights the patrol and its vented crown lights the pipework. A local reflection picks out the grip. | W5a, A-frame, A-inside |
| W5b Specimen storage | The seated animal faces the pendant so the lamp reaches the fronts of its shoulders. Inner pull handles and a second seal finish the return. Jay sees a small fractured core and long stress lines. Both reflected pools and the lines follow the original crack event and reset. | W5b, B-frame, B-ambient |
| W5c Observation | The low-reflection panes retain their acoustic and visibility contracts. A louvred reflector and warm paint bounce lift the drawer faces. The chart and file station are together, with the open case and papers to the operator's right. | W5c, C-watch, C-shoulder, directive, record, signin |
| W7a Perimeter | A darker turned-down visor and softer main strip reduce glare above the wheel. The fine-grain metal response and polished floor are shared across the four interiors. | W7a, gate |

The W5a jump is [85.45,0,60.57] yaw 88. The route retains the order 3, 4, 1, 2 with x,z positions [80.65,55.95], [80.46,60.2], [76.1,60] and [76.05,56.3]. The seated w5b_rest mark is [94.54,0,61.58] yaw 194. All other anchors remain where they were. The clipboard is at [90.99,0.775,53.1] and specimen record at [92.15,0.775,53.15]. The open case now sits at [92.92,0.845,53.15]. No changes to W2, doors or scripts.

All 58 tests passed in the Episode 02 run of containment-art/campaign.test.ts, rail-art/clearance.test.ts, researchWing.test.ts, wingVaults.test.ts and wingJayPass.test.ts. The new ray check samples standing space along the desks for a clear path to the shoulder and pendant past the two castings. The glass tests cover both reflected pools, stress-line bounds, unrelated events and reset.

Private scratch run on port 4180 completed and the browser and server were closed. The 19 frames and their measurements are under previews/ep02-director/vault/lit. Review.jpg and records.jpg in the parent folder summarize the views. No page, network or slot errors were observed. The directive, specimen record and sign-in sheet each matched the focus and interaction rays at 1.09, 0.96 and 0.91 m. The frame samples were about 16.7 ms in A, B and the lock and 33.4 ms in observation at 0.8 pixel ratio.

Post-capture corrections need another visual check. A-frame shows the whole walking profile and cast shadow but clips part of A-09. The stencil was narrowed and shifted toward the opening. C-watch and W5c show a thin backlit outline of the animal at the original [94.22,0,58.45]. The new seated mark places the pendant in front of the head and the light now aims back onto its shoulders. The updated test checks the facing direction and cone as well as the sightline. All 15 containment and wingVaults tests passed after those corrections. The B-47 fracture and W7a frames reflect the reviewed states.

## Room acceptance

The four campaign interiors shall read at standing eye height against the W5a, W5b, W5c and W7a gallery paintings. Render the doorway hardware, unbroken stretches of worn floor, steel pressure shells, recessed glazing and instruments as physical parts. A single hanging lamp defines each occupied pen. The light in B must die on Jay's return. The specimen must remain legible from the working side of the glass and the returned view must show the fractured pane from inside B. Give the perimeter lock a red throat framing the wheel, mesh, relays and phone.

The two sealed partitions retain their original glass, acoustic blockers and reciprocal visibility. Preserve all five vault door connections, their moving leaves, A's patrol, B's seated pose and roar, the Kerrigan return, each readable and case, the guards' paths and the Heins walk through the sixth door. Do not replace the hidden pen with a window to the spine. Review the camera on both sides of containment, use the scratch jumps, and check interaction focus and clearances.

## Architecture

- W5a and W5b now use double-skinned pen walls with ribbed steel uprights, an inset painted floor, pressed and bevelled inner coamings, return plates, catches, cage lamps, layered oxide, variable roughness and worn edges. One world-space repeat spans 13 m. Wall joints and floor courses are physical geometry. The inner throat occupies part of the former free floor beside each door. The patrol turns farther from the new return. A focused test samples all four segments.
- W5b keeps its eight-metre height, named glass effect and lamp. The seated anchor moves across the chamber to give the operator a view of the shoulders under the bell. The pressure wall returns around a full-width B-47 head. The observation side has its own higher apron. Each light of the window has a double gasket inside a thick green casting on both sides of the glass.
- W5c replaces the generic bank and chairs with a waist-high recorder, physical keys, pilot lights, analogue dials, operator seats with tubular arms, a paper section drawing, service pipes, caged side light and twin fluorescent housings with their own sources. The screen hotspot moves onto the CRT. The open case rests on the new counter and both papers keep their writing surfaces.
- W7a fits the existing bespoke wheel, wire window, telephone and relay bank into a deeper red pressure throat with a lower pipe rack, worked fuse contacts, caged light, salt streaks and two-tone walls. The wheel is scenery. The real perimeter slide remains the campaign door. No shared door, level, actor, sequence or menu data changed in this scope.

## Review method and changes after inspection

In `previews/ep02-rebuild/vault/`, `ep02-overhaul.jpg` pairs each target with the original gallery frame. The original A frame was nearly black and the B frame was taken from the observation side. The first rebuilt pass is in `draft/`. Its `early.jpg`, `late.jpg` and `end.jpg` show the initial changes. The deep jamb cut off the phone and relays and obscured A's lamp. The paper chart and window reflections were too bright. The first clearance run also caught the portal at a patrol turn and a chair close to the guard.

The follow-up shortened all three returns, connected them to the slide housings, brought the pendant and stalker's first lap into view, moved the chair, redirected the strips, reduced the chart and paper illumination and added a shielded uplight. In B, a gated pool represents office light scattered by the cracked membrane. It is inactive while Josh sees the seated creature. A dynamic lamp lens follows the named controller even when the sealed room creates material copies.

Run `review.cjs` with the private scratch URL and an output subdirectory, using PLAYWRIGHT_CORE and PLAYWRIGHT_CHROMIUM when installed outside the repo. This uses one headless context at a time at 1280 × 720, High quality, normal post, HTML hidden and native pointer lock stubbed. The camera and render statistics are saved beside each image. A and C use the wing_vaults jump. B and the return documents use jay_vaults. W7a uses wing_comms with the perimeter door opened in the private session and the camera placed at standing height. A's interior inspection is a QA placement. The normal route keeps its door locked before the breach. The route and menu are tested separately by the hub.

## Gallery mapping and verification

Use `previews/ep02-rebuild/vault/comparison.jpg` for the four pairs. Campaign files below are relative to `previews/ep02-rebuild/vault/`. The window reflection on the first pass was removed by narrowing the fluorescent cones. The third build replaced the blown-out perimeter plaque with a hooded dark sign and reduced its globe intensity. Use the perimeter folder for that row.

| Original gallery row | Painting | Campaign | Visible differences |
| --- | --- | --- | --- |
| W5a Stalker containment | w5a-stalker.png | lit/A-frame.png | The existing stalker walks upright. A deeper left jamb frames its moving shadow. The lamp and upper service rack have stronger contrast than the painting. |
| W5b Specimen storage | w5b-specimen.png | lit/B-angled.png | The two sealed panes retain a central post. Jay carries the flashlight and the game's fracture has two brighter impacts. The room outside his beam is darker. |
| W5c Observation | w5c-observation.png | lit/W5c.png | The returned case is open and the CRT carries a readable message. The specimen is visible by shoulders and crown through the glass. The drawers and pipes fall into deeper shadow. See lit/C-watch.png and lit/C-enter.png as well. |
| W7a The perimeter | w7a-perimeter.png | perimeter/gate.png | The red frame, conduit, wheel, telephone, mesh and lettering read together. Some glare remains on the visor. The room is deeper than the concept and its floor is less reflective. |

The final `npm.cmd test -- ep02 src/world/kit/ep02/containment-art/campaign.test.ts src/world/kit/ep02/rail-art/clearance.test.ts src/world/researchWing.test.ts` passed 20/20. The 24 views in lit and three in perimeter produced no page, HTTP, light-slot or console errors. The directive, record and sign-in sheet all matched both the focus target and interaction ray at 1.09 m, 0.95 m and 1.05 m. See lit/records.jpg. All three private servers stopped and released the lock.

Median sampled frame time was 16.7 ms across the four selected images. The close observation view reached 33.3 ms. These are 25-frame samples at dynamic resolution. The whole-frame counters for A, B, C and the perimeter were respectively 103 / 211,729, 958 / 2,482,746, 8,725 / 22,512,921 and 70 / 51,024 calls / triangles, counting every pass. C at 0.8 device pixel ratio is especially expensive with multiple visible rooms, moving actors and shadow casters. The first gallery observation view was already expensive at 6,675 calls and 15.66 million triangles. The additional cost in the current campaign deserves profiling. This is a visual review, not a frame rate guarantee. No whole-project build, typecheck or menu traversal was run here.
