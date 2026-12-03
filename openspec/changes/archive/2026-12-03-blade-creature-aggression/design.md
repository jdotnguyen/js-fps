# Design

## Context

See proposal.md, "Why", for the motivation. This is how the creature works today.

**One body, five scenes.** The blade creature is a humanoid body (necromorph model, `rig: "blade"`) whose motion layer is `BladeMotion` (`src/actors/blade/motion.ts`). The animator calls that layer every frame through `animator.creature` (`src/actors/animator.ts:835-861`). The same body appears in five places:

| Appearance | Look | Driven by |
|---|---|---|
| Lab B burst | `lab_creature` | Scene |
| R06 cover fight | `lab_creature` | Enemy AI, spawn `r06_duct` |
| R08 kill | `lab_creature` | NPC kill |
| R09/R10 | `flood_elite` | Sequences (the NPC `r09_flood_shambler`) |
| R11 | Hero tier | Hero AI |

**What `r06_duct` gets today.** The spawn (`R06.json:391-404`) sets `look`, `hp: 90` and `start: "drop"`, but no `variant`. `variantOf` therefore gives it `shambler` (`src/ai/spawner.ts:64-66`). The shambler's numbers (`src/data/enemies.json:2-10`) are a 0.8 m/s walk, a `[1.5, 0.65, 5, 8.5]` lurch and a 0.8 s windup.

**How pursuit works.** Chase sets `body.speedScale = walk / ENEMY_WALK_SPEED`, adds lurch bursts, and sets `body.charge` within 2.6 m (`src/ai/enemy.ts:403-414`).

**Why the charge gait never engages.** BladeMotion's charge comes in over 1.9 to 2.8 m/s (`motion.ts:313`, the `smooth(1.9, 2.8, v)` term), so at shambler speeds it is never reached.

**Why the twitch layer is off.** A `look` spawn takes `infection: opts.infection ?? 0` (`src/ai/enemyDirector.ts:219`). The creature branch of `updateInfected` scales jaw chatter and spasms by `infect` (`animator.ts:1958-1974`), so with infection 0 that layer does nothing. `flood_elite` sets `infection: 2` (`src/actors/castLooks.ts:223-230`), which is why the R09 creature reads as more alive.

**Existing timings.**
- Idle head snaps fire every 0.6 to 2.4 s and are damped to 40% while moving (`motion.ts:522-536`).
- Settling from a stop runs at `max(1.4, v / stride)` cycles a second (`motion.ts:319`).
- Getting up plays the `getUp` sequence, about 2 s of `blade_unfold_*` poses through the creature's pose map (`humanoid.ts:788-794`, `creature.json` `poseMap`).

**Constraints.**
- The R09/R10 flood scene is signed off and must not change.
- The blade-creature spec's motion limits still hold:
  - no human motion;
  - planted feet within 3 cm of the floor and sliding under 10 cm;
  - no joint snapping more than 30° in one frame at 60 fps;
  - at least one settling step;
  - the arm envelope in `docs/blade-creature.md`.

## Goals / Non-Goals

**Goals:**
- Turn the motion vocabulary into tunable data on one variant, used only by `r06_duct`:
  - burst charges;
  - stutter rhythm;
  - constant spasms;
  - a weaving approach with freeze-then-dash;
  - hunched posture with the blades raised;
  - a lunge into an overhead strike;
  - a kneeling landing out of the vent and a fast rise into a run;
  - flinching through hits;
  - much more toughness than the 90-health creature (playtest: "killing it was way too easy");
  - shrieks.
- Prove that every other appearance of the creature, and every other variant, is unchanged.
- Keep the fight fair: every blow is shown before it lands and can be dodged.

**Non-Goals:**
- Changing the R09/R10 flood creature, the R11 hero tier, the Lab B burst or the R08 kill.
- Changing the creature's model, rig or skin.
- Changing the creature's crawl or drag after it loses its legs. They stay as they are.
- New pathfinding. The weave offsets the existing route follow.
- Changing the creature's appearance or proportions.

## Decisions

### D1. A new variant, `bladeHunter`, carries the behaviour, and only `r06_duct` uses it

