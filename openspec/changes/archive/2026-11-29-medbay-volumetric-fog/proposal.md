# Proposal

## Why

When Jay enters the dark Security Office (`R07`) before Priya bolts into the Medical Bay (`R08`), `R08` is already flooded with bright white overhead light through the glass. That undercuts the dark panic of the scene and wastes a reveal. This change gives `R08` a dark standby look: shin-level volumetric floor mist that reacts to movement, dim TAG-cyan under-shelf strips, and overheads that come on together with a horror swell when Priya runs in, while a breakaway light bar snaps loose over the bloodied Surgery corner. A second breakaway light, an exam light over the beds, is knocked loose by Priya's head when the creature lifts her on its blade. The change also fixes local voices that fall off too steeply with distance.

A playtest after the first implementation pass showed that the wrong breathing was removed. Priya's panicked breathing at the scare is the beat the scene needs. What did not belong were the creature's breathing and the claw scrape during her coffee line, and the score's breathing under the calm-down at the beds. The scare also has to keep its caption, and Okafor should take over faster than he did before.

## What Changes

- **Bounded reactive volumetric floor mist (`volumetric-fog`):** A reusable half-resolution post pass draws room-bounded, shin-level mist. It is clipped against solid depth, lit live by the room's lights and the player's flashlight, and parted by moving actors and impacts through a small 2D wake field. `R08`'s mist is `0.62 m` deep and thins to about half its standby density over about 22 s after lights-on.
- **Draw order for the mist (`post-processing`):** Floor and wall blood decals are drawn before the mist, so the mist veils them. Glass, cracks, blood on the pane and light shafts are drawn after it, so the mist sits behind the glass.
- **R08 standby and lights-on (`security-medbay`, `medbay-attack`):**
  - Two TAG-cyan (`#4fd6d0`) under-shelf strips on the back wall stay on at a low standby level throughout.
  - All R08 ceiling overheads start off. When Priya runs in, a relay clicks, the recorded horror swell plays (`lurking-horror-monster`), and every overhead stutters on together and settles to steady white with live shadows.
  - On the same beat, a breakaway light bar over the Surgery door (`r08_east_bar`) snaps loose with sparks and keeps swinging, sweeping light and shadow across the Surgery corner's blood and the mist.
- **Breakaway beam aim (`medbay-attack`):** A broken bar's beam points down at the floor and the wall beside it, never back through the glass into `R07`, however far the bar pitches or swings.
- **Exam light broken by Priya's head (`medbay-attack`):** A low-hung exam light over the beds by the west pane works normally until the impale. As the creature lifts her on its blade, her head hits it: a new generated impact sound plays, the light snaps loose, leaves a blood mark on its housing, and swings over the rest of the attack. Restore and skip states start it intact or already hanging. A wall slam was considered and rejected: the kill already has its stab, three building slams and a throw.
- **Panic, calm-down and quiet coffee scene (`medbay-attack`, `adaptive-music`):**
  - Restore Priya's panicked breathing and its caption after the tray falls in the surgery, with the score's breathing layer under it.
  - Okafor cuts in over her panic within about a second, instead of waiting for it to end, so he calms her about 2 s sooner than in the committed scene.
  - The score's breathing layer stops when she reaches her spot by the beds.
  - Remove the creature's breathing and the claw scrape from the coffee conversation. The surgery stays quiet from when she sits until the door handle.
- **Removed from the first pass:** The staggered west-to-east light-up and the three off-intercom blood-reveal lines (`sec_*_blood_01`) are no longer part of the change.
- **Station-wide local voice clarity (`voice-playback`):** Local voices use `equalpower` panning, `refDistance: 4.0` and `rolloffFactor: 0.6`, kept in sync with `voiceAudibility`, so a speaker 1 m behind the player or across a room stays clear.

## Capabilities

### New Capabilities
- `volumetric-fog`: Room-bounded, dynamically lit volumetric floor mist with actor and impact wakes, tier scaling, and scriptable density transitions.

### Modified Capabilities
- `security-medbay`: The R07/R07a/R08 pooled-light cap goes from 8 to 12, counting the cyan strips and both breakaway lights. The backup-power lighting becomes cyan standby strips plus occupancy-triggered overheads with live shadows. Story-beat blood is allowed in the Surgery corner and on the counters and beds.
- `medbay-attack`: Lights-on with the east breakaway bar, mist thinning and wakes, the exam light broken by Priya's head during the impale, the restored panic with a quicker calm-down, a quiet surgery from the sit until the door handle, and restore and skip states for all of it.
- `post-processing`: The mist pass runs between solid geometry and transparents, with floor and wall blood decals drawn before it. It follows quality-tier switches without a reload.
- `adaptive-music`: The `medbay` score plays the recorded lights-on swell. Its breathing layer plays under her panic and stops when she reaches the beds.
- `voice-playback`: A wider full-clarity radius and gentler rolloff for local voices, with `equalpower` panning.

## Impact

- **Rendering and post:** `src/render/post.ts` (`BeforeFogPass`), `src/render/volumetricFog.ts`, `src/render/tiers.ts`.
- **World and level data:** `src/world/kit/slice.ts` (`counter_strip`, `breakaway_light`: downward beam aim, a low-hung exam variant, a blood mark on the housing), `src/world/level.ts`, `src/data/levels/slice01/rooms/R08.json` (fog volume, strips, both breakaway lights, blood decals), `src/world/slice01.test.ts`.
- **Scripting, audio and VO:** `src/data/sequences/action_security.json`, `src/data/sequences/action_restore.json`, `src/script/actions.ts`, `src/data/scores.json`, `src/audio/scorePlayer.ts`, `src/data/dialogue/slice01_action.json` (`sec_priya_17` restored), `public/assets/vo/react_priya_breath_01/02.mp3` (restored from git), `scripts/gore-generate.ts` plus `src/audio/sounds/kills.ts` (new head-impact sound, with `surgery_breath` and `surgery_scrape` removed), `public/assets/audio/gore/`, `CREDITS.md`.
- **Voice proximity:** `src/dialogue/voicePlayer.ts`, `src/audio/occlusion.ts` and their tests.
- **Coordination:** Builds on the archived `priya-backstab-at-glass` (impale at `priya_pound`, `r08_attack` jump). The shadow atlas that another agent landed on High draws both breakaway lights' shadows.
