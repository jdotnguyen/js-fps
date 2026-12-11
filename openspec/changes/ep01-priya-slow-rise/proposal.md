# Proposal

## Why

Episode 1 ends on CAM 04 with Priya's body getting up, and it isn't believable: every joint shakes from the first twitch to the static, her hips jump between three held poses, and her whole body spins to face the camera. The user chose a different feel: slow and wrong, as if something is working out how to use her body, with almost no twitching.

The specs also disagree. `slice-stinger` asks for "twitchy, janky" stepped poses, while `infection-kills` already says her rise is captured motion and never steps through held poses.

## What Changes

- Her rise becomes one captured get-up that starts from a sitting position against the glass. It is played near real speed with dead stops, instead of three poses cut together.
- The constant shaking goes. Three or four small, separate movements replace it: a hand drags, her head lifts, one lurch as her weight goes onto her feet.
- The infection comes on gradually during the scene instead of in one frame, without its random head jerks and spasms.
- She ends up standing still, facing partly away. Only her head turns to the lens, slowly. She holds the stare, then the feed cuts to static.
- The scene runs about 17 s from the first beat to the static, up from about 11.7 s.
- The shot is tighter, so she fills about a third of the frame height when standing instead of about a fifth. The camera stays where it is.
- The post-credits tablet clip, a recording of this scene, is recorded again and retimed so its static still lands on the bass hit.
- The seated poses only this rise used (`slumpedWrithe`, `slumpedRise_0`, `slumpedRise_1`) are removed. `slumpedStand` stays, because Episode 2's security room uses it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `slice-stinger`: how she comes back (stillness, small separate movements, captured rise, head-only turn, held stare) replaces the twitchy stepped rise; adds how large she is in the frame.
- `infection-kills`: Priya's captured rise is restated without convulsion and sharp twitches; adds an infection that comes on over time, and a kill that keeps the infected body calm.

## Impact

- Data: `src/data/kills.json` (`convertedRise`), `src/data/episodes/ep01/sequences/action_climax.json` (`stinger_priya`: field of view, the wait for `kill:face`, the static delay), `src/data/episodes/ep01/levels/slice01/rooms/R08.json` (`cam04_stinger_look`, a mark for where she stands), `src/data/poses/corpse.json`, `src/data/cast/priya/mocap.json`, `scripts/mocap.sources.json`.
- Code: `src/data/types/kills.ts`, `src/ai/npcKills.ts`, `src/actors/humanoid.ts`, `src/actors/animator.ts` (two small additions); `scripts/capture-cam04.mjs`.
- Assets: `public/assets/cinematic/cam04-feed.{mp4,webm}` and `src/data/episodes/ep01/cinematic/topside_call.json` (`feed` times).
- Docs: `docs/mocap-sources.md`, `docs/PLAYTEST.md`.
- Unaffected: her death in R08, where she lies, the music, the static and the credits handoff, Episode 2's security room, her Episode 4 turned bodies.
