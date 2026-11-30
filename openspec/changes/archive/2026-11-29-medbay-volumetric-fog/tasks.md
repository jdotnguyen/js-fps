# Tasks

## 1. Local Voice Proximity Clarity

- [x] 1.1 Update local voice panners in `src/dialogue/voicePlayer.ts` to use `panningModel: 'equalpower'`, `refDistance: 4.0`, and `rolloffFactor: 0.6`, and align `VOICE_REF_DISTANCE` and `voiceAudibility` falloff in `src/audio/occlusion.ts`; verify with `npm test -- src/audio/voicePath.test.ts src/dialogue/voicePlayer.test.ts`.
- [x] 1.2 Add unit test assertions covering full clarity at `1 m` behind the listener, clear audibility at `6-7 m` in-room (Giles's console and armory distances), and unchanged doorway/closed-door/30 m silence propagation; verify with `npm test -- src/audio/voicePath.test.ts src/dialogue/voicePlayer.test.ts`.
- [x] 1.3 Audit `sec_giles_13` (`gain: 3.5` -> `1.3`) and `voiceProject` levels so Giles and Okafor sit evenly in the R07 mix under the new proximity curve; verify with `npm test -- src/script/action.test.ts`.

## 2. Volumetric Floor Fog & Wake Disturbance System

- [x] 2.1 Implement `VolumetricFogPass` in `src/render/volumetricFog.ts`: AABB ray-box height mist (half-res + depth-aware bilateral upsample), live light and flashlight packing, scriptable density transitions, and the `128x96` wake field; verify with `npm test -- src/render/volumetricFog.test.ts`.
- [x] 2.2 Wire the pass into `src/render/post.ts` after `DepthCopyPass`, with `BeforeFogPass` drawing `beforeFog` floor/wall blood decals just before it and `AfterAoPass` after it; extend the `AoScenePass` split to Medium; add tier flags in `src/render/tiers.ts` with runtime switching and disposal; verify with `npm test -- src/render/post.test.ts src/render/tiers.test.ts`.
- [x] 2.3 Add room `fogVolume` schema support in `src/world/level.ts` and the `fogVolume` density action in `src/script/actions.ts`, forwarding lights, flashlight, actor wakes and impact impulses; verify with `npm test -- src/world/level.test.ts`.

## 3. R08 Cyan Strips, Overheads, East Breakaway Bar & Blood Dressing

- [x] 3.1 Add the collider-free `counter_strip` kit prop and matching wall shelf in `src/world/kit/slice.ts`; verify with `npm test -- src/world/kit/palettes.test.ts`.
- [x] 3.2 Update `R08.json`: fog volume (`y 0..0.62`, `density 1.05`, `heightFalloff 1.45`), back-wall shelf and 2 cyan strips, named overheads with west/mid `shadow: true`, `breakaway_light` `r08_east_bar` over the surgery door, and the layered surgery-corner and counter/bed blood decals; verify with `npm test -- src/world/slice01.test.ts src/world/wallClearance.test.ts`.

## 4. Lights-On Swell & Sequence (as playtested)

- [x] 4.1 Import `lurking-horror-monster.mp3` to `public/assets/audio/music/`, credit it in `CREDITS.md`, and wire it as the recorded `lightsReveal` stinger on the `medbay` score; verify with `npm test -- src/audio/medbayScore.test.ts src/audio/audit.test.ts`.
- [x] 4.2 Drop the three off-intercom blood-reveal lines (`sec_*_blood_01`) from the dialogue and the sequence (D5).
- [x] 4.3 Choreograph lights-on in `action_security.json` (standby off -> relay + swell -> all overheads `dying` -> `flicker` -> `steady` together, `r08_east_bar` breaks, mist `1.0 -> 0.52` over `22 s`) and the restore/jump state in `action_restore.json`; verify with `npm test -- src/script/action.test.ts`.

## 5. Breakaway Beam Aim Fix

- [x] 5.1 In `breakaway_light` (`src/world/kit/slice.ts`) and the `follow` sync in `src/world/level.ts`, aim a broken bar's light at world-down tilted only by its authored `tilt` and a fraction of its lateral swing, never by its drop pitch, while its position still follows the bar (D7). Add a unit test that the aim stays within the cone away from the glass (no `-Z` lean past a few degrees) across a full swing cycle and the drop; verify with `npm test -- src/world/kit/slice.test.ts src/world/level.test.ts` (or the nearest existing kit test file).

## 6. Exam Light Broken by Priya's Head

- [x] 6.1 Measure Priya's head peak height during `impale` and early `carry` on a private `npm run playtest:serve` build (`r08_attack` jump), and pick the exam light's hang height and position between `priya_pound` and `r08_behind` from it (D8). Record the numbers in design.md D8. (Measured 2026-11-30: no lift, peak 1.58 m; the carry now lifts her on the blade to 2.19 m, see D8.)
- [x] 6.2 Add a `hang` param (chain drop below the ceiling) and a hidden housing blood mark, shown on a bloodied break, to `breakaway_light`. The mark uses an existing `public/assets/textures/blood/` texture, is parented to the bar, and has no colliders; verify with the kit test file.
- [x] 6.3 Place `r08_bed_bar` in `R08.json`: a steady white light with short range and moderate intensity, `shadow: false`, `ownColor`, on with the overheads at lights-on. Check that the 12-light pool cap and the lane and door clearances still pass; verify with `npm test -- src/world/slice01.test.ts src/world/wallClearance.test.ts`.
- [x] 6.4 Add `impale_head_fixture` to `scripts/gore-generate.ts` (ElevenLabs, about 1.0 s, prompt per D8), generate it with `npm run gore:generate -- --id impale_head_fixture`, level it clearly under `impale_backstab`, and register it in `src/audio/sounds/kills.ts` per `docs/audio-assets.md`; verify with `npm test -- src/audio/audit.test.ts`.
- [x] 6.5 In `action_security.json`, on `kill:impale` plus the measured delay, play `impale_head_fixture` at the bar and emit a bloodied `lightFixture:break` for `r08_bed_bar`. Include `r08_bed_bar` in the lights-on steps. In `action_restore.json`, set it intact before the kill and broken plus bloodied (instant, silent) after it; verify with `npm test -- src/script/action.test.ts`.

## 7. Panic, Quicker Calm-Down & Quiet Coffee Scene

- [x] 7.1 Restore `sec_priya_17` in `src/data/dialogue/slice01_action.json` and its takes (`git checkout -- public/assets/vo/react_priya_breath_01.mp3 public/assets/vo/react_priya_breath_02.mp3`), and restore its `say` step after Priya turns to `r08_lurk` (D9).
- [x] 7.2 Restart Okafor's `sec_okafor_16` about 0.8-1.0 s into `sec_priya_17`, in parallel with it, and move her turn to him to 1.0 s; remove the wait before the `dread` cue. Check that "The rescue is tight" still holds; verify with `npm test -- src/script/action.test.ts`.
- [x] 7.3 Restore the `breath` layer (0.55) in the `medbay` score's `dread` cue in `src/data/scores.json`, keep it out of `sit` and `armory`, and fire the `sit` cue when Priya reaches `priya_sit` instead of after `sec_priya_18`; verify with `npm test -- src/audio/medbayScore.test.ts`.
- [x] 7.4 Remove `surgery_scrape` from the coffee conversation in `action_security.json`. Delete `surgery-scrape.mp3` and `surgery-breath.mp3`, their `src/audio/sounds/kills.ts` entries, and their `scripts/gore-generate.ts` manifest entries, after confirming nothing else uses them; verify with `npm test -- src/audio/audit.test.ts src/script/action.test.ts`.

## 8. End-to-End Integration & Browser Playtest

- [x] 8.1 Run `npm run typecheck` and `npm test` across the full suite. (2026-11-30: typecheck clean; 2868/2869 pass. The one failure, `shellLightSlots.test.ts` on R15b's train-car slots, is outside this change: another agent's work in progress.)
- [x] 8.2 (Playtested and signed off by the author, 2026-11-30, with the follow-ups in design D10.) On High, play a private `npm run playtest:serve` build from `R07` through the aftermath. Check lights-on and the east bar snapping; that the brightness through the glass stays even when walking from the door to the west pane; the scare caption and Okafor's quick cut-in; the breathing fading as she reaches the beds; a quiet coffee scene; the head hit, sound and bloodied exam light; Giles's clarity; creature wakes in the mist; tier switching; and the High 1% low (`>= 30 fps`) with both bars swinging. Close the browser and stop the server when done.
