# Tasks

## 1. Shared pistol timing

- [x] 1.1 Add `src/game/pistolTiming.ts` exporting `PISTOL_RELOAD` (duration 3.667, magOut 0.62, magIn 2.15, slide 3.04), and make `CUES.pistol` in `src/render/viewmodel/viewmodel.ts` read magOut, magIn and slide from it (design D2); verify `npm test -- src/render/viewmodel/viewmodel.test.ts` still passes
- [x] 1.2 Add `src/game/pistolTiming.test.ts`, which parses `public/assets/models/weapons/pistol.glb` and asserts its `Reload` clip length equals `PISTOL_RELOAD.duration` within 1/30 s; verify it passes and fails if the constant is changed by 0.1

## 2. Giles's magazine, rate and reload clock

- [x] 2.1 In `src/ai/squadBrain.ts` set `COMBAT.fireInterval` 0.7, `magazine` 7, `reload` from `PISTOL_RELOAD.duration`, and add `armed: { engineer: true, medic: false }`; update the stale "0.18 s" comment; verify `npm test -- src/ai/squadBrain.test.ts`
- [x] 2.2 Move ammo, fire-timer and reload-timer upkeep in `src/ai/squad.ts` into one per-frame step that runs before both the combat step and `updateScriptedFire`, so a reload ticks while scripted or reviving (D3); verify with a `squad.test.ts` case that a reload started during a scripted volley completes in `PISTOL_RELOAD.duration`
- [x] 2.3 Make `updateScriptedFire` respect the mate's fire timer and `max(interval, COMBAT.fireInterval)`, consume a round per shot, start a reload and emit `squad:reloading` at 0, resume the remaining shots after, and keep a running reload when `bursts: 0` stops the volley; verify `squad.test.ts` cases for "7-shot volley with 3 rounds" (3, reload, 4), the "0.48 s interval" floor, and "stop mid-reload"
- [x] 2.4 Add the end-of-fight top-up (≤3 rounds, 3 s without a target) and reset to a full magazine on `level:reset` and checkpoint restore; verify with `squad.test.ts` cases
- [x] 2.5 Set `squadAccuracy` to 0.6, 0.5 and 0.4 in `src/data/difficulty.json` and the `STANDARD` fallback in `squad.ts` to 0.5; verify a seeded `squad.test.ts` case where 200 Standard shots hit 40–60%, plus the 7-shots-take-at-least-3.5-s case

## 3. Okafor unarmed

