# Tasks

Each group names its suggested model and effort, and the threejs skill to load before starting it, where one applies.

## 1. Shared cinematic player (Opus, high)

- [x] 1.1 Before touching code, take reference frames of the post-credits scene at every shot middle with `scripts/topside-call-frames.mjs --shots` on a private dev server, and keep them outside the repo; verify one PNG per shot exists
- [x] 1.2 Generalize `src/data/types/cinematic.ts`: `topside` becomes a `cast` map keyed by actor id, and shots gain an optional `set`; migrate `topside_call.json`, and verify with validator tests for an unknown actor, pose, mark and set
- [x] 1.3 Split the shared picture, timeline sampler, scene audio scheduler, title card, skip handling and lifecycle out of `topsideCall*` into shared `src/cinematic/` modules, leaving the Topside stage and props scene-specific (design D2); verify `npm test -- src/cinematic/` passes with only renames in the existing tests
- [x] 1.4 Let the picture draw on a renderer it does not own and restore that renderer's state when it ends; verify with a test that tone mapping, output colour space, size, clear colour and shadow map settings match before and after
- [x] 1.5 Re-take the frames from 1.1 and compare them shot by shot; verify no visible difference, and that the post-credits scene still plays end to end inside the credits in a `npm run playtest:serve` build

## 2. The cold open as episode data (Sonnet, high)

- [x] 2.1 Move the lead lines, aftermath line and card text out of `src/ui/coldOpenTimeline.ts` into `src/data/episodes/ep01/coldOpen.json` with a validated type, and name the call's clip there; verify `npm test -- src/ui/coldOpen.test.ts src/ui/coldOpen.dom.test.ts` pass unchanged in what they assert
- [x] 2.2 Make `src/app/coldOpenClips.ts` load the starting episode's call clip (static and squelch stay shared); verify `src/app/coldOpenClips.test.ts` with an Episode 2 case
- [x] 2.3 Make `scripts/cold-open-bake.ts` take the episode, and re-run it for Episode 1; verify `src/data/episodes/ep01/coldOpenCall.json` is unchanged
- [x] 2.4 Add a test that every episode's cold open is earlier than the previous one's and that its card names the real gap (`cold-open`, "Each episode's cold open reaches further back"); verify it fails on a deliberately wrong card text
- [x] 2.5 Update `docs/voice-casting-standard.md` §6 with the per-episode bake command; verify the documented command runs as written

## 3. Episode 2's cold open (Sonnet, medium)

- [x] 3.1 Cast `diver_a`, `diver_b` and `dive_control` in `scripts/lib/voCast.ts` and `src/data/dialogue/speakers.json`, on pinned Gemini models (`docs/voice-casting-standard.md`), with distinct voices from the Halcyon's crew; verify the voice-cast and speaker tests
- [x] 3.2 Write the call's lines from design D11, generate them with `scripts/vo-generate.ts` (one test batch first), and bake them with `scripts/cold-open-bake.ts ep02` into `src/data/episodes/ep02/coldOpenCall.json`; verify `scripts/vo-check.ts` passes before processing, and the baked call is 12-16 s and cut off mid-word
- [x] 3.3 Write `src/data/episodes/ep02/coldOpen.json` with the decided lead lines, aftermath line and "SEVENTEEN DAYS LATER" (design D11) and name it in Episode 2's manifest; verify the order test passes for Episode 2, and play it on a scratch build

## 4. The cinematic as a loading stage and the handoff (Sonnet, high)

