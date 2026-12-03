# Design

## Context

The squad fires in two separate ways. See proposal.md "Why" for the playtest finding.

- **Autonomous combat.** `SquadMate.act` (`src/ai/squad.ts:706-733`) counts down a fire timer and calls `Squad.fire` (`src/ai/squad.ts:1246-1258`).
  - `Squad.fire` rolls `squadAccuracy` and, on a hit, hitscans to an aim joint (`src/ai/squadEnemies.ts:69-86`).
  - Its constants live in `COMBAT` (`src/ai/squadBrain.ts:35-53`): `fireInterval 0.33`, `magazine 10`, `reload 2.2`.
  - At 0 rounds the mate freezes for `COMBAT.reload` and emits `squad:reloading` (`src/ai/squad.ts:728-732`). There is no motion and no sound.
- **Scripted bursts.** `squad:scripted_fire` (`src/app/session.ts:2234`) calls `startScriptedFire` / `updateScriptedFire` (`src/ai/squad.ts:320-355`).
  - Each burst emits a cosmetic `squad:fired` with `hit:false`. There is no ammo, no reload, and the only interval floor is 0.08 s.
  - Episode 1 uses it in `action_tunnel.json` (R10 pry and ambush) and `action_climax.json` (R16 finale). Every step names both mates.
- **Barks.** The reload bark rule is `{ event: 'squad:reloading', pool: 'reload', cooldown: 10, who: 'self' }` (`src/dialogue/barks.ts:77`). Four things can stop it:
  - the 3 s global cooldown (`barks.ts:99`);
  - `blocked`, which is `mode !== 'playing' || busy()` (`src/game/guidance.ts:152`), where `busy` covers on-rails moves and skippable scenes (`src/app/session.ts:1987`);
  - an audible story line (`barks.ts:308`);
  - its own 10 s cooldown, which a 7-round magazine at about 0.7 s per shot would hit about once every 8.5 s.
- **Jay's pistol reload.** It runs for the GLB `Reload` clip's length (`viewmodel.ts:763`), measured at 3.667 s in `public/assets/models/weapons/pistol.glb`. Its sounds land at `CUES.pistol` (`viewmodel.ts:45-63`): magOut 0.62, magIn 2.15, slide 3.04.
- **Mates and roles.** `SquadId` `engineer` is Giles and `medic` is Okafor (`squadBrain.ts:8`; the aliases are at `squad.ts:1515`).
- **Held pistol.** It is chosen by pose name alone (`heldItemFor`, `src/actors/heldProps.ts:38`). After the drop, `Squad.restPose()` returns `idle_pistol` for both mates (`squad.ts:1208-1210`).

## Goals / Non-Goals

**Goals:**
- Okafor's being unarmed is enforced in the squad layer, so no sequence, ambient gesture or rest pose can arm him by accident.
- One magazine and one fire clock per mate, shared by autonomous and scripted fire.
- Jay's and Giles's reload length and sound timing come from one definition.

**Non-Goals:**
- A magazine prop or a magazine that drops. The reload is hand and arm motion only.
- Changing squad gunshot audio. It plays non-positionally today (`src/app/squadShots.ts:38-45`), which disagrees with in-world-audio "Squad gunshots". That predates this change and is left alone. The scenario edits here only change who fires.
- Changing enemy AI or kill-share tuning. (Squad damage was a non-goal until the playtest of 2026-12-03; see D8.)

## Decisions