- [x] 3.1 Add the unarmed pose gate on `SquadMate` (D1): `aim_pistol` becomes `alarm_watch` and `idle_pistol` becomes `idle` for combat, `setScriptedAim`, `startScriptedFire`, `restPose` and squad `npcAnim`; `Squad.fire`, `updateScriptedFire` and the scripted fan-out skip unarmed mates; verify `squad.test.ts` cases where Okafor never enters a pistol pose and never emits `squad:fired` across combat, scripted aim, scripted fire and post-drop rest
- [x] 3.2 Keep Okafor's fight behaviour (keeps back, gaze on his would-be target, revives, leg-advice bark) with the braced stance when standing; verify a `squad.test.ts` case where Okafor still revives a downed Jay mid-fight, and confirm in `src/sandbox/squadSidearmsSandbox.ts` that he stands braced and empty-handed
- [x] 3.3 Re-parent Okafor's pre-allocated `SpotLight` to a chest lamp (a small emissive mesh on the `chest` joint), aimed at `body.aimTarget` or else along his gaze; Giles's light stays at the muzzle; verify with `npm test -- src/ai/squadLights.test.ts` (scene light count unchanged; Okafor's light origin is at the chest)
- [x] 3.4 Edit `src/data/episodes/ep01/sequences/action_tunnel.json` and `action_climax.json`: `squad:scripted_fire` names only `giles`, and `npcAnim okafor aim_pistol` (climax :1627) becomes `alarm_watch`; leave every wait, line and the Okafor `squad:aim` steps as they are; verify the sequence and content tests pass
- [x] 3.5 Add a content test (next to `src/data/contentFiles.test.ts`) that fails if any sequence's `squad:scripted_fire` names `okafor`/`medic` or any `npcAnim` gives `okafor` a pistol pose; verify it passes, and fails on a deliberately bad fixture
- [x] 3.6 Update tests that assumed Okafor fires (search `src/**/*.test.ts` for Okafor with `aim_pistol`/`squad:fired`), keeping held-grip tests that pose Okafor's body directly (body-level rig fit); verify `npm test -- src/actors/heldProps.test.ts src/actors/heldGrip.test.ts src/app/squadShots.test.ts`

## 4. Reload you can see and hear

- [x] 4.1 Author the `reload_pistol` arms-overlay sequence (three key poses timed to `PISTOL_RELOAD`) in `src/data/poses/squad.json` and play it on `squad:reloading`, with the pistol kept shown; verify in `src/sandbox/squadSidearmsSandbox.ts` (own dev server per AGENTS.md) that the gun lowers, the support hand reaches the grip and racks, and the aim returns at the end, and that a walking Giles keeps walking
- [x] 4.2 In `src/app/squadShots.ts`, schedule `pistolReloadOut`, `pistolReloadIn` and `pistolReloadSlide` at the `PISTOL_RELOAD` cue times from Giles's hand position on the world sound path, on game time so pause holds them; verify `squadShots.test.ts` cases for cue times, positions and a pause halfway through
- [x] 4.3 Visible misses: on a missed roll, raycast past the target against level colliders, add the optional `impact` to `squad:fired`, and throw a spark burst (water: bullet splash) in `squadShots.ts`; verify `squadShots.test.ts` that a miss emits a spark at the wall and the target takes no damage

## 5. Reload callout

- [x] 5.1 Add the `urgent` bark rule flag in `src/dialogue/barks.ts` (skips the global cooldown and `busy`, waits up to 2 s for audible story or for Giles already speaking) and set the `squad:reloading` rule to cooldown 0, `urgent`; split `paused` from `busy` in the `src/game/guidance.ts` wiring; verify `barks.test.ts` cases for two reloads 5 s apart (both called, different lines), a reload during an on-rails move (called), a reload during an audible story line (dropped after 2 s) and a reload while paused (silent)
- [x] 5.2 Remove `bark_reload_03` and `bark_reload_04` from `src/data/episodes/ep01/dialogue/barks01.json`, from `scripts/vo-takes.json` (only those two entries; the file has unrelated uncommitted edits) and their mp3s in `public/assets/vo/`; verify `node --experimental-strip-types scripts/vo-check.ts` and `npm test -- src/data/contentFiles.test.ts scripts/lib/voTrace.test.ts`
- [x] 5.3 Add exactly two new Giles reload barks (`bark_reload_05`, `bark_reload_06`, speaker `engineer`) to `barks01.json` and record them with `scripts/vo-generate.ts` (Gemini TTS, his pinned voice and model in `scripts/lib/voCast.ts`; never ElevenLabs), logging the takes in `scripts/vo-takes.json`; if the key is missing or the call fails, keep the data and report the missing audio; verify `scripts/vo-check.ts` and `npm test -- src/dialogue/barks.test.ts src/data/contentFiles.test.ts`

## 6. Integration

- [ ] 6.1 Run `npm run typecheck` and `npm test`; both pass
- [ ] 6.2 Browser playtest on `npm run playtest:serve` with `?slot=scratch` (docs/PLAYTEST.md), checking:
  - R06 cover fight and the R11 fight: only Giles fires, misses spark, he reloads with motion, sound and callout, Okafor stands braced, and the fight still ends at a fair pace with the reduced squad firepower;
  - R10 pry and ambush, and the R16 finale: Okafor is unarmed and lights the creature, Giles's volleys pause for reloads, and the scenes still finish on time.

  Record any beat that reads empty, then stop the server.
- [x] 6.3 If the R16 finale's reload stall feels wrong in 6.2, start that scene with Giles's magazine full (design Risks); otherwise record that it was left as is (left as is: the scene starts with a full magazine already, since placement refills it; the one stall falls at 52.9-56.6 s under r16_giles_05 and Okafor's reply, and reads as a reload under cover)
- [x] 6.4 Playtest follow-up (2026-12-03, D8): set `squadDamage` to 1.3, 1.0 and 0.8 in `difficulty.json`, the `STANDARD` fallback and the fight kits; give `squadArena` a `squadDamage` override so the one-mate grab tests keep their shambler alive; verify the squad, hit-reaction and R06 fight tests

## Workflow follow-up

- Sync the delta specs and archive the change once the playtest is signed off.
