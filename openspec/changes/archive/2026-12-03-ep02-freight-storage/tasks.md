# Tasks

## 1. Initial ElevenLabs soundscape and Station PA voice (baseline)

- [x] 1.1 Add initial ElevenLabs manifests and generate warehouse ambience, machinery, horror SFX (`stalkerCatchRoar`, `freightDarkTension`, etc.), and Station PA `pa_freight_denied` (`Gacrux`) via `scripts/vo-generate.ts`. Verify `npm run audio:audit`.

## 2. Clean 4-row warehouse, mezzanine, and initial 4-act baseline

- [x] 2.1 Build clean TAG kit (`src/world/kit/freight.ts`) with `4.8 m × 7.0 m` racks, `+2.2 m` two-stair Mezzanine, clean signage, dispatch grille, hopper, return cover, and photographic CC0 blood decals.
- [x] 2.2 Author the 3-room moody `freight_storage` level (`freight_entry_hall` + double door, 4-row `freight_hall`, calm `freight_exit_vestibule`) with solo Josh (Okafor/Giles excluded).
- [x] 2.3 Implement baseline 4-act state machine, cutscenes, Death Overlay (`Restart from Checkpoint` / `Return to Title`), and silent restores.

## 3. Global heavy-bass Stalker audio, warehouse echoes, and new horror SFX & scientist VO

- [x] 3.1 Generate and override Stalker audio globally (`public/assets/audio/creatures/`, `src/audio/sounds/creatures.ts`, `src/audio/stalkerAudio.ts`) while keeping `stalkerCatchRoar` untouched: sharper heavy-bass **hoof-like footsteps**, **gross wet/oozing organic idle** (`stalkerIdleWet`), **Jurassic Park raptor-style deep bassy purr** (`stalkerIdlePurr`), and louder bassy **enraged throw-distraction roar** (`stalkerDistractRoar`) + heavier growls.
- [x] 3.2 Generate new Freight Storage ElevenLabs SFX (`freightBodyDrag`, `freightHopperScrape`, `freightCageSmash`, `freightRackCollapse`, `freightJumpScareStinger`, heavier `stalkerBodyCrunch`) in `scripts/ambience-generate.ts` & `src/audio/sounds/freight.ts`, plus cast and generate the **male scientist last-breath plea VO** (crawling plea + continued begging while dragged into the Hopper) via Gemini TTS (`scripts/lib/voCast.ts`, `scripts/vo-generate.ts`, `ep02/dialogue/freight_storage.json`). Verify `npm run audio:audit`.
- [x] 3.3 Add realistic **warehouse wall & rack echo reflection taps** (high `large_hall` reverb + stereo slapback reflections off opposite walls/racks) in `session.ts` for Stalker hoof steps, raptor purrs, roars, rack crashes, and the scientist's echoing chute pleas.

## 4. True physical fan shadows & Hybrid-C Mezzanine gating

- [x] 4.1 Remove `cookie: "fan"` from `freight_fan_light`, place the bright warm spotlight *above* the real 5-blade ceiling fan and support cross-beams (`y = 7.08`), and register the rotating rotor with `shadowCasters` (`RigidCaster`/`ManualCaster`) so real blades, hub, duct ring, and ceiling beams cast true shadows that slow and freeze in 1:1 sync on blackout.
- [x] 4.2 Implement **Hybrid-C Mezzanine blocking** in `freight_hall.json` and `freight.ts`: wide shipping box bridging NW rack to the west end of the North Reject Hopper (Lane 1), smashable rolling wire cage in Lane 2 (shoved aside in Cutscene 1), low-hanging suspended hoist cargo container in Lane 3 (lifted & swung clear when `01 RESTORE POWER / PARK HOIST` runs in Act 3), and barricades/crates in Lanes 4–5. Verify arrival path to Mezzanine is blocked until Cutscene 1 clears Lane 2.

## 5. Rigged crawling male scientist, Hopper blood trail, and restrained Cutscene 2 tease

