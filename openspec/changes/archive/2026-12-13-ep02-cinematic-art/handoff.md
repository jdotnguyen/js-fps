# Episode 2 cinematic sets

[PS-3 and Security Room diptych](../../../docs/concepts/ep02/cinematic-art/ps3-security.png) · [Built-in imagegen prompt](../../../docs/concepts/ep02/cinematic-art/README.md)

## Scope

- Sub Descent uses a new bolted flange, gasket, copper lines and identification above the existing aperture. The yellow handles echo W8. The warm analog dials and raised switchgear fit the sloping console around Josh's phone and clipboard. The olive bench uses a single grained vinyl surface.
- Upper Deck Security uses W1's enamel desk and cream signage under reduced light. A recessed CRT with tuning knobs, labelled binders, mug, individual keys and the duty board set off the abandoned workstation. The six-screen bank retains its original feeds inside a signed steel cabinet. A caged emergency light marks the hatch. The B-deck camera sees cable trays and rails.
- The paintings show empty sets. The game uses its original camera paths, framing, focus, actors, call, entrance, timing and audio. No edits to levels, shared kit, world boundaries, menu, save system or credits flow. No new third-party assets.

## Checks

- `npm test -- ep02 src/cinematic/subDescent.test.ts` passed all 7 tests. The cabin and props measure 47,026 triangles against the 110,000 limit with two 1024px shadow casters. The previous set measured 32,172 triangles.
- `npm test -- ep02 src/cinematic/securityRoom.test.ts src/cinematic/securityRoomData.test.ts src/cinematic/securityRoomTimeline.test.ts` passed all 21 tests, including interrupted scene cleanup, feed and staging checks, and the credit transition. The duty notice needs a headless Path2D stub for the existing TAG mark.
- `openspec validate ep02-cinematic-art --strict` passed.
- `npm run typecheck` passed with exit code 0. The final combined run of the four test files passed all 28 tests.

## Private scratch captures

Both sets were checked in headless Chrome using D3D11 and a private Vite playtest server at 1280 × 720. The scratch context disabled pointer lock and Vite reloads before navigation. The browser and server were closed after each pass.

- [Sub Descent](descent.webp) shows the over-shoulder view at 2 s, phone at 38 s, station at 47 s, case at 36 s and the reveal at 49.1 and 52 s. In `/sandbox/sub-descent.html?slot=scratch&t=0`, seek forward. The face probe was false at 2, 9, 11, 36, 38, 41 and 47 s. The eye lighting probe measured 0.007 at 49.1 s, 1.354 at 52 s and 0.007 again at 55 s against a silhouette threshold of 0.05. The aft hull probe stayed at zero.
- [Upper Deck](security.webp) shows the desk at 0.1 and 15 s, the rise and zoom at 21.9 and 25 s, then the return at 0.2 and 4 s. In `/sandbox/security-room.html?slot=scratch&t=0`, use `securityRoom.seek(t)` then `securityRoom.seekMid(t)`. The handheld radio, uncovered screen and Priya's turn remain visible.
- [First art pass at left, final at right](iteration.webp). The initial rendered sets revealed a warm central beam, binders dominating the desk, a reflection on CAM 11 and a very dark return. The final sets use crossed cool bow lamps, a raised shelf, a matte CRT coating and light from the surveillance bank. These are development iterations. There is no browser capture from before the change.

## Limits

The original shallow focus softens the pressure fittings and keeps Josh sharp. The office return uses the original surveillance grade, which desaturates the enamel and emergency red. The screen zoom intentionally retains the low-resolution feed. Both scenes show the cast and narrative props in the existing shots, so the empty painted views do not appear as stills.

WebGL draw instrumentation across sampled Sub Descent frames peaked at 177 calls and 196,791 triangles including shadow and picture work. The office has additional feed passes. During the 14.9 s desk seek the sandbox issued 71,964 calls across about 447 steps, roughly 161 per step. The subsequent 3.8 s CCTV seek cost 37,631 across about 114 steps, roughly 330 per step, above the graphics skill's 300-call desktop guideline. That aggregate includes the corner and monitor feeds. Frame rate was not measured. The sandbox console reported one unlabelled 404 during boot, with no failed scene requests reported by the page response listener.

These sandbox checks run the real picture and timeline with audio muted. Full campaign traversal, the menu and live audio review belong to the integration run.
