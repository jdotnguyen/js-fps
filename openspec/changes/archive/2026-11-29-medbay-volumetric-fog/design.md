# Design

## Context

See [proposal.md](proposal.md) for motivation and scope.

Thalassa renders via Three.js (WebGL2) with a HalfFloat HDR `postprocessing` `EffectComposer` ([src/render/post.ts](../../../src/render/post.ts)). `AoSplit` splits the frame: `AoScenePass` renders opaque world geometry and writes solid depth, `N8AOPostPass` computes ambient occlusion on solid geometry only, `DepthCopyPass` blits solid depth forward, and `AfterAoPass` composites transparents (glass partitions, cracks, blood on glass, decals, light shafts, dust) before `EyeAdaptationPass`, `PistolFocusPass`, `GradePass` and `SMAA`.

Lighting uses a fixed `LightPool` of omni fill lights (12 on Low, 16 on Medium, 32 on High) and a `ShadowPool` of spot lights (0 on Low, 2 native spots on Medium). On High, the shadow atlas grows so every visible opted-in light casts a shadow. A slot that holds no shadow spot falls back to an unshadowed omni fill light.

A first implementation pass was playtested on 2026-11-29. That playtest changed the light-up (all overheads together instead of staggered), dropped the blood-reveal lines, added the east breakaway bar, and showed that the wrong breathing had been removed. This design records the decisions as they now stand.

## Goals / Non-Goals

**Goals:**
- A reusable, room-bounded, dynamically lit floor-mist pass, starting with `R08`, under 1 ms at High so the 30 fps 1% low floor holds.
- Mist that visibly reacts to moving actors, the cart shove and floor landings.
- Every light in the R08 shot is live: cyan strips, shadowed overheads, and two breakaway lights whose beams and shadows follow their swing.
- A lights-on beat (swell, overheads, east bar snapping) and an impale beat (head hits the exam light) that restore and jump cleanly.
- Priya's panic at the scare restored with its caption, a quicker calm-down, and a quiet coffee conversation.
- Local-voice falloff fixed game-wide.

**Non-Goals:**
- Volumetric shafts for every spotlight in all rooms (other rooms can opt into a fog volume later).
- 3D froxel grids or compute-shader fluids.
- A wall slam in Priya's death. Her death keeps its existing beats (`priya-backstab-at-glass` D1).
- Fixing the glass smear from `priya-backstab-at-glass` D5, which the playtest did not show. That belongs to its own follow-up.

## Decisions