### D1. Armament is a squad-layer table, enforced by mapping poses
`COMBAT` gains `armed: { engineer: true, medic: false }`. `SquadMate` gets one pose gate that every pose request goes through: combat, `setScriptedAim`, `startScriptedFire`, `restPose`, and sequence `npcAnim` for squad ids. For an unarmed mate it rewrites `aim_pistol` to `alarm_watch` (Okafor's cast override `okafor_alarm_watch` already exists in `src/data/cast/okafor/poses.json`) and `idle_pistol` to `idle`. The same mate never fires: `Squad.fire` and `updateScriptedFire` return early, and the scripted fan-out skips him.

- **Alternative: a per-character "no pistol" flag in `heldItemFor`.** Rejected. Okafor would stand in an empty-handed aim pose. It would also break the held-props grip tests, which deliberately pose both bodies in `aim_pistol` to check rig fit ("The pistol sits in each mate's own grip" stays a body-level guarantee).
- **Alternative: edit only the sequences.** Rejected as the only guard: `restPose()` and combat would still arm him. The sequences are edited anyway (D6) so the data says what happens.

### D2. One shared pistol timing module
`src/game/pistolTiming.ts` exports `PISTOL_RELOAD = { duration: 3.667, magOut: 0.62, magIn: 2.15, slide: 3.04 }`. `viewmodel.ts` `CUES.pistol` takes magOut, magIn and slide from it, and `COMBAT.reload` reads `duration`. Jay's viewmodel keeps timing its reload from the clip itself. A test parses `pistol.glb`, reads the `Reload` clip's longest input accessor, and asserts it matches `duration` within one frame at 30 fps.

- **Alternative: the squad reads the clip length at runtime from the loaded viewmodel.** Rejected. The squad simulation runs in node tests and in levels before the viewmodel loads, and it would couple `src/ai` to `src/render`.

### D3. Fire clock and magazine per mate, used by both paths
`SquadMate` keeps `ammo`, `fireT` and `reloadT`, and they now advance in one place each frame, before both the combat step and `updateScriptedFire`. That way a reload continues while `scripted` is true, and `reloadT` still counts down when `act` returns early (while reviving, for example).

- A scripted shot waits until both `b.t <= 0` and the mate's `fireT <= 0`.
- The scripted interval is `max(step interval, COMBAT.fireInterval)`. Each shot consumes a round.
- At 0 rounds the mate starts a reload and emits `squad:reloading` in either path. The volley's remaining shots wait.
- `bursts: 0` clears the volley but not a reload already running.
- Values: `fireInterval 0.7` (jitter ×0.85–1.15 kept), `magazine 7`.
- Top-up: when the mate leaves combat behaviour (no target for 3 s) with ≤3 rounds, he starts a reload.
- `level:reset` and checkpoint restore set `ammo = 7` and `reloadT = 0`.

### D4. Reload motion as an arms-overlay pose sequence
`src/data/poses/squad.json` gains a `reload_pistol` sequence of three arm key poses, timed to `PISTOL_RELOAD`:
- gun lowered and canted, support hand leaving (0 to 0.62 s);
- support hand at the magazine well (to 2.15 s);
- support hand racking the slide (3.04 s), then back to `aim_pistol`.

It plays as an `arms` overlay, so locomotion continues. The animator already classes `*_idle_pistol` and the standing-arms overlays this way (`src/actors/animator.ts:152`). The pistol stays shown throughout (held-props delta).

- **Alternative: mocap.** No pistol-reload take exists in `mocap-core.json` (only `pistol_idle`, `giles_pistol`, `okafor_pistol`). Sourcing one is more than this needs.
- **Alternative: a single procedural wrist wobble.** Rejected. It doesn't read as a reload at 5–8 m.

### D5. Reload sounds and visible misses in `squadShots.ts`
`wireSquadShots` also listens to `squad:reloading` and schedules `pistolReloadOut`, `pistolReloadIn` and `pistolReloadSlide` at the `PISTOL_RELOAD` cue times. Each plays at the mate's hand position through the world sound path, so walls and doors muffle it. The schedule is driven by game time, not `setTimeout`, so pausing holds it (game-pause).

For misses, `Squad.fire` passes the miss to the enemy source:
- It raycasts from the muzzle toward the target's aim joint, offset by a random angle (2–6°) that clears the target's capsule, against level colliders only.
- `squad:fired` gains an optional `impact` point. `squadShots` throws a `sparks.burst` there (`src/render/fx/sparks.ts`).
- Water hits use the existing bullet splash.

### D6. The reload callout bypasses the cooldowns and scene blocks, but not story
The `squad:reloading` rule becomes `{ pool: 'reload', cooldown: 0, who: 'self', urgent: true }`. A new `urgent` flag:
- skips the global cooldown;
- skips the `busy()` part of `blocked`. Pause, menus, tutorial pop-ups and flying still block it.
- waits up to 2 s if a story line Jay can hear is playing, or Giles is speaking, and drops otherwise. This follows dialogue-channels "Barks and hints give way to audible story".

The guidance wiring passes `paused` separately from `busy` so the bark system can tell them apart. The existing no-repeat `lastLine` keeps the two lines alternating.

### D7. Episode 1 data
- **`action_tunnel.json` and `action_climax.json`:**
  - `squad:scripted_fire` steps name only `giles`.
  - `squad:aim` steps keep `okafor`. Under D1 that becomes his braced watch, with gaze and light on the target.
  - The `npcAnim okafor aim_pistol` step (`action_climax.json:1627`) becomes `alarm_watch`.
  - Okafor's lines "Open fire! Keep it back!" and "Right side! Behind the pillar—OPEN FIRE!" stay, now read as orders.
- **R10.** The R10 cosmetic-hit listener (`session.ts:1599-1613`) needs no change. With one shooter it lands about half as many cosmetic hits. The pry's scripted kill and door timing do not depend on shot count.
- **Okafor's light** becomes a chest lamp: the pre-allocated `SpotLight` is parented to his `chest` joint with a small emissive lamp mesh. No light is added. Giles's light stays on the pistol muzzle.
- **Barks.** `bark_reload_03` and `bark_reload_04` are removed from `barks01.json`, `scripts/vo-takes.json` (lines 234-235) and `public/assets/vo/`. With `who: 'self'`, those lines could never play again.
- **New Giles reload barks.** Exactly two new lines, `bark_reload_05` and `bark_reload_06` (speaker `engineer`, pool `reload`), give him four. They are recorded with `scripts/vo-generate.ts` on Gemini TTS in his pinned voice and model from `scripts/lib/voCast.ts` (never ElevenLabs), and their takes are logged in `scripts/vo-takes.json`. If `GEMINI_API_KEY` is missing or the request fails, the lines are added to the data without audio and the gap is reported.

### D8. Difficulty
`squadAccuracy` becomes 0.6, 0.5 and 0.4 for Story, Standard and Survival, and the `STANDARD` fallback (`squad.ts:1138`) becomes 0.5. With one gun instead of two, the squad's total damage output roughly halves, which matches the brief.

**Revised 2026-12-03 (playtest).** With one gun firing every 0.7 s and reloading every 7 rounds, squad damage fell from about 22 to about 3-4 per second, and the R09 infected felt like they had more health than before. Their health is unchanged; the user chose to give Giles a full pistol round per hit instead. `squadDamage` becomes 1.3, 1.0 and 0.8 for Story, Standard and Survival (was 0.6, 0.45 and 0.35, the same ratios), so on Standard each hit does 18, as Jay's pistol does. The kill-share guard still halves it. The `STANDARD` fallback becomes 1.0. Simulated on Standard, six seeds each: R09 ends in 12.4 s (15.5 s before), with the squad losing 4.3 health instead of 9.2; R11 in 33.2 s (36.9 s); R06 in 11.5 s (13.0 s), since Giles is mostly on his bypass there.

## Risks / Trade-offs

- **[Only half the firepower makes fights harder]** The R06 cover fight and the open fights lose the medic's shots. → Playtest R06 and R11 on Standard. If a fight stalls, adjust `squadDamage` in a follow-up rather than re-arming Okafor.
- **[Reload callouts every ~8.5 s in a long fight may grate]** → Giles has four lines (D7), and the no-repeat pick never plays the same one twice running.
- **[Scripted volleys change length]**
  - In R16 the first volley is 7 shots, which empties the magazine exactly. The next volley then waits for a 3.67 s reload, during which the finale has fewer muzzle flashes on the CCTV feed.
  - In R10 the 0.48 s ambush interval stretches to about 0.7 s.
  - → Review both in the browser. If the R16 stall feels wrong, start that scene with Giles's magazine full (a top-up at the scene's start), not a shorter reload.
- **[Fights stall with one gun]** → Playtest the R06 and R11 fights on Standard with the reduced firepower. Tune `squadDamage` in a follow-up if needed. (Done: D8, revised 2026-12-03.)
- **[A pose gate misses a path]** For example, a future sequence step sets `idle_pistol` on Okafor through a route other than `SquadMate`. → A content test rejects `scripted_fire` steps that name `okafor` and `npcAnim` pistol poses for `okafor`. A unit test drives every gate path.
- **[Concurrent edits]** `scripts/vo-takes.json` is already modified in the working tree by other work. → Remove only the two reload entries, and commit nothing else from that file.

## Open Questions

- None. Giles's extra reload lines are decided (D7: exactly two).
