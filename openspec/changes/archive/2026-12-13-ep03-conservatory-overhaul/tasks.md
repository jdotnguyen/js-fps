# Tasks

The skill tags and effort notes describe the original work split. Sections 1–9 record the earlier passes. Section 10 tracks the revised entry and garden.

Browser checks use your own `npm run playtest:serve` copy with `?level=stairwell&debug&slot=scratch&jump=<jump>`
(AGENTS.md, Shared Machine).

## 1. Baseline and art direction (Opus, medium)

- [x] 1.1 Capture before-screenshots of the stretch (Deck 9, vestibule, dome entry, walkway, glass, bench, console, tank, north exit, airlock) at fixed `__view` poses into a scratch baseline folder. Verify: the shot list and images exist for comparison in 9.3. `[skill: threejs-qa-release]`
- [x] 1.2 Score the baseline shots and write a short art-direction brief for the dome and the vestibule: palette, sun, glass, ground, foliage density, walkway materials. Add it to `design.md` under D2/D3 as notes, not new decisions. Verify: the brief is in `design.md`. `[skill: threejs-aaa-graphics-builder]`
- [x] 1.3 Create references for the lock, the reveal and the dark ocean revision. Include the chosen images in the Episode 3 Concept Art gallery as requested. See `src/data/episodes/ep03/conceptArt.json` and `previews/ep03-deck-9-concepts/`.

## 2. Restore and fire fixes (Sonnet, medium)

- [x] 2.1 Add a `lit` param to `firePiece` (default `true`). With `lit: false` the fire stays hidden and unlit until `fire:ignite`, including after `level:reset`. Verify: a unit test covers dormant Ã¢â€ â€™ ignite Ã¢â€ â€™ reset Ã¢â€ â€™ dormant; `?jump=conservatory` shows no tank fire.
- [x] 2.2 Emit `conservatory:restore` from the session for the Conservatory checkpoints and jumps. Add the jumps `conservatory_lift`, `conservatory_stealth` and `conservatory_clear` to `DEBUG_JUMPS`, and list them in `docs/PLAYTEST.md`. Verify: unit tests for the restore cases in the conservatory spec (entry: `breather`, door locked, fire out; clear: `cleared`, door unlocked).
- [x] 2.3 Add the `stairwell_top` jump (restores `collapsed` at `cp_stairwell_top`) and list it in `docs/PLAYTEST.md`. Verify: the jump lands on the Deck 9 landing with Flight 8B gone.

## 3. Geometry: the 60 m dome and the moved rooms (Opus, medium)

- [x] 3.1 Move `B01_entry`, `B01_skybridge`, `H01_relay_gallery` and `H02_hale_booth` (cells, doors, checkpoints, anchors, triggers) 8 cells (32 m) north. Move the `relayClimax.ts` staging constants and inline paths by -32 m in z. Verify: a level-contract test asserts the rooms adjoin without gaps or overlaps and the relay staging points lie inside their rooms; browser check on `?jump=skybridge`, `relay_climax` and `relay_post_flood`.
- [x] 3.2 Rewrite `C01_conservatory` as 15x15 cells centred on (4, 32, -40) with `hull: false` and height 30. Rewrite `conservatory_dome` for radius 30 (D2): glass ring, 8 top-level `ocean-zone` markers, about 10 `exterior-lamp` markers with built cone meshes, a raised 4 m grate walkway with ramps, the handrail look, a soil floor with stone paths, and dense `b.nav` fallback points. Verify: a unit test asserts the walls lie on radius 30 Ã‚Â± 0.5 m and nothing extends outside the circle except doorways; `?jump=conservatory` shows sea, beams and fish through the glass. `[skill: threejs-aaa-graphics-builder]`
- [x] 3.3 Build the handrail collider as a low kerb under the motor's jump clearance (D4). Verify: a unit test asserts the kerb top is below the standing-jump apex computed from `jumpSpeed` and `gravity`; browser check that you can vault the rail onto the forest floor.
- [x] 3.4 Add `C00_lift_lobby` (cell x -1, z -2), the Deck 9 rear `LIFT 01` doors facing it, and the deck indicator panel above the lobby arch (D8). Verify: a reachability test from the lobby to the dome walkway; browser check that the panel can be read from the bench.
- [x] 3.5 Detail the climate console, O2 manifold, irrigation valve and the four benches. Prefer CC0 imports per `docs/imported-props.md`; record credits in `CREDITS.md`. Verify: the imported-props tests pass; browser check of each prop from 2 m. `[skill: threejs-aaa-graphics-builder]` (use `[skill: threejs-3d-generator]` only for a hero piece no CC0 source has)
- [x] 3.6 Rework `S02_vestibule` as the pressure lock (warm air hiss, condensation, warm light under the door) and `B01_entry` as the warm-to-cold airlock with its checkpoint and Giles's doubt line trigger. Verify: browser check on `?jump=stairwell_top` walking north, and on `?jump=conservatory_clear` walking north. `[skill: threejs-aaa-graphics-builder]`