The behaviour lives in `enemies.json` as a variant with optional `hunt` and `body` blocks. `r06_duct` names it (`"variant": "bladeHunter"`), sets `"infection": 2`, and raises its `hp` from 90 to 140 (D10).

Alternatives considered:
- **Put it on the `lab_creature` look, or on the creature's profile (`creature.json`).** Rejected. The Lab B burst and the R08 kill share that look, and every appearance shares the profile, so the change would leak into scenes the user wants left alone.
- **Retune `shambler`.** Rejected. Every crowd shambler in Episode 1 uses it.

The variant id goes into `ENEMY_VARIANT_IDS` and the table validator (`src/ai/enemyData.ts:8,48-49`). The `hunt` and `body` blocks are optional in the shared variant shape, so the other variants validate unchanged.

### D2. The tunables

A proposed starting point, to be tuned in the sandbox and the R06 playtest:

```jsonc
"bladeHunter": {
  "baseHp": 140, "walk": 1.8, "lurch": [1.8, 0, 99, 99],     // no shambler lurch; the hunt replaces it
  "body": { "partHp": { "head": 0.35, "torso": 1.3 }, "poise": 10000 },  // D10: tougher head and torso; hits never stagger the body by themselves
  "attack": { "range": 1.5, "windup": 0.5, "recover": 0.45, "cooldown": 0.8,
              "damage": 15, "biteDamage": 10, "grabChance": 0.15, "grabDps": 8 },
  "stagger": 0.35, "alertDelay": [0.05, 0.15], "wanderRadius": 3,
  "hunt": {
    "weave":  { "amplitude": 1.1, "period": [0.5, 0.9], "minDist": 3.0 },
    "freeze": { "chance": 0.55, "seconds": [0.3, 0.6] },
    "burst":  { "speed": [3.5, 4.5], "seconds": [1.3, 2.0], "interval": [1.6, 3.2], "minDist": 2.6, "maxDist": 12 },
    "hitch":  { "chance": 0.25, "seconds": [0.06, 0.12], "speedMul": 0.35 },
    "lunge":  { "minDist": 1.6, "maxDist": 2.5, "coil": 0.38, "flight": 0.42, "chance": 0.5,
                "cooldown": [3.5, 6.0], "damage": 22, "hitRadius": 1.1 },
    "flinch": { "seconds": 0.18, "speedMul": 0.6, "heavyDamage": 40, "window": 0.4, "staggerCooldown": 2.0 },
    "landing": { "fall": "blade_drop_fall", "sequence": "blade_vent_land" },

    "style":  { "spasmInterval": [0.25, 0.8], "spasmDeg": [10, 22], "snapInterval": [0.25, 0.9],
                "snapScale": 1.5, "overshoot": 0.35, "hitBoost": 1.0, "hitDecay": 1.5,
                "bladeRaise": 0.45, "settleRate": 3.0, "hitchJolt": 8 }
  }
}
```

Difficulty works through the existing `enemyLurchInterval` multiplier (`difficulty.json`):
- The multiplier scales the hunt's cadence: the burst `interval` and the lunge `cooldown`. Story gets fewer bursts and Survival gets more.
- Speeds, windups and the lunge coil are not scaled. The minimum warning time is a fairness promise and stays the same on every difficulty.
- `enemyHp` still applies to the spawn's `hp`, now 140: 105 on Story, 140 on Standard, 175 on Survival (D10).

### D3. The hunt is a layer of sub-states inside `chase`, so the other states keep working

The existing states keep working unchanged: alerted, search, windup, strike, recover, grab, stagger and dead. Inside `chase` the hunter runs a small sub-state machine. The shambler's lurch and its `walk` pursuit are not used for this variant.

```
             +---------- target lost ----------> search (existing)
             |
  +-------+  dist>minDist, timer  +-------+ chance  +--------+  timer  +-------+
  | stalk | --------------------> |freeze | ------> | burst  | ------> | stalk |
  | weave |  <------------------  |0.3-.6s| -skip-> |3.5-4.5 |         +-------+
  +---+---+                       +-------+         +---+----+
      |  in lunge band & ready                          | in reach   | in lunge band
      v                                                 v            v
  +-------+  coil 0.38 s   +--------+   flight 0.42 s  +-------------------+
  | coil  | -------------> | lunge  | ---------------> | strike (overhead) | -> recover
  +-------+  (telegraph,   +--------+   heading fixed  +-------------------+
             shriek)                     at launch
      in reach (not lunging) -> hard stop -> windup (existing, 0.5 s) -> strike -> recover
```