- [x] 5.1 Replace `freight_dragged_body` with a real blood-soaked male scientist GLB (`assets/models/crew/botanist_1.glb`) with procedural skeletal animation: realistic prone elbow-crawl begging toward Josh -> ankle yank & flailing drag straight north through smashed Lane 2 and vertically up into the North Reject Hopper while his pleas echo down the chute with dragging, scraping, and bone-crunching SFX.
- [x] 5.2 Expand `freight_blood_massacre` to **250–350+ instanced photographic CC0 blood decals** (`public/assets/textures/blood/*.webp`) stretching from the W/E Row-2 gap continuously north to the Reject Hopper and streaking vertically up the Hopper's front and inner walls (`y = 0 .. 2.8 m`).
- [x] 5.3 Tighten **Cutscene 2** (`mezz_reveal`) into a brief, restrained tease: show only a fleeting partial limb/shadow slipping behind a far rack seam with an echoing deep raptor purr/growl rather than exposing the full Stalker in the open.

## 6. Anti-clipping Stalker, dual Rapier-physics rack knockdowns, and LMB throwable rage lures

- [x] 6.1 Fix Stalker rack clipping in `freightHunter.ts` and `hybridGait.ts`: add per-frame horizontal capsule resolution (`resolveHorizontal`, radius `~0.70 m`) against `CollisionWorld`, offset path waypoints toward aisle centerlines (`>= 0.80 m` clearance from rack AABBs), and clamp planted IK foot/hand targets outside solid colliders.
- [x] 6.2 Implement **dual scripted rack knockdowns + Rapier physics cargo spill**: tippable `freight_rack` variant + clustered Rapier dynamic crates/totes/drums. Knockdown #1 fires shortly after `02 RELEASE GRILLE` (watched from the Mezzanine); Knockdown #2 fires with `freightJumpScareStinger` via `trigger:freight_north_ambush` as Josh descends the North Mezzanine stairs. Ensure both racks and all Rapier cargo reset cleanly on checkpoint restore.
- [x] 6.3 Place 6–8 pickable small throwable objects around the warehouse (`freight_spool` / canisters) with reliable `[E]` pickup and **LMB throw** (`FreightThrows`); on impact, trigger the Stalker's loud echoing `stalkerDistractRoar` before it charges the thrown object.

## 7. Full verification & private browser playtest

- [x] 7.1 Update and run unit/integration tests (`freightStorage.test.ts`, `setpieces/freight/freightStorage.test.ts`, `freightHunter.test.ts`, `freightThrows.test.ts`, `cookies.test.ts`, `quiet.test.ts`), `npm run typecheck`, `npm run audio:audit`, and `npm run build`.
- [x] 7.2 Playtest via `npm run playtest:serve` (`?slot=scratch`): visually verify true physical fan + support-beam shadows slowing/freezing on blackout, Hybrid-C blocked Mezzanine on arrival, rigged crawling male scientist + 250+ Hopper blood trail, restrained Cutscene 2 tease, zero Stalker rack clipping, both Rapier rack knockdowns + North-stair jump-scare, LMB throw rage-roar, and clean Death Overlay + checkpoint restart with zero console errors.

## 8. Playtest round 2: static fixes (no dependency; design 8-10, 12)

Suggested: Sonnet, high for 8.1-8.3; Opus, medium for 8.4.

- [x] 8.1 Fan (design 8): hang the rotor on a down-rod with blades at about `y = 5.0`; narrow the blades (about 0.3 m) and hub (radius about 0.1 m); stop the ceiling cross-beams and duct ring casting, or move them above the lamp; refit the light shaft. Add a test that no hoist pose, or point on the moves between poses, intersects the rotor's swept volume. Check the blade shadow width in the browser.
- [x] 8.2 Blockers (design 9): give `freight_blocker_box` (and the lane cage) yaw and tilt parameters with rotated colliders; re-place the Lane 1, 4 and 5 blockers as shoved and jammed; add spilled cargo, dents and floor scrape decals along the shove paths. Re-verify that the Mezzanine is unreachable on arrival.
- [x] 8.3 Hopper blood (design 10): restamp the hopper decals only on real faces (bin front and lip, bin inside and floor, chute face and inner lip from `y = 3.1`, drips into the bin, north wall), 2-5 mm proud and clipped to each face. Add a test that every hopper decal lies within a few mm of a hopper or wall face. Keep the total at 250 or more.
- [x] 8.4 Essential power (design 12): on Restore Power / Park Hoist, keep station power on backup, bring the fan and `freight_fan_light` up through the per-light control (flicker, then steady), play the new PA line (`pa_freight_partial`, the same voice as `pa_freight_denied`) and a distant roar after the breaker clunk. The hall stays dark through Act 4. Update the checkpoint restore states and `freightStorage.test.ts`.