## 4. Light, forest and look (Opus, high)

- [x] 4.1 Add the grow-light sun: an off-centre pooled slot, a custom downward cone, shadow `priority`, and an emissive sun disc. Add a `conservatory` ambient preset and 6-8 shadowless ring fills (D3). Verify: the room's light count stays within the High pool; browser check on High, Medium and Low that the dome is bright and warm and the walkway is not dark. `[skill: threejs-aaa-graphics-builder]`
- [x] 4.2 Build the `foliage_scatter` kit (D5): weighted imported kinds, a seed, Poisson spacing with a trunk gap of 1.2 m or more, exclusion zones, `InstancedMesh` per material, distance LOD, and trunk-only colliders. Verify: unit tests for determinism from the seed, the trunk-gap bound, exclusion zones respected, the triangle/byte budget as a bound, and that instances free their geometry on dispose. `[skill: threejs-aaa-graphics-builder]`
- [x] 4.3 Author the forest: scatter layers (canopy, mid, undergrowth) plus hand-placed hero trees and benches around the clearing. Verify: a reachability test from the south entry to the clearing, bench, console, tank and north exit for a 0.4 m agent; browser check of density and walking room.
- [x] 4.4 Profile the dome from the walkway and the clearing (draw calls, triangles, shadow tiles, frame time) and check memory with `?slot=scratch&memprobe` on `?jump=conservatory`. Tune LOD distances and the scatter density to fit. Verify: the numbers are recorded in `design.md` Risks and within the `runtime-memory` budget. `[skill: threejs-debug-profiler]`

## 5. Sound stealth systems (Opus, high)

- [x] 5.1 Add `soil` to `SurfaceMaterial` and to the footstep sounds (per `docs/audio-assets.md`). Use it for the dome floor collider. Verify: the typecheck passes; browser check that soil steps sound soft. `[skill: threejs-audio-generator]` for the soil step samples, if none fit
- [x] 5.2 Use `player:footstep` with difficulty, surface and gait for the hunter. Check grate against soil and verify that crouched soil steps still register at close range.
- [x] 5.3 Move the Stalker's patrol, alert and lure onto `navGraph().findPath` with authored patrol anchors and a wait-on-no-path fallback (D11). Verify: a unit test that a path to a point behind a trunk avoids every solid collider; browser check that it never walks through a tree on `?jump=conservatory_stealth`.
- [x] 5.4 Restore room fog when resetting and use the blackout ambient transition. Check the grow light cut and emergency spots on High and Low. The earlier whiteout experiment is superseded by D7.
- [x] 5.5 Drive Giles between hiding places as each task changes or the Stalker comes close. Keep him outside the hearing and catch logic.

## 6. Beats, cutscenes and dialogue (Opus, medium)