### D1. Pass placement: solid geometry, floor and wall blood, mist, then transparents
`VolumetricFogPass` runs after `DepthCopyPass` and before `AfterAoPass`. Just before it, `BeforeFogPass` draws transparent materials marked `userData.beforeFog`, which are the floor and wall blood decals (`bloodTextureMaterial`, `src/world/kit/transit.ts`) and the blood a kill leaves on the floor (the gore pools and drop marks, `src/actors/gore.ts`; added 2026-11-30 after Priya's death blood showed on top of the mist). Airborne drops and blood on the glass stay after the mist.
- **Why:** The mist must sit behind the `R07`–`R08` glass, its cracks and the blood sprayed on it, and must not be darkened by AO. Blood on the floor and walls inside the room is *in* the mist, so the mist must veil it rather than have it float on top.
- **Medium (AO off):** `AoScenePass.splitting` is true whenever AO or the mist is on, so the solid-depth split exists without AO.
- **Alternative considered:** Placing all decals after the mist. Rejected because floor blood then reads as pasted over the mist.

### D2. Half-resolution bounded ray-box height mist with live light sampling
Each volume is an AABB with a soft upper fade. `R08`: `[-5.75, 5.75] x [0, 0.62] x [45.8, 53.65]`, `density: 1.05`, `heightFalloff: 1.45`, `ambient: 0.022`. The volume is marched at half resolution (12 jittered steps on High, 8 on Medium) with depth-clamped `tFar` and a depth-aware bilateral upsample.
- **Density:** Exponential height decay, scrolling fBM wisps, the wake carve (D3), and a scriptable density. Standby `1.0`, after lights-on `0.52` over `22 s`. Restore and jumps set `0.52` at once.
- **Lights:** Up to 8 lights overlapping the volume (the flashlight first, then by luminance over distance to the volume centre), each with position, range, colour times intensity, and spot cone where it has one.
- **Zero exterior bleed:** AABB clipping keeps the mist out of `R07` and the ocean.

### D3. 2D floor wake field (`128x96` ping-pong)
Unchanged: moving actors stamp a speed-scaled trail, and discrete impulses (cart shove, Priya's landing) stamp a radial burst. The field decays over about 2.5 s. The march reduces density by the carve and offsets the noise by the velocity. It is skipped on Low.

### D4. Cyan under-shelf strips and R08 shadow overheads
`counter_strip` builds a collider-free `#4fd6d0` LED bar under a shelf and registers a pooled light slot. R08 has two strips (`backup: true`, `ownColor: true`, low standby). Its ceiling overheads have ids (`r08_ceil_west`, `r08_ceil_mid`, `r08_ceil_east`), and west and mid cast shadows.

### D5. Lights-on beat
- **Trigger:** As Priya crosses `D_R07_R08`, the sequence plays a relay click, then the `medbay` `lightsReveal` stinger (`assets/audio/music/lurking-horror-monster.mp3`, recorded clip, gain 0.95).
- **Overheads:** About 0.35 s later, every overhead and its glow, plus `r08_east_bar`, goes `dying`, then `flicker` 0.55 s later, then `steady` 0.85 s after that, all together.
- **East bar:** `lightFixture:break` for `r08_east_bar` fires on the first stutter (D7).
- **Mist:** The fade to `0.52` over `22 s` starts once the overheads are steady.
- **Standby:** At `sec_glass` start, all overheads, glows and the east bar are `off` with `power: 0`, and the mist is at `1.0`.
- **Restore and `r08_attack`:** Overheads steady, the east bar already broken (`instant: true`, no sparks or sound), the mist at `0.52`, no swell.
- **Removed:** The staggered west-to-east light-up and the off-intercom blood-reveal lines. Playtesting preferred one shared surge, with the bar's snap as the reveal.

### D6. Station-wide local voice proximity tuning
Local-voice `PannerNode`s use `panningModel: 'equalpower', refDistance: 4.0, rolloffFactor: 0.6`. `VOICE_REF_DISTANCE` in `occlusion.ts` is `4.0`, and `voiceAudibility` uses the same inverse-distance curve. `sec_giles_13`'s gain workaround drops from `3.5` to `1.3`.

### D7. Breakaway lights: one kit prop, a beam that points down
Both bars use `breakaway_light` (`src/world/kit/slice.ts`). Its pooled slot follows the swinging bar (`follow`), so the light and its shadow move with it.
- **Beam aim (fix):** Today the slot's aim is the bar's own `-Y` (`followAim`). When the bar drops, its 0.62 rad pitch tilts the beam's axis about 35° back toward the glass, and the 70° cone then reaches R07 at head height. The aim must instead be world-down, tilted only by the authored lateral `tilt` and a fraction of the lateral swing, so the beam rakes the floor and the wall beside the bar and sways with it. The pitch must never tilt it toward the glass. The light still follows the bar's position.
- **Why:** A swinging fixture should move its pool of light, not flood the viewing strip. This is the most likely cause of the "really bright from the right panes" report. That report is to be checked again on High after the fix.
- **Swing:** It never settles (an ongoing sway after a damped burst), as now.
- **East bar dies as the creature leaves (playtest request, 2026-11-30):** `kill:still` + `5.3 s` (measured offline: the creature passes under the bar about 4.7 s in and through the surgery door at about 5.5 s), the bar flickers for `0.9 s`, dies over `0.7 s` and stays off. Skips and restores after the kill start it off.
- **Shadows:** On High the atlas shadows both bars. On Medium, a bar that loses a native spot falls back to an omni fill light. The east bar keeps `shadow: true`. The exam light does not cast a shadow (D8).

### D8. Exam light knocked loose by Priya's head
- **Fixture:** `r08_bed_bar`, a low-hung exam light on short chains over the beds, between `priya_pound` `(-4.9, 46.27)` and `r08_behind` `(-4.9, 46.97)`. It is a `breakaway_light` with a lower hang height (a new `hang` param, default 0, for chain length below the ceiling). Its height is set so her head reaches it when the creature lifts her on the blade. Measure her head's peak height during `impale`/`carry` in a playtest first. The starting assumption is about 2.3-2.5 m.
- **Light:** Steady white, on with the overheads at lights-on. Short range (about 6-8 m) and intensity about 8-10, so it stays in proportion near the pane. `shadow: false` keeps Medium's two spots for the overheads. Total pooled lights across R07, R07a and R08 then equal 12, Low's cap.
- **Trigger:** The scene sequence, not the shared `mauled` style in `kills.json`, so no other kill changes. On `kill:impale`, after a delay matched to her lift (about 0.3-0.5 s): play `impale_head_fixture` at the bar, emit `lightFixture:break` for `r08_bed_bar`, and show the housing's blood mark. The kit prop already plays its own snap, sparks and swing.
- **Sound:** `impale_head_fixture`, added to `scripts/gore-generate.ts` (ElevenLabs, about 1.0 s). The prompt asks for a skull slamming into a steel light housing: a dull heavy knock, a glass tube cracking, the fixture rattling on its chains, dry foley. Leveled clearly under `impale_backstab`, which stays the loudest sound of her death (`priya-backstab-at-glass` D8). Registered in `src/audio/sounds/kills.ts` and played in the world from the bar, not as a stinger.
- **Blood mark:** A small blood decal on the housing, parented to the bar so it swings with it. It is hidden until the hit, and shown by the break event or by a `bloodied` flag on the break payload. Existing `public/assets/textures/blood/` smears are used.
- **Restore and skip:** `r08_attack` and any restore before the kill start with it intact and lit. Skips and restores after the kill (aftermath, later checkpoints) start it broken (`instant: true`) and bloodied, with no sound.
- **Measured 2026-11-30 (task 6.1, private High build, `jump=r08_attack`, `npcs.head('priya')` each frame):** She is not lifted above standing height. Standing at `priya_pound` before the stab her head point is at `y 1.51` (`-4.89, 46.17`). On `kill:impale` it drops to `0.52`, then settles at `1.11-1.31` while she hangs bent forward at `(-4.55..-4.75, 45.9..46.2)`, against the pane. On `kill:carry` (1.6 s later) it rises to `1.52-1.58` (peak `1.58` at `-3.79, 47.53`, 0.6 s in) as the creature walks her east toward `r08_slam_spot`. The top of her skull is about 0.1 m above the head point, so it peaks near `1.7 m`. The creature's head point stays at `1.48-1.63 m` throughout. A light her head can reach would hang at about 1.6-1.7 m, in the creature's lane at standing height. The 2.3-2.5 m assumption does not hold.
- **The lift (decided 2026-11-30, per Risks):** The carry now lifts her. In `kills.json` `mauled` > `carry`, the creature takes a new `maul_lift` pose (`blade_maul_lift`: the carry with the blade arm raised, `upperArm_R` 100° and `foreArm_R` 70°; a higher shoulder or a lean back stretched the skin past the 2.5x limit) with a re-grip on her spine at `blade: 0.45` and a new grip `lift: 0.8` (how far a hold may raise her; the default stays `MAUL.lift`). At `0.85 s` it returns to `maul_carry`, and at `1.3 s` the grip drops back to the default lift, so she is lowered for the walk. Only Priya's death uses `mauled`. Measured offline on the blade rig: her head point peaks at `2.19 m` (skull top about `2.29 m`) at `(-4.17, 46.41)`, `0.22 s` into the carry; the creature's head stays under `1.6 m`.
- **Placement:** `r08_bed_bar` at `(-4.3, 0, 46.42)`, `rot 0` (its drop pitches away from the glass, its sway runs along it), `hang 0.85` from the 3.2 m ceiling, `length 0.9`, `tilt -0.12` (toward the west wall). Its tube's underside is at about `2.21 m`, so her skull meets it by about 8 cm; its light is at `2.18 m`; intensity `9`, range `7`, `shadow: false`.
- **Trigger as built:** `kill:carry` + `0.22 s` (the lift is in the carry, `1.6 s` after `kill:impale`), playing `impale_head_fixture` (generated at `-7 dB` peak, gain 1.0; the stab is `-1 dB` peak at gain 1.6) at the `r08_bed_bar_hit` anchor, and emitting a bloodied break. The light then flickers for `0.9 s`, dies over `0.7 s` and stays off (playtest request, 2026-11-30). If the kill ends first (a skip), the break is emitted instant and bloodied and the light is off, with no sound. Restores after the kill also start it off.
- **The throw lands flat (playtest request, 2026-11-30):** The `throw` beat no longer twitches her (`convulse` 0.2 -> 0), and at `0.6 s` she takes the `corpseSlumped` death pose (`die`, blend 0.55) instead of the `kill_slide` pose. She hits the pane and slumps to the floor in one motion, lying flat by about 1.05 s. Before, she sat twitching in the slide pose for 0.75 s and dropped flat only when the `still` beat began. Beat lengths are unchanged, so the scream, the creature's exit and the east bar's death keep their timing.
- **Alternative considered:** Slamming her into the wall with a blood decal. Rejected: the kill already has the stab, three slams that build (`medbay-attack` "The slams build in rhythm") and a throw, and another beat would blur that rhythm.

### D9. Panic, quicker calm-down, and a quiet coffee scene
- **Restore the panic:** `sec_priya_17` ("[fast, panicked breathing, a whimper]", takes `react_priya_breath_01/02.mp3`, restored from git) plays again after the tray and her turn to `r08_lurk`. The score's `dread` cue gets its `breath` layer back (0.55).
- **Quicker calm-down:** Okafor's `sec_okafor_16` ("Look at me. Not the door. Me.") starts about 0.8-1.0 s into her panic, in parallel with it, not after it. Her turn to him moves from 1.4 s to 1.0 s into his line. The wait after her panic goes. Okafor takes over about 2 s sooner than in the committed scene.
- **Breathing stops at the beds:** The `sit` cue (breath layer off, 1.2 s fade) fires when Priya reaches `priya_sit`, not after "...Okay. Okay.". `sit` and `armory` keep no `breath` layer.
- **Quiet coffee scene:** `surgery_breath` (before "I made you a coffee") and `surgery_scrape` (after `sec_priya_20`) are removed. They were loud and out of place. With their files used nowhere else, `surgery-breath.mp3`, `surgery-scrape.mp3`, their `kills.ts` entries and their `gore-generate.ts` manifest entries go. `medbay-attack`'s "surgery is heard" requirement changes: the surgery is silent from the sit until the door handle.
- **Leftovers:** `scripts/vo-reactions.ts` keeps `sec_priya_17` (valid again). The `*_blood_01` takes in `scripts/vo-takes.json` stay as history only. No `sec_*_blood_01` clips or dialogue entries remain (checked 2026-11-29).

### D10. Playtest follow-ups (2026-11-30)
These supersede the numbers above where they differ.
- **The stab without a pivot:** The rush no longer ends beside her and turns 85° on the spot. It runs `back` -> `r08_lane3` `(-3.5, 47.6)` -> `r08_behind_in` `(-4.8, 47.6)`, rounds that corner at speed, and runs straight at her back to `r08_behind`, now `(-4.9, 46.72)` (a walk stops about 0.25 m short, so it ends about 0.7 m behind her). The wind-up (`inReach`, 0.9 m) starts while it is still closing, and the stab lands as it arrives, about 0.3 s sooner than before. Her one glance back moves from `2.75 s` to `2.4 s` into `beg`, so it is over before the wind-up.
- **Anchored to the blade and the hand:** During the carry her chest, not her spine, is held at the blade's `0.45` point (`lift` 1.0 for the raise, then 0.6 for the walk), so she stays on the blade as the arm bobs instead of dropping up to 0.39 m below it. The slams hold her head with `lift: 0.8`, so it stays in the hand through each wind-up instead of hanging 0.25-0.7 m below it. A re-grip on a different joint draws her in over a few frames (`gripDrawn` resets), never a snap.
- **The exam light, re-measured:** Her head now peaks at `2.14 m` at `(-4.21, 46.62)`, `0.33 s` into the carry. `r08_bed_bar` sits at `(-4.22, 0, 46.55)`, `hang 0.9`, and the hit fires at `kill:carry` + `0.3 s`. It is glow-only (`pool: false`): its tube glows, sways and dies on the hit, but it no longer takes a pooled light (see the next point).
- **Light on the far bed:** The ceiling fixture over the far bed (`r08_ceil_glow_w`, `(-4, 52)`) is now a pooled light (steady, intensity 10, range 8, no shadow). `r08_ceil_east` is steady at intensity 8, range 10, so the east wall and the surgery door stay lit once both bars have died. The exam light gave up its pooled slot, so `R07` + `R07a` + `R08` still pool exactly 12.
- **The massacre trail:** About 2,500 blood marks (`r08_drag_*` seeds in `R08.json`) run from the far bed (soaked mattress, every face running, a lake round it, the west wall behind it spattered) across the floor to the east wall and along it to the surgery door. Floor smears lie along the drag as aligned clusters (`blood_decal` `yawJitter`, new). They merge per texture at load: about 65 blood meshes and 11.5k triangles for the whole level. Wall decals stay off the surgery door's opening. From the viewing strip, the near bed hides most of the far bed's mattress, and the floor mist veils the floor trail at a distance.

## Risks / Trade-offs

- **[High cost: N8AO + shadowed overheads + two swinging lights + mist]** -> The east bar's shadow tile redraws every frame while it swings. The exam light casts no shadow. Measure High 1% low in R07 looking at both bars after the impale.
- **[Exam light height]** -> If the measured lift is too low for a believable chain length, raise the hit point by shifting her `carry` grip, not the fixture into a walk lane. The fixture must stay clear of `D_R07_R08` and the creature's lane at standing height (`medbay-attack` "The stage and the lane stay clear").
- **[Light budget at the cap]** -> R07 + R07a + R08 reach exactly 12 on Low. Any further R08 light needs a glow-only fixture or a pooled light taken out.
- **[Eye adaptation pumping at lights-on]** -> Peaks under 0.25 s are ignored, and mist albedo stays conservative.
- **[Shadow atlas is new]** -> Building shadow programs during play once crashed when lights first switched on (fixed by its owner). Re-run the lights-on and impale beats on High after any atlas change.