- [x] 4.1 Add `openingCinematic` to the episode manifest type; verify with `src/data/types/episode` tests
- [x] 4.2 Add the loading stage that loads the named cinematic, builds its sets off screen and warms them with `src/render/warm.ts` (design D3), counted in progress; verify with tests that the stage runs only for a new game of an episode that names one, and that a failed load drops the cinematic without failing the session
- [x] 4.3 After the cold open hands off, keep the session paused and silent with no HUD, play the cinematic on the session's renderer, then unpause and fade into play (design D1); verify with tests for the order, for skip (to play), for skipping the cold open (the cinematic still plays), and that Continue, Load game, death restarts, Continue from credits and developer URLs never play it (`opening-cinematic`)
- [x] 4.4 Free what only the cinematic loaded on end, skip or failure; verify with a test that its textures, geometries and buffers are disposed and shared assets are not
- [x] 4.5 Update `docs/HANDOFF.md` (or the doc that lists the New Game flow) with the cold open, cinematic and play order; verify it names both manifest fields

## 5. Josh's body (Opus, high)

- [x] 5.1 Import `nathan_animated_003_-_walking_3d_man.glb` through the body-model pipeline into `src/data/cast/josh/body.json`, list it in `src/data/bodyModelFiles.ts`, reduce its diffuse to WebP, and add the `CREDITS.md` row and the Episode 2 `credits.json` entry; verify the body-model and credits tests pass
- [x] 5.2 Inspect the skeleton for jaw or face bones and record the finding in design.md's Risks; verify the note says which talking framings D9 and D12 use
- 5.3 Author `subSitPhone` and `subSitLook` and the hand placements on the phone, case and knee; review them in the cast motion sandbox (`docs/cast-motion-sandbox.md`) and verify no hand passes through the phone, case or bench
  *Superseded (2026-12-03): he holds nothing now; his one pose is 13.5.*

## 6. Art: concept, cabin, sub, case (Opus, medium)

- 6.1 **Skill: `threejs-image-generator`.** Generate a concept sheet of the cabin and the personnel sub's exterior (design D5, D6), with the case. Save it outside `public/`, show it to the user, and verify they approve one direction
  *Superseded (2026-12-03): with no outside shots the concept sheet is not needed; the cabin's front end is 13.4.*
- [x] 6.2 **Skill: `threejs-aaa-graphics-builder`** (art-direction critique). Search Sketchfab for a sub interior and a small personnel sub with CC BY or CC0 licences that match the sheet, per `docs/imported-props.md`; verify that each candidate's licence, or the decision to build or generate it, is recorded in design.md
- [x] 6.3 **Skill: `threejs-aaa-graphics-builder`** (procedural models, material library), or `scripts/import-cinematic.ts` for a download. Build or import the cabin into `public/assets/cinematic/` within its D6 budget; verify triangle and texture counts with a test like the loft's
- 6.4 **Skill: `threejs-3d-generator`**, if 6.2 found no sub. Generate the personnel sub's hull (rounded, 6-8 m, forward viewport, bow lamps) and import it; verify within the D6 budget, and in the sandbox that it reads clearly smaller than the Halcyon
  *Superseded (2026-12-03): the hull is never seen from outside (D5).*
- [x] 6.5 **Skill: `threejs-3d-generator`.** Make the sealed TAG case, plus any panel cluster 6.3 lacks; verify each one's source or licence is in `CREDITS.md`

## 7. The cabin set and its light (Opus, medium)

- [x] 7.1 Write the Sub Descent cabin stage and props: the cabin, Josh's mark, the case, the phone (reusing the Topside phone prop if it fits), and the porthole water; verify with a stage test that every staging mark resolves
- [x] 7.2 **Skill: `threejs-aaa-graphics-builder`** (lighting and render pipeline, render budget). Light the cabin per design D7, with the flicker cue skipped with reduced flashing on; verify with sandbox frames of the wide and the single that the face is lit warm and cold, with shadows, and at most 2 shadow casters
  *Superseded (2026-12-03): relit for the one set in 13.7.*
- [x] 7.3 Give the phone its in-call screen: a canvas texture with a running timer, signal bars and an end-call button, and no caller label, lit for the whole call with its short-range light on his cheek at the ear; at the dropout, bars to none and the timer stopped (design D7); verify with a test that the screen draws no caller text, and with a sandbox frame of `phoneEcu`
- [x] 7.4 Add Thalassa's lights as a distant emissive plate that a cue fades up through the porthole; verify in a sandbox frame of `portholePov`
  *Superseded (2026-12-03): the station rides in on the scroll instead (13.2).*