- **stalk.** The creature follows its route at `walk` speed. Beyond `weave.minDist` it adds a sideways offset that alternates sides every `period` seconds, with amplitude `amplitude`, to the steering goal. Each offset point is checked against the level's collision first; if blocked, it flips to the other side, and if that is blocked too it uses zero. Stalking with `charge` held at `style.bladeRaise` keeps the blades up.
- **hitch.** While stalking (a burst is a clean sprint), each footfall may start a hitch with probability `hitch.chance`. For `hitch.seconds`, ground speed drops to `speedMul`. Planted feet are pinned to the body's movement (`motion.ts:409-437`), so a hitch cannot slide a foot.
- **freeze.** When the burst timer runs out, the creature freezes with probability `freeze.chance`. It stops, faces the target and twitches. Then it bursts.
- **burst.** Within `burst.minDist..maxDist` it runs at a random speed from `burst.speed` for `burst.seconds`, or until the target is in reach or in the lunge band. At 3.5 m/s and above, BladeMotion is fully in its charge gait, which spec scenarios at 3.2 and 7.2 m/s already cover.
- **hard stop.** On reaching attack range during a burst it stops sharply (the steer's high `accel`) and goes into the existing windup. The style's `settleRate` raises BladeMotion's minimum settle rate, so the required settling step takes about 0.25 s, not about 0.6 s.
- **lunge (D4).** In the lunge band with the cooldown ready, and with probability `lunge.chance`, it lunges.

### D4. The lunge is a coil, a committed leap and an overhead strike, adapted from the Stalker's

- **coil.** For `coil` seconds (0.38) the creature crouches into a new `blade_lunge_coil` pose with both blades drawn up and back. A shriek plays as it starts. This is the warning.
- **flight.** The heading and landing point are fixed when the creature begins its coil (aimed a blade's reach, 0.6 m, short of where its target stood), so a sidestep during the coil carries Jay out of the blow. It travels up to `maxDist` (2.5 m) in `flight` seconds (0.42 s), which is about 6 m/s, through the charge gait. The upper body blends into a new `blade_attack_overhead` pose.
- **landing.** The blow is tested once, at the landing point. Jay is hit for `lunge.damage` only if he is within `hitRadius` of that point and passes the existing vertical-reach rule (enemy-encounters). Because the leap does not home in, a sidestep during the coil or the flight avoids the blow.
- **recover.** It then goes into the existing recover state.

This adapts the Stalker's lunge from the `stalker-motion-and-kills` change, which covers up to 2.5 m in at most 0.5 s and ends in a blow at a point. It does not reuse `HybridGait`, which belongs to the creature-rig creatures. The new poses go in `src/data/creatures/blade/poses.json` and are reached through new pose-map names (`lunge_coil`, `attack_overhead`). Only the hunter asks for those names, so the other appearances never play them. Both poses must stay inside the arm envelope; `shoulders.test.ts` checks it.

Alternatives considered:
- **A homing lunge.** Rejected: it can't be dodged and feels unfair.
- **A teleport-style dash.** Rejected: the blade-creature spec forbids moving instantly.

### D5. The hunting style is an optional input to BladeMotion; without it, nothing changes

`BladeMotion` gains a `style: BladeHuntStyle | null` that defaults to `null`. Humanoid passes it on when the enemy that owns the body has `hunt.style`. Every new term is multiplied by a weight that is 0 when the style is `null`, and runs on its own `Rng` fork (`blade-motion-hunt:<seed>`). That way the draws of the existing `rng` (head-snap timing, `motion.ts:522-529`) happen in the same order as before. With the style set:

- **Spasms.** Every `spasmInterval` seconds, a twitch of `spasmDeg` hits a randomly chosen joint group: shoulder hike, blade-arm forearm flex, chest twist, or a head jerk. It snaps in through an underdamped spring with damping ratio `overshoot` and settles in about 0.15 s. The spasms keep going at full strength while moving. This is unlike today's idle head snaps, which use `calm = 0.4 + 0.6 * still`.
- **Head snaps.** They fire every `snapInterval` seconds at `snapScale` times the angles and through the same spring. Moving does not damp them.
- **Hit boost.** `onHit()` adds `hitBoost` to a level that decays over `hitDecay` seconds. That level multiplies spasm rate and size. It also feeds `BladeLayer.bump`, so the belly arms jolt.
- **Hitch jolt.** On a hitch, the trunk pitches by `hitchJolt` degrees through the spring.
- **Joint snap limit.** Each frame's added rotation from these terms is limited to 25° per joint at 60 fps. That keeps the spec's 30°-per-frame rule.

In addition, the infected creature-branch spasms and jaw chatter (`animator.ts:1958-1974`) come on because the spawn sets `infection: 2`.

Alternative considered: a new pose set, or retuning the `BODY` table. Rejected, because both are shared by every appearance.

### D6. A kneeling landing out of the vent, then straight into a run (replaces the quick unfold)

Playtest: the belly-first corpse fall and the 2 s unfold "looked stupid". For the hunter only:

- **Falling.** The drop starts in a new `blade_drop_fall` pose instead of `corpseProne`: trunk upright, legs drawn up under it, blades raised. The fall itself (gravity from the vent point, one `enemy:landed`) is unchanged.
- **Landing.** On touchdown the body plays a new `blade_vent_land` sequence from `src/data/creatures/blade/poses.json`:
  1. `blade_land_knees`: both knees on the deck, trunk pitched forward over them, blades spread for balance (fast blend, short hold: the impact);
  2. `blade_land_rise`: one foot planted ahead, coming up through a lunge;
  3. `blade_stance`.

  It lasts about 0.7 s in all. The variant names the sequence (`hunt.landing.sequence`), and `Humanoid.getUp(sequence?)` plays it in place of `getUp`. Every other caller passes nothing and keeps the `getUp` unfold at its old pace.
- **Into the run.** On standing, the hunter skips its alert delay and its first freeze and starts a burst at Jay at once.

The earlier plan, a `rate` on `playSequence` that sped up the same unfold, is dropped: a faster unfold off the floor is still the motion the user disliked.

### D7. Flinch, not stagger

For the hunter, a hit below `flinch.heavyDamage` plays a body flinch capped at `flinch.seconds`. It does not leave `chase`, `burst` or `stalk`, and it adds the style's hit boost.

- **How a light hit is kept from staggering.** Today an ordinary hit staggers the body in `Humanoid.applyHit` (`src/actors/humanoid.ts:1198-1211`): with `DEFAULT_PROFILE`'s `poise: 0`, every leg hit sets `staggerTimer = STAGGER_TIME` (0.35 s), which `Humanoid.steer` turns into a 0.3x speed (`humanoid.ts:935`), and which `Enemy.canStartAttack` (`src/ai/enemy.ts:634`) and the windup check (`enemy.ts:437`) read as `body.staggered`. The director's `applyHit` (`src/ai/enemyDirector.ts:427-431`) then calls `Enemy.onDamaged` and staggers on a new lost limb. The hunter's `body.poise` (D10) makes `applyHit` never stagger on its own, and the flinch hooks into `Enemy.onDamaged`.
- **Heavy hits.** `onDamaged` sums the damage of hits that land within `flinch.window` (0.4 s) of each other. When that reaches `heavyDamage` (40), or a limb is lost, or the grab-break rule (`enemy.ts:293-302`) fires, it staggers with the variant's `stagger` (0.35 s), then ignores the window for `staggerCooldown` (2 s). Sustained pistol fire (18 a round, one every 0.24 s at best) therefore staggers it at most once every 2 s instead of stun-locking it. A shotgun blast of 3 or more pellets still staggers it through `playerShot` (`enemyDirector.ts:450-454`).
- **The windup.** Only a stagger cancels the windup now. A light hit during the windup does not (playtest: too easy), but the windup still never starts during a stagger.
- Losing its legs still sends it to crawl or drag.

### D8. Shrieks

- Two sets are generated with ElevenLabs, following `docs/audio-assets.md`:
  - `blade-shriek-burst-1..3`: short, rising, wet;
  - `blade-shriek-lunge-1..2`: a sharp scream for the coil.
- Each is added as an entry in the `scripts/creatures-generate.ts` manifest, written to `public/assets/audio/creatures/`, and registered in `src/audio/sounds/creatures.ts`.
- The enemy emits `enemy:hunt { id, phase: 'burst' | 'lunge', x, y, z }`. The creature audio wiring in `src/ai/enemyGame.ts` plays a random take at that position (`src/ai/huntShrieks.ts`). A burst shrieks at most once every 2.5 s after the same enemy's last shriek; a coil always shrieks, since it is the lunge warning and a lunge often follows a burst within 2.5 s. Until a take has loaded, the Stalker's snarl (burst) or coil chitter (lunge) stands in.
- **Generated takes (2026-12-02).** `eleven_text_to_sound_v2`, mono 44.1 kHz MP3: burst 1.1 s, lunge 0.95 s, leading silence trimmed. Generated at peak -5 dB, then raised to a mean of -14.5 to -17 dB (peaks -1.4 to -5.7 dB) beside the Stalker's snarls (mean -14.3 dB).
- The doc's licence order (CC0 first) is satisfied by the user's explicit choice of ElevenLabs. Nothing downloaded means nothing to credit.

### D9. Proving the R09/R10 creature is unchanged

Tests that must pass before and after:
1. **A golden trace of BladeMotion without the style.** It is recorded before any change to `motion.ts`. The same inputs run through it:
   - prowl at 1.35 m/s;
   - charge at 3.2 and 7.2 m/s;
   - a 90° turn on the spot;
   - a stop;
   - windup L and R, then a slash;
   - a grab;
   - scream tremor;
   - a locked pry.

   The test checks that every joint add and every output (`contacts`, `footfall`, bob) matches to 1e-9. This covers `flood_elite`'s charge, the R10 pry, and the R11 hero.
2. **Deep-equal snapshots** of `CAST.flood_elite`, `CAST.lab_creature`, and the `shambler`, `hero`, `playDead` and `rusher` rows of `enemies.json`.
3. **A sequence-driven `flood_elite` NPC** has `animator.creature.style === null`, and a plain `getUp()` still plays the `getUp` unfold at its old length. A shambler or `lab_creature` drop still falls as `corpseProne` and unfolds. A body without `damageProfile` keeps `DEFAULT_PROFILE` (or `HERO_PROFILE` for the hero).
4. **A level check through `readLevel`:** in Episode 1, only `r06_duct` uses `bladeHunter`.
5. **The existing tests stay green:** `src/actors/blade/` motion and contact tests, `src/ai/enemySim.test.ts` (R06 drop and stuck removal), and the flood sequence tests.

### D10. Toughness (playtest: "killing it was way too easy")

At 90 health the creature's limbs have 27 to 32 health each, so two pistol rounds sever one and about six hits kill it through three limbs. Its torso pool (180 at half damage) needs 20 hits. Every leg hit also nearly stopped it. For the hunter:

- **Superseded 2026-12-03 by playtest (user): health is back to the original 90, with the default per-part toughness (no `partHp` override); the fight is tense enough with only Giles armed. Flinch and stagger rules stay.** Was: **Health 140 at Standard** (`r06_duct` `hp`; the variant's `baseHp` matches). Difficulty scales it as before: 105 on Story, 175 on Survival.
- **Its body profile** (`body` in the variant row): `partHp.head` 0.35 and `partHp.torso` 1.3. At Standard the head has 49, the arms 42 and the legs 49 health, so every limb and the head hold two pistol rounds and come off on the third (the 90-health creature lost its head and limbs to one or two); the torso pool is 182, 21 rounds at half damage. `poise` 10000 so hits never stagger the body by themselves (D7).
- The body profile goes to the body through a new optional `HumanoidSpec.damageProfile`; without it a body uses `DEFAULT_PROFILE` or `HERO_PROFILE` exactly as today.
- **Fairness.** Jay starts R06 with 48 pistol rounds on Standard, plus the R05 box. A simulated fight (`src/ai/enemySim.test.ts`) fires Jay's pistol at random points of the drawn skin at his fire rate with a miss rate, and Giles's pistol per squad-gun-discipline (about one shot in two hits, 0.7 s apart, 18 x `squadDamage` a hit, 7-round magazine, 3.67 s reload, firing only once his 20 s bypass is done or paused by the creature near him). On every difficulty and seed the creature must die within Jay's ammo, the fight must last longer than the 90-health creature's, and a Jay who sidesteps windups and coils must survive.
- **The bypass is untouched.** The 20 s `bypass` task and the `cover_me` timing do not change. The fight ends, as before, when `r06_cover` clears.

**Tuning record (simulation, 2026-12-02).** The first proposal, 200 health with `partHp.torso` 1.1, ran Jay's Standard ammo down to its last rounds (32 to 48 of 60) and left Survival fights unwinnable within ammo on most seeds, so health came down to 140 and the toughness moved into the head and the torso pool and the stun-lock removal. With `src/ai/enemySim.test.ts` (`HUNTER_FIGHTS=print`), seeds a to f, Jay standing his ground:

| | Mean length | Jay's rounds | Jay's damage taken |
|---|---|---|---|
| The 90-health shambler it was (Standard) | 11 s | 12 to 29 | 0 to 75 |
| Hunter, Story | 11 s | 14 to 33 of 76 | 36 to 90 |
| Hunter, Standard | 19 s | 24 to 48 of 60 | 115 to 315 (he goes down unless he moves) |
| Hunter, Survival, sidestepping | 20 to 30 s, 4 of 6 within ammo | 30 to 44 of 44 | 0 |

A Jay who sidesteps windups and coils takes no damage on any difficulty. On Survival two seeds of six run Jay's 44 rounds dry before it dies (Giles keeps firing); that is the preset's scarce-supply promise, and the spec asks for most Survival fights, not all, to end within ammo. The playtest decides any further change. Headless bot playtest (2026-12-02, `?jump=r06`, Standard and Survival): the drop lands on its knees and bursts at Jay within about 0.7 s of standing; a bot that stands still and does not mash out of grabs goes down in 11 to 18 s, as the simulation predicts for a standing Jay. A human run on each difficulty is still owed (task 7.1).

## Risks / Trade-offs

- **[Risk] The weave or a burst pushes the creature into R06's props or walls, or around the corner Giles works at.** → Mitigation: each sideways offset is checked against collision before use, the route follow stays the base, and the existing 10 s unreachable rule still clears the group.
- **[Risk] Faster pursuit makes the cover fight too hard, or kills Jay before Giles's 20 s bypass ends.** → Mitigation: the windup stays at least 0.45 s, the lunge never homes in, and damage stays at the shambler's 15 for a swipe. An `enemySim` R06 run with the squad must clear `r06_cover` on Standard. The fight is also playtested on Story and Survival.
- **[Risk] The squad's hitscan finds a 4.5 m/s target too easy or too hard to hit.** → Mitigation: the hit rule is unchanged. The other squad-combat change tunes accuracy separately, and the simulation checks the fight still ends.
- **[Risk] Overshoot springs push joints past the shoulder skin envelope.** → Mitigation: added rotation is limited per joint, and `shoulders.test.ts` runs on the new poses and on the style's extreme values.
- **[Risk] A new optional input or `Rng` draw changes BladeMotion's default output in a subtle way.** → Mitigation: D9's golden trace is recorded before the change, and new randomness uses its own fork.
- **[Risk] A tougher creature drains Jay's ammo or outlasts the bypass pressure the user likes.** → Mitigation: D10's simulation checks every difficulty against Jay's ammo and with Giles's real fire rules; the bypass task and sequence are untouched; health scales with difficulty.
- **[Risk] The kneeling landing clips the floor or slides.** → Mitigation: the landing poses are reviewed in the sandbox and the lowest skin point is checked against the floor in a test.
- **[Trade-off] The R06 creature now moves differently from the Lab B creature it escaped from.** That is acceptable in the story, since it is hunting now, and it is limited to the fight.

## Migration Plan

This is a data and code change with no save impact. Saves taken mid-fight restore at `cp_cover_me`, which re-spawns the group. To roll back, remove `variant` and `infection` from `r06_duct` and set its `hp` back to 90; the creature goes back to being a shambler.

## Open Questions

- The final numbers in D2 are set in the sandbox and the playtest. The structure and the tests do not depend on them.