- [x] 6.1 Frame the Flight 8B collapse (D12): a `playerLookAt` on the flight, a short lock, the spark-lit fall, and the ringing duck before Giles's line. Verify: browser check climbing from `?jump=stairwell_climb` to Deck 9, and that reduced flashing still holds.
- [x] 6.2 Build the lift climb timeline (D8): data-driven deck times with non-increasing gaps; per-deck lamp, positional bang and cable sounds; the radio hail between decks 3 and 5 from Giles's radio; the pry-open. Verify: a unit test that the deck intervals are non-increasing and that the doors open only after Deck 9; browser check on `?jump=conservatory_lift`.
- [x] 6.3 Author `src/data/episodes/ep03/sequences/conservatory_walkpast.json` (D9) and join it to the set piece's Stalker motion. The static burst plays from Giles's radio. Verify: the walk-past restore test (control unlocked, camera released on reset); browser check on `?jump=conservatory_lift`. `[skill: threejs-gameplay-systems]`
- [x] 6.4 Write the new lines (breather walk to the bench, radio hail and static reply, "that's not a lift car", stealth whispers and hints, the airlock doubt) in `src/data/episodes/ep03/dialogue/conservatory.json`. Record them on the speakers' pinned voices with `--ids` per `docs/voice-casting-standard.md`. Verify: the dialogue and VO-file contract tests pass; listen in the browser.
- [x] 6.5 Make the encounter sounds per `docs/audio-assets.md`: shaft bangs and cable twang, lift pry-open, valve hiss, breaker, tank explosion, warm-air hiss in the vestibule, and the calm dome music loop that fades at the first bang. Replace the borrowed `archAlarm`, `floodDoorSlam` and `powerDown` cues. Verify: the audio manifest tests pass; listen on `?jump=conservatory` through `?jump=conservatory_clear`. `[skill: threejs-audio-generator]`

## 7. Spec and docs upkeep (Sonnet, low)

- [x] 7.1 Update `docs/episode-roadmap.md` Episode 3 beat 4 (the lift-shaft arrival, Giles splits off, the blackout and the valve and breaker) and `docs/PLAYTEST.md` (new jumps and what each lands on). Verify: the docs name every new jump.

## 8. Integration (Opus, medium)

- [x] 8.1 Play the whole stretch from `?jump=stairwell_climb` to the Skybridge airlock on High and on Low: collapse, threshold, reveal, sanctuary, climb, walk-past, stealth (including one death and its restore), the blast and the airlock. Verify: a written pass/fail per beat in the change notes. `[skill: threejs-qa-release]`
- [x] 8.2 Run `npm run typecheck` and the touched test files, then `npm test`. Verify: all pass.
- [x] 8.3 Take after-screenshots at the 1.1 poses and compare them side by side with the baseline. Verify: the comparison images are in the scratch folder for the pull request. `[skill: threejs-qa-release]`

## 9. Second playtest round (D15)

- [x] 9.1 Make the water black and free of flakes, light a rock shelf outside, and build the solid waist panels and band. Verify: unit test that the shelf stays out of every room; browser check from the walkway on `?jump=conservatory`.
- [x] 9.2 Move `LIFT 01`'s doors into the dome wall, shut, with a dark shaft head behind, and point the encounter at them. Verify: unit test that the bay is closed until `conservatory:lift_doors`; browser check on `?jump=conservatory_lift`.
- [x] 9.3 Re-plant the trees by their trunk and root spread, clear of paths, ramps, pads, rail and glass. Verify: unit test of each tree's reach; browser check of the west, north-west, south-east and north walks.
- [x] 9.4 Put the four benches on the paved circle and the machinery on raised pads with spurs, with the cylinders racked. Verify: unit test that a pad is a step; browser check.
- [x] 9.5 Add the six nature speakers. Verify: unit test that they follow the calm music; browser check in the breather, stealth and cleared states.

## 10. Pressure lock and garden review (D3, D13, D16)

- [x] 10.1 Connect the outer door, manifold, palm switch and inner door to the entry checkpoint. Cover backing out, cancellation and silent restores on either side of the lock.
- [x] 10.2 Build the overhead gallery, three caged lamps and inspection lights. Confirm the mist and motes follow the claimed light slots through blackout and reset, and the fish stay outside the cap.
- [x] 10.3 Register the local pressure lock, reveal and deep ocean paintings in the Episode 3 gallery. Dress the benches with the service jacket and keep actor routes clear.
- [x] 10.4 Reconcile this change with the current hunt. Retain optional machinery, warning and return behaviour, the breaker retry and post-blast state.
- [x] 10.5 Walk from Top through the seal to the wider terrace and curving stone approach. Check on High and Low that the cages, canopy, school and bench remain visible, with room for both actors. Compare the reverse angle and the dark state. Repeat the lock and entry restores and record the results.

## Workflow follow-up

- Archive `ep03-conservatory-overhaul` once it has been played through and reviewed.
- Recapture Episode 3's card art if `artShot` moves to the dome (`node scripts/capture-episode-art.mjs --only ep03`).