## 8. The exterior set (Opus, high)

- [x] 8.1 **Skill: `threejs-aaa-graphics-builder`** (VFX, lighting). Build the exterior set from `exteriorLight.ts`, `shafts.ts` and `oceanLife.ts` around the personnel sub: bow lamps, beams, fish and plankton in the beams, marine snow rising past the camera (design D5); verify with a sandbox frame of `subArrive` that the lamps are the only light and life moves through the beams
  *Superseded (2026-12-03): the outside shots are gone; the ocean through the viewport is 13.1.*
- [x] 8.2 Add the shape: a very large dark form that a cue slides along the fringe of the beams over about 3 s, never fully lit and always soft; verify with sandbox frames across `shapePass` that it is never seen whole, and that `abyss`'s 52 s station clock is unchanged (its test)
  *Superseded (2026-12-03): the shape passes through the viewport instead (13.2).*
- [x] 8.3 Build the `surfacing` shot: the hull breaking the moon pool's light from below; verify with a sandbox frame
  *Superseded (2026-12-03): the docking is seen from inside (13.7, 13.9).*

## 9. Sound (Sonnet, medium)

- [x] 9.1 **Skill: `threejs-audio-generator`.** Write ElevenLabs specs for the beds (motor hum, water over the hull) and one-shots (hull creak, pressure groan, sonar ping, ballast hiss, flicker buzz, the shape's moan, call dropout, surfacing, docking clamps), per `docs/audio-assets.md`. Generate them and verify each with ffprobe and by listening, with the loops checked for seams
- [x] 9.2 Register them in `src/audio/sounds/cinematic.ts`, and add the beds, cues, the cabin's small-room send and the exterior's muffled, wide treatment to the scene audio (design D5, D9); verify the sound registry tests, and that the station's own areas never load them
- 9.3 Mix so Josh's lines are clearly understandable over the beds at default volumes; verify by listening in the sandbox, and that the clamps' tail ends within 4 s of the cut to black
  *Superseded (2026-12-03): moved to 13.13.*

## 10. Josh's VO and the caller's murmur (Sonnet, medium)

- [x] 10.1 Write Josh's lines in `src/data/episodes/ep02/dialogue/sub_descent.json` from design D9 (the wording may change; the beats may not); verify the dialogue validation and id-uniqueness tests
- [x] 10.2 Generate one test batch on Josh's pinned model, then the rest, with `scripts/vo-generate.ts`; verify every clip with `scripts/vo-check.ts`
- [x] 10.3 Write the hidden caller script, render it in Topside's voice and masked chain, and add an earpiece-bleed bake with an inverted word check (design D10); verify that no shipped murmur clip passes the word check against its hidden text
- [x] 10.4 Add the murmur lines, captioned `[Indistinct voice on the line]` with no speaker name and played from the phone; verify with a dialogue test that no murmur line carries its words as subtitle text
- [x] 10.5 Document the earpiece-bleed bake in `docs/voice-casting-standard.md` §5 and §6; verify that the documented command runs as written

## 11. The scene (Opus, medium)

- [x] 11.1 Write `src/data/episodes/ep02/cinematic/sub_descent.json`, from design D12: staging, shots with sets, camera and focus keys, lines, and cues (shape, flicker, dropout, station lights, surfacing, clamps); verify that the validator accepts it and its timeline tests pass (no same-framing cut, at least two focus pulls, 45-55 s, the shape's cutaway only outside)
- [x] 11.2 Add `sandbox/sub-descent.html` and `src/sandbox/subDescentSandbox.ts` (design D13), with a shot picker, toggles and `probe()`; verify it plays from any shot on a private dev server
- [x] 11.3 Name `sub_descent` as Episode 2's `openingCinematic` in `src/data/episodes/ep02/episode.json`; verify the manifest tests
- 11.4 Time and polish the cut against the VO: the shape's cutaway on line 4, the pause after "what it's for", the station rising on the last line; verify by watching it end to end in the sandbox with the user
  *Superseded (2026-12-03): moved to 13.14.*

## 12. Integration checks

- [x] 12.1 **Skill: `threejs-debug-profiler`.** Profile the cinematic on Medium and High: frame time, draw calls, triangles, texture memory, and peak memory with the session loaded (`?slot=scratch&memprobe`); verify that it holds the post-credits scene's frame rate, and that no first-compile is logged while it plays
- [x] 12.2 With Episode 2 made playable in a local scratch build (not committed), play New Game end to end: cold open, cinematic, fade into play. Also skip each, and run a throttled slow load; verify every `cold-open`, `opening-cinematic` and `session-loading` scenario, then restore the manifest
- [x] 12.3 Play Episode 1's New Game end to end; verify its cold open and intro are unchanged
- 12.4 Run `npm run typecheck` and `npm test`; verify both pass
  *Superseded (2026-12-03): moved to 13.12.*

## 13. Rework after the first play-through (Opus, high; 13.6 and 13.8 Sonnet, medium)

The user's play-through (2026-12-03) found Josh's arms wrong holding the phone to his face, his mouth stopping before his
lines did, and an arm twisted behind him in a close-up. The scene now stays inside the sub, keeps his face out of frame
until the docking, and gives his hands nothing to hold (design D5-D8, D12; `sub-descent-scene`).

- [x] 13.1 **Skill: `threejs-aaa-graphics-builder`** (VFX, render budget). Build the scrolling ocean (`src/cinematic/subDescentOcean.ts`) after `transitSeaTunnelRig` (design D5): wrapping segments of snow, plankton, fish (`oceanLife`, re-seeded on wrap) and trench-wall rock to one side, the wrap hidden in the water's fog, the speed ramping up, cruising and slowing on the scene's cues, and the bow lamps and beams fixed to the sub; verify with a test that no segment wraps within the water's visible distance of the camera and that the speed follows the cues, and with sandbox frames that nothing pops, vanishes or repeats in view
- [x] 13.2 Move the shape and the station into the scroll: the shape's pass ahead of the bow along the beams' fringe, and the station armed late and riding in like the transit rig's gate, stopping as the moon pool's shaft comes down around the sub; verify with frames across `shapePass` that the shape is never seen whole, and with a test that the station's approach ends at the docking cue and that `abyss`'s 52 s station clock is unchanged
- [x] 13.3 Remove the outside hull, the set switching and the porthole's station plate, and draw the cabin and the ocean every frame; verify the budget test (about 150k triangles for the cabin, Josh and props, 100k for the ocean, the shape and the station) and that every shot's camera is inside the hull
- [x] 13.4 **Skill: `threejs-aaa-graphics-builder`** (procedural models, materials). Build the cabin's front end (design D6): the forward viewport and its frame, the console under it and the front seat. Place Josh in the seat, the case beside him, the phone face-up on the console and the papers on the rear bench; verify with a stage test that every staging mark resolves and that no part of Josh is inside the seat, the console or the case
- [x] 13.5 Author `subSitFront` (his hands resting on his thighs, held by the pose, with no hand IK) and the wireless earbud on his head bone, and take `subSitPhone` and `subSitLook` out of the scene; review the pose in the cast motion sandbox (`docs/cast-motion-sandbox.md`) and verify in frames that his arms and hands rest naturally, with no twist
- [x] 13.6 Draw the papers as 1024 px canvas textures (design D6): his TAG offer letter, the dive team's missing-persons notice and the blacked-out lab report, with their wording checked against `docs/characters.md`; verify with a test that the lab report's text names no organism, sample source or origin, and with sandbox frames that each heading reads
- [x] 13.7 Relight per design D7: the panel key and the docking light as the only shadow casters, the viewport's spill, the overhead, the case's dim pool and the phone's glow on the console, every light in the scene from the first frame to the last, and the docking light's sweep down his face in `reveal`; verify the one-light-set and two-shadow-caster tests, and frames of the over-the-shoulder shots and of `reveal` (lit from brow to chin as the shot runs)
- [x] 13.8 **Skill: `threejs-audio-generator`.** Generate the deep-sea ambience bed with ElevenLabs per `docs/audio-assets.md`, register it in `src/audio/sounds/cinematic.ts`, and run it with the motor and hull-water beds from the first picture to the cut; take the inside/outside switching out of `subDescentAudio.ts`, and play the murmur as the earbud's bleed; verify with tests that every bed plays from the first picture and stops at the cut, and by listening that the loop has no seam
- [x] 13.9 Rewrite `src/data/episodes/ep02/cinematic/sub_descent.json` to design D12: shots, cameras, focus keys and cues (the scroll's speed, the shape, the flicker, the station, the docking light), on the same VO timing; update the scene's rules (no outside set; no shot before `reveal` frames his face); verify the scene tests, including one that no camera before `reveal` has Josh's face in view
- [x] 13.10 Update the sandbox's shots and `probe()` for the new scene, take frames of every shot, and verify each against design D12's framing and the face rule
- [x] 13.11 **Skill: `threejs-debug-profiler`.** Profile Medium and High again and re-run Episode 2's New Game on a scratch build (play through, skip each, a slow load); verify that no program is linked while it plays, that it holds 60 fps, and every `cold-open`, `opening-cinematic` and `session-loading` scenario, then restore the manifest
- [x] 13.12 Run `npm run typecheck` and `npm test`; verify both pass
  *(2026-12-03: typecheck clean; every test of this change passes. The full run had 14 other failures, all in other
  uncommitted work in the shared tree (freight storage, R15b light slots, Stalker poses, the shotgun credit, objective
  highlights, the marker HUD, freight_sci_a's mocap). Run it again once those land.)*
- [x] 13.13 Mix so Josh's lines are clearly understandable over the beds at default volumes; verify by listening with the user, and that the clamps' tail ends within 4 s of the cut to black
- [x] 13.14 Time and polish the cut against the VO: the shape under the laugh, the pause after "what it's for", the station after the dropout, the reveal held to the clamps; verify by watching it end to end with the user

## 14. Changes from the first watch of the rework (Opus, high; 14.2, 14.6 and 14.7 Sonnet, medium)

The user watched the rework (2026-12-03): depth of field works, but the phone's shot never settled on the phone, the
slide over the papers blurred them at random, the notice's empty photo boxes looked wrong, the papers should look
spilled from a dossier, the case should be on screen when he talks about it, the shape was too quick and not heavy
enough, and the over-the-shoulder shots before the case showed nothing new. They chose: Voss's welcome email, invented
institutions for the rejection letters, a badge and a manifest that quietly leaves out the case, and the longer pass
(design D5, D6, D12; `sub-descent-scene`).

- [x] 14.1 Reframe `phoneConsole` from above the console on a 50 mm lens with the phone sharp from its first frame, and pull focus to the manifest only in the last second; verify with the focus test (14.4) and frames that the phone is sharp while he speaks
- [x] 14.2 Restage the papers as a spill from an open TAG folder (D6) and redraw them: the notice in text only, three rejection letters from invented institutions under the offer letter, and Voss's printed welcome email; verify with tests that the lab report names no organism, sample source or origin, that no sheet names a real institution from a short list, and that the notice draws no photo box, and with frames that each heading reads
- [x] 14.3 Build the provisional badge on its lanyard (no photo, "PHOTO PENDING") lying on the folder, and the manifest on a clipboard on the console declaring "CARGO: NIL"; verify with tests of their wording and the stage test that every new prop resolves and none intersects Josh, the console or the case
- [x] 14.4 Rewrite `sub_descent.json` to D12's revised plan (badge, letters, notice, report, vossEmail, caseWide, shapePorthole, shapeViewport, sealEcu) on the same VO timing; verify with a test that samples every shot at 30 fps and finds its focus subject inside the sharp zone except during the two pulls, and that each pull happens with the camera still
- [x] 14.5 Lengthen the shape's pass to about 6 s on the portholes' side (D5): its flank filling a porthole, then its tail leaving through the beams; dim the beams where it blocks them, swirl the snow near it and rock the cabin slightly; verify with frames across both shape shots that it is never seen whole, and with tests of the beams' dimming, the roll and the 52 s station clock *(As built: an 8 s cue with the shape in shot for about 5.5 s, 33.5-39.0 s; design D5.)*
- [x] 14.6 **Skill: `threejs-audio-generator`.** Add the shape's sub-bass swell in `subDescentAudio.ts`, built in Web Audio (a 28-40 Hz sine sweep with low-passed noise, and a 60-80 Hz layer for small speakers), starting about 1 s before the pass and dying after it, under the hull's muffle; verify with a test of its schedule and that it stops by the cut, and by listening with the user *(Built and tested 2026-12-03: `renderSwell`, scheduled 1 s ahead of the pass and stopped by the cut. Listening is left for 14.10.)*
- [x] 14.7 Record the dossier, badge, manifest and Voss's email in `docs/characters.md` as [Proposed]
- [x] 14.8 Update the sandbox's `probe()` and frames script for the new shots, take frames of every shot, and verify each against D12 and the face rule (the badge's empty photo included)
- [x] 14.9 Profile the play-through on Medium and High (no program linked while it plays) and run `npm run typecheck` and the change's tests; verify both pass
- [x] 14.10 Watch the new cut end to end with the user, with 13.13 and 13.14 *(Watched 2026-12-03; the notes became
  group 15, and the watch moves to 15.9.)*

## 15. Changes from the second watch (Opus, high; 15.2 and 15.7 Sonnet, medium)

The user watched group 14's cut (2026-12-03). The shots were too on the nose: six of Josh's eight lines cut, just ahead
of the line, to a close-up of the thing it names. The porthole shot of the shape opened on bare trench rock and then
read as a grey blur. At the docking a crescent of light swept the hull behind him before the light reached his face,
which was already readable. They chose fewer, longer shots that stay on Josh while he speaks, no porthole shot, and a
soft docking light on a face kept dark until it arrives (design D5, D7, D12; `sub-descent-scene`).

- [x] 15.1 Rewrite `sub_descent.json` to D12's third plan (`viewportWide`, `benchDrift`, `earbud`, `console`, `caseWide`, `shapeViewport`, `glance`, `phoneDrop`, `viewportStation`, `reveal`) on the same VO timing, placing each cut on a murmur's onset or mid-line from the measured lines; verify with tests that no cut falls in the 0.6 s before one of Josh's lines, that no shot holds in focus the thing named by a line playing over it (a table of each line's named subjects: the phone, the rejection and offer letters, the lab report, Voss's email, the case, its seal), that no shot pulls focus, and the focus test (the subject sharp for the whole shot)
- [x] 15.2 Take `phoneConsole`, `badge`, `letters`, `notice`, `report`, `vossEmail`, `shapePorthole` and `sealEcu` out of the sandbox's shots, `probe()` and `scripts/sub-descent-frames.mjs`, and add the new shots; verify with the scene tests
- [x] 15.3 Stage `glance` (D12): from behind his left shoulder, his look turns from the beams down to the case on "It's sealed", eased over about 0.8 s; verify with the probe that his face is out of frame for every frame of the shot, and with frames that the turn reads from behind
- [x] 15.4 Start `shapeViewport` at 33.0 s and hold it, still, to the cut to `glance`, keeping the shape's cue (33.0 s, 8 s), its swell and the roll (D5); verify with frames across the shot that the roll and a dimming beam come before the mass crosses, that it is never whole, and that the station's 52 s clock is unchanged
- [x] 15.5 Dark face (D7): on the cut to `reveal`, the panel key, the panel glow and the phone's glow go to 0 (from `DOCKING_POWER`), while the overhead and the reading light keep a rim on his head and the hull dim; verify with a probe measure at the `eyes` mark that his face stays below a set light floor from 49.0 s until the docking light's edge reaches his brow, and with frames that he reads as a silhouette
- [x] 15.6 Soften the docking light (penumbra about 0.8 from 0.3, its cone widened as needed) and re-aim `DOCKING_TRAVEL` so its edge enters at his brow; verify with a probe measure at a mark on the aft hull over his head, in the reveal's frame, that no docking light lands there before his brow is lit, and with frames of `reveal` every 0.2 s from 49.0 s
- [x] 15.7 Update the scene's tests for the removed shots and the spec's new rules; run `npm run typecheck` and the change's tests; verify both pass
- [x] 15.8 Take frames of every shot and check each against D12, the face rule and the papers' rule (only the notice settled and sharp)
- [x] 15.9 Watch the new cut end to end with the user, with 13.13 (the mix), 13.14 (polish) and 14.6's listen *(Watched
  2026-12-03: the shots were generally better, but Josh was blurry throughout. The note became group 16, and the watch
  moves to 16.18.)*

## 16. Changes from the third watch (Opus, high)

The user watched group 15's cut (2026-12-03): "The shots are generally better but the depth of field zooms are way off,
Josh is entirely blurry throughout." Two shots focused past him out of the viewport while he spoke, the shots on him had
focus bands thinner than his head, and the tests read the effect's range as twice the sharp depth it gives (design D12,
the third watch; `sub-descent-scene` "Depth of field guides the eye").

- [x] 16.1 Add `blurAt` and `SHARP` to `timeline.ts`, the blur `CircleOfConfusionMaterial` draws at a distance, and judge
  sharpness with them in the scene's tests (`sharpAt`, the subject test) in place of `range / 2`; verify with a test of
  the curve
- [x] 16.2 Put the focus on him while he speaks in the picture: `viewportWide` and `shapeViewport` on `head` (the beams at
  bokeh 2.5, the shape at 1.5), and every focus on him (`earbud`, `caseWide`, `glance`, `reveal`) at a 0.45 m range;
  verify with a test that fails on the old data (`viewportWide` at 5.10 s), that every focus on him keeps 8 cm in front
  and behind sharp, and that the line-names test still finds the case and seal soft
- [x] 16.3 Take frames of the changed shots (`viewportWide`, `earbud`, `caseWide`, `shapeViewport`, `glance`, `reveal`) and
  check his hair, ear and earbud are sharp and the shape still soft
- [x] 16.4 Measure the mix from the files at default volumes (EBU R128 per line, against the effects, broadband and
  300-3400 Hz): lines 1-5 and 8 sit 8-9 LU over the effects in the speech band; the creak at 38.6 s ran across "It's
  sealed" and goes to gain 0.5 (line 7: 3.2 to 5.0 LU); line 6, the quiet laugh, keeps 2.8 LU, for the listen. The
  clamps ring out 2.93 s after the cut, inside the 3 s of black
- [x] 16.5 Run `npm run typecheck` and the change's tests; verify both pass
- [x] 16.6 The papers with no depth of field (the user's note, 2026-12-03: "I just want it all sharp"): `benchDrift` at
  bokeh 0, the picture opening the focus range when a shot has no bokeh (`focusRangeFor`), and `blurAt` reading no bokeh
  as sharp; verify with the papers test (every sheet in the picture sharp), a picture test, the line-names test and
  frames across the drift
- [x] 16.7 The reveal slowed and ending dark (the user's note, 2026-12-03): the cut to 55.5 s, the docking light up
  over 3 s and keyed down him past his chest (`DOCKING_LIGHT`, `DOCKING_TRAVEL`); verify with the reveal test (at least
  2 s from dark to lit, at least 1.5 s lit, dark again 0.5 s or more before the cut) and frames from 49.5 s to 55.2 s
- [x] 16.8 The papers fanned (the user's note, 2026-12-03: "more papers fanned out so as the camera pans we see more;
  it's too messy"): eleven sheets in one row with two new rejections, a confidentiality agreement and a medical
  clearance; `benchDrift` panning along the fan from the aisle; the line-names rule read as "hold"; the badge on the
  rejections; verify with the fan test (no heading covered), the papers' wording tests, the line-names test and frames
  across the pan
- [x] 16.9 The papers on a table (the user's note, 2026-12-03: "fanned out in a half circle on a table ... somewhat dim
  light ... random cuts focusing on specific highlighted and redacted words"; chosen: cuts scattered through the call,
  his own highlighter, two rejections at the edge, no hint at Giles): the fold-down table and its lamp, seven sheets in a
  half circle, the station circular, highlights, a short bar and the red ring, detail patches for the close-ups, and
  `tableWide` with four close-ups in place of `benchDrift`; verify with the papers' wording test, the table test (on the
  leaf, no heading or phrase covered), the close-ups test (upright, filling the picture, no depth of field), the
  line-names test and frames of each
- [x] 16.10 The papers' cuts in one run (the user's note, 2026-12-03: "all to happen at the same time, not between
  shots of Josh"): `tableWide` and the four close-ups back to back from 10.3 to 18.0 s, the shots round them back at
  their times, `master` gone; verify with the close-ups test (back to back after the wide), the line-names test (the
  run starts under the murmur; no close-up on what "Three years of grant rejections" names) and frames
- [x] 16.11 The papers' shots still (the user's note, 2026-12-03: "just static shots ... no panning"): one camera key
  each for `tableWide` and the four close-ups; verify with the close-ups test (each still, upright, filling the picture)
- [x] 16.12 The hull in dark steel (the user's note, 2026-12-03: the walls read as glass; "just make a dark steel
  texture"): `hullPaint` and the frames' paint darkened; verify with frames over his shoulder, in the case wide and in
  the reveal
- [x] 16.13 The earbud in his ear, not on top of it (the user's note, 2026-12-03): `EARBUD_AT` moved down into the
  ear's bowl as mapped from his skin, the stem tipped forward clear of the lobe; verify with the earbud shot and the reveal
- [x] 16.14 The murmur heard (the user's note, 2026-12-03: "I don't hear the muffled voice at all in the call"): it
  was masked by the hull water bed; `SUB_MIX.murmur` 1 to 5 on the lines' own gain; verify by measuring its band against
  the beds and by listening with the user
- [x] 16.15 Only the pings after "Batch 47 first" (the user's note, 2026-12-03): the creaks, groans and ballast hiss
  after it removed from `oneShots`; verify with the scene test that holds it
- [x] 16.16 His own phone (the user's notes, 2026-12-03; the texts settled with them): Nick Cousineau's older texts
  and the warning on its lock screen, his call, the red flash, the 1% and its death, in `phoneTexts`, `phoneCall` and
  `phoneBattery` in place of the earbud shot and `shapeViewport`; the buzz from Episode 1; and a line's subtitle carried
  across cuts (`sampleShots`); verify with the phone's test, the carried-subtitle test and frames
- [x] 16.17 His phone in one run (the user's note, 2026-12-03: the texts "longer and go straight to the call. I want to
  be able to read them"): `phoneTexts` 18.0-28.0 s (5 s on the older messages, 5 s on the warning), straight to
  `phoneCall` and `phoneBattery`, then `caseWide` and `console` back on him; verify with the phone's test and frames
- [x] 16.18 Watch the new cut end to end with the user, with 13.13 (the mix, line 6 above all), 13.14 (polish) and 14.6's
  listen

## Workflow follow-up

- Archive the change after review, syncing `opening-cinematic`, `sub-descent-scene`, `cold-open` and `session-loading`.