## 9. Playtest round 2: cutscenes and Stalker (needs `stalker-motion-and-kills`; design 11, 14-16)

Suggested: Opus, high.

- [x] 9.1 Cutscene 1 (design 11): replace `freight_dragged_body` with a crew actor (cast look `freight_sci_a`, Neil Ashby, on `botanist1`) run by the kill system with the Stalker as attacker: seen from where Josh stands at the grille, the camera only turning and zooming (design 11, reworked): the crawl out of Lane 2 round row 2's east end, the Stalker unseen but for its shadow thrown through row 2's east bottom bay onto the fan floor by the rack-clamped lamp, the roar, rack slam and swinging hopper lamp on the grab, the yank back behind the rack's end, then at once blackout, despawn and Josh's controls back, with the drag to the hopper and up the chute. Add the moving growl, breath and drag sound layer about 1.5 m ahead of the body, plus the hopper scrape, crunch and chute echo.
- [x] 9.2 Scientist VO (design 11): rewrite `freight_sci_help_01`/`_02` as a dying last breath (a few broken words, then a choked gasp) and regenerate per `docs/voice-casting-standard.md`. Verify `npm run audio:audit`.
- [x] 9.3 Cutscene 2, the cabin reveal (design 16, replacing design 13): remove the fan-pool kill (`freightPoolKill`, Tomas Reyes and `freight_sci_b`, the glass cart, the `freight_c2_*` anchors, his restore steps, `freight_josh_blind_01`); glass, roll-up shutters and a railed catwalk on the cabin's west face; the breaker, roar, fan, shutters, one hit (`freightRevealHit`), a 2.8 s stare at the glass, then the hoist motor, head snap and vault, with look-only control for about 6 s; Josh's "...It didn't see me." Remove the south stair (wall the doorway) and the two stair bollards. The north-stair descent: the stair lamp snaps and crashes, the Stalker lunges at the crash (stinger) and bolts into `rack_b` (Knockdown #2); Josh's "It went for the noise." New ElevenLabs one-shots and Iapetus VO per the docs.
- [x] 9.4 Rack knockdowns (design 14): drive the Stalker on a charge into `rack_a` after the grille release and into `rack_b` from the north-stair trigger; the rack falls and the stinger plays on impact; skip the knock if it can't reach the rack within the time limit.
- [x] 9.5 Hunt (design 15): use the new search, idle and upright charge motions in `freightHunter.ts`; play a metal impact and sparks from the impact event on hard collisions while charging.
- [x] 9.6 Crouch in the hall (design 17; the crouch itself is the archived `player-crouch`): the Stalker ignores crouched footsteps; show the crouch hint after "...It didn't see me." Tested by the player (2026-12-02).

## 10. Playtest round 2: verification

- [x] 10.1 Update and run the freight tests (`freightStorage.test.ts`, `setpieces/freight/*.test.ts`), `npm run typecheck`, `npm run audio:audit` and `npm run build`.
- [x] 10.2 Playtest via `npm run playtest:serve` with `?slot=scratch` from the entry and from each `jump` point: fan shadow width and no clipping, messy blockers, hopper blood on surfaces, the Cutscene 1 crawl and drag with sound, partial power with the PA and roar, the cabin reveal (shutters, the stare, the vault) and Josh's line, the stair lamp crash and lunge with his second line, Stalker-caused knockdowns, no freezing, upright charges with sparks, checkpoint restores, and no console errors.
