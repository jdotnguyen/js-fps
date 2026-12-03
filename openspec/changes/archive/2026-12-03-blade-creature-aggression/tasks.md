# Tasks

Plan for this change: Opus at high effort. It touches AI and animation, and two specs set hard limits.

## 1. Pin what must not change (before any code edit)

- [x] 1.1 Write `src/actors/blade/motionGolden.test.ts`. It runs the D9 input trace through `BladeMotion`:
  - prowl 1.35 m/s;
  - charge at 3.2 and 7.2 m/s;
  - a 90° turn in place;
  - a stop;
  - windup L and R, then a slash;
  - a grab;
  - scream tremor;
  - a locked pry.

  Record every joint add and output to `src/actors/blade/motionGolden.fixture.json`. Verify that `npm test -- src/actors/blade/motionGolden.test.ts` passes on the untouched `motion.ts`.
- [x] 1.2 Add deep-equal snapshot tests for `CAST.flood_elite`, `CAST.lab_creature`, and the `shambler`, `hero`, `playDead` and `rusher` rows of `src/data/enemies.json`, next to `castLooks` and `enemyData`. Verify they pass before the change.
- [x] 1.3 Find the hit-reaction path that sets `body.staggered` for an ordinary weapon hit (`Humanoid.applyHit` and the director). Note the call sites in a comment on design D7 in this change's `design.md`. Done when the note names the file and line that the flinch cap will hook.

## 2. Variant data and validation

- [x] 2.1 Add `bladeHunter` to `ENEMY_VARIANT_IDS` and to the table validator in `src/ai/enemyData.ts`, with an optional `hunt` block (weave, freeze, burst, hitch, lunge, flinch, landing, style) validated with ranges. Verify that an `enemyData` test accepts the D2 row, rejects a `hunt` with min > max, and that the other rows still validate unchanged (1.2 stays green).
- [x] 2.2 Add the D2 `bladeHunter` row (with its `hunt` and `body` blocks) to `src/data/enemies.json`, and validate the optional `body` block (`partHp` and `taken` per region in 0..5, `poise` 0..100000). Verify with `npm test -- src/ai/enemyData.test.ts` and `npm run typecheck`.
- [x] 2.3 Set `"variant": "bladeHunter"`, `"infection": 2` and `"hp": 140` on `r06_duct` (design D10) in `src/data/episodes/ep01/levels/slice01/rooms/R06.json`. Add a `readLevel` test asserting that only `r06_duct` names `bladeHunter` in Episode 1. Update the R06 spawn assertion in `src/world/labWing.test.ts` to the new health. Verify with those tests and with `src/ai/spawner.test.ts`.
- [x] 2.4 Toughness (design D10). Add an optional `damageProfile` to `HumanoidSpec`, used by `Humanoid` in place of `DEFAULT_PROFILE` (the hero keeps `HERO_PROFILE`), and have `EnemyDirector.spawn` pass the variant's `body` block. Add tests: a Standard hunter dies on the 21st torso pistol hit; its head and each limb hold two pistol hits and come off on the third; Story, Standard and Survival give 105, 140 and 175 health; a hunter leg hit does not set `body.staggered`; a shambler, rusher, play-dead and hero take the same damage and stagger as before.

## 3. Hunting motion style (BladeMotion, off by default)

- [x] 3.1 Add `BladeHuntStyle` and an optional `style` (default `null`) to `BladeMotion`, with its own `Rng` fork `blade-motion-hunt:<seed>`. Implement:
  - spasms through an underdamped spring;
  - full-strength head snaps while moving;
  - `onHit()` boost and decay;
  - hitch jolt;
  - a blade-raise floor on the attack charge;
  - `settleRate` as the minimum settle rate;
  - a per-joint limit of 25° per frame on the added terms.

  Verify that the 1.1 golden test still passes unchanged.
- [x] 3.2 Add style tests in `src/actors/blade/motion.test.ts`:
  - at least two twitches of 10° or more during a 4 m, 4 m/s run;
  - no joint delta above 30° per frame at 60 fps;
  - planted feet slide under 10 cm and stay within 3 cm of the floor;
  - the hit boost raises the twitch rate for about 1.5 s;
  - a stop from 4 m/s settles within 0.35 s with both feet planted.

  Verify with `npm test -- src/actors/blade/`.
- [x] 3.3 Pass the style through `Humanoid` and the animator (a setter that `BladeMotion` reads, and `BladeLayer.bump` on hit boosts). Add a test that a `flood_elite` NPC body and a hero-tier body have `style === null`. Verify with `npm test -- src/actors/`.
- [x] 3.4 Add the `blade_lunge_coil` and `blade_attack_overhead` poses to `src/data/creatures/blade/poses.json`, plus pose-map names `lunge_coil` and `attack_overhead` in `creature.json`. Verify that both poses pass `src/actors/blade/shoulders.test.ts` (the arm envelope) and the pose-load validation.
- [x] 3.5 The kneeling landing (design D6). Add `blade_drop_fall`, `blade_land_knees` and `blade_land_rise` poses and a `blade_vent_land` sequence (knees, rise, stance; about 0.7 s) to `src/data/creatures/blade/poses.json`. Let `Humanoid.getUp(sequence?)` play a named sequence in place of `getUp` (default unchanged), and let a drop start in a named falling pose. Verify: the three poses pass `shoulders.test.ts` and pose-load validation; a hunter body playing `blade_vent_land` is standing within 1.0 s, no skin point goes more than 3 cm under the floor, both knees are within 12 cm of the floor at the end of the first step; a plain `getUp()` keeps its old duration.
- [x] 3.6 Update `docs/blade-creature.md` with the hunting style, its tunables, the landing sequence and the body profile, and that only the `bladeHunter` variant sets them. Verify that the doc names each D2 `style` field.

## 4. Hunt AI

- [x] 4.1 In `src/ai/enemy.ts`, add the hunt sub-states inside `chase` for variants with `hunt`: stalk with a weave checked against collision, freeze, burst and hitch. Replace the lurch for this variant only, and scale cadence by `host.lurchScale`. Add tests in `src/ai/enemy.test.ts` (or `enemySim.test.ts`):
  - from 10 m the hunter runs at 3.5 m/s or faster for at least 1 s within 3 s;
  - a freeze holds within 5 cm for 0.3–0.6 s;
  - the weave in a narrow corridor never leaves the walkable area;
  - a shambler's chase is unchanged.
- [x] 4.2 Add the hard stop into the existing windup, with the windup at 0.45 s or more on every difficulty. Add a test that checks the windup duration on Story, Standard and Survival.
- [x] 4.3 Add the lunge: coil of 0.35 s or more, heading fixed when it coils, at most 2.5 m in at most 0.5 s, an overhead strike tested once at the landing point against `hitRadius` and the vertical-reach rule, then recover. Add tests:
  - a still target 2 m away is hit within 0.9 s;
  - a target that sidesteps 1.5 m during the coil is missed;
  - no lunge starts with the target more than 1.2 m above or below.
- [x] 4.4 Add the light-hit flinch cap of 0.2 s or less without leaving the hunt (design D7). Hits within `flinch.window` that add up to `heavyDamage`, a heavy hit, a severed limb and a grab break still stagger it, then no new stagger for `staggerCooldown`. Only a stagger cancels the windup. Add tests for a pistol hit mid-burst, a hit at or above `heavyDamage`, a magazine of pistol hits at 0.24 s (at most one stagger per 2 s), and a single pistol hit during the windup (the swipe still lands).
- [x] 4.5 Make the hunter's drop fall in `blade_drop_fall`, land into `blade_vent_land`, and go straight into a burst at its target without an alert delay or freeze (design D6). Verify with an `enemySim` test that the R06 drop is standing within 1.0 s of `enemy:landed` and running at 3.5 m/s or more within 0.5 s after. A shambler or `lab_creature` drop still falls as `corpseProne` and unfolds. The existing drop and stuck-removal tests must stay green.
- [x] 4.6 Simulate the R06 cover fight with the squad at Standard and check that `r06_cover` clears. Also check that the existing R06/R11 "fights stay winnable" simulation passes. Add the D10 toughness simulation: Jay's pistol (fire rate, 12-round magazine, reload, a miss rate, the rounds he carries into R06), Giles per squad-gun-discipline (firing once his 20 s bypass is done or paused), on Story, Standard and Survival over several seeds. Check that the creature dies within Jay's ammo, that it lasts longer than the 90-health creature, and that a Jay who sidesteps windups and coils survives. Record the tuned numbers in `design.md` D10. Verify with `npm test -- src/ai/enemySim.test.ts`.

## 5. Shrieks

- [x] 5.1 Add `blade-shriek-burst-1..3` and `blade-shriek-lunge-1..2` prompts to the `scripts/creatures-generate.ts` manifest. Generate them with `npm run creatures:generate -- --id <id>` (`ELEVENLABS_API_KEY` in `.env`) into `public/assets/audio/creatures/`, and loudness-match them to the existing creature one-shots per `docs/audio-assets.md`. Verify that the files exist and are listed by `--list`.
- [x] 5.2 Register the samples in `src/audio/sounds/creatures.ts`. Emit `enemy:hunt { phase: 'burst' | 'lunge' }` from the hunter, and play a random take at the enemy's position in `src/ai/enemyGame.ts`, at most once every 2.5 s per enemy (a coil always shrieks: design D8). Add a test that two bursts 1.5 s apart play one shriek, and that the lunge shriek plays before take-off. Verify with the test and with the audio-assets checks in `docs/audio-assets.md` §4.

## 6. Sandbox review

- [x] 6.1 Extend `sandbox/blade-creature.html` and its script with:
  - a "hunting style" toggle;
  - buttons for `burst`, `freeze`, `lunge`, `hit` and `land` (the vent landing sequence);
  - console hooks (`window.blade.hunt(on)`, `burst()`, `lunge()`, `hit()`, `land()`).

  Keep the existing controls. Document the additions in `docs/blade-creature.md`. Verify that the page loads with no console errors on your own dev server (`npx vite --port 5200`, with the Vite WebSocket stubbed, per AGENTS.md).
- [x] 6.2 Review in the sandbox at 0.25x and 1x:
  - twitches overshoot and settle;
  - no skin tears at the shoulders;
  - feet hold during hitches and the hard stop;
  - the lunge coil reads as a warning;
  - the vent landing: legs drawn up in the fall, both knees down, a quick rise with no floor clipping;
  - the 2.15 m size with the style off looks the same as before.

  Tune the D2 numbers in `enemies.json` and record the final values in `design.md`. Capture `window.blade.sheet()` contact sheets into `previews/` for the record. Stop the dev server and close the tab when done.

## 7. Browser playtest (integration)

- [ ] 7.1 Run `npm run playtest:serve` in the background and open `?slot=scratch&debug&jump=r06`. Play the cover fight on Standard. Check:
  - the drop: a tucked fall, a landing on both knees and a quick rise straight into a run;
  - it takes sustained fire to kill, light hits only flinch it, and Jay has ammo left;
  - weaving, freezes, bursts, hitches and constant twitching;
  - shrieks on bursts and lunges;
  - a sidestep beats the lunge;
  - pistol hits don't stop it, while the shotgun and severed legs do;
  - the fight clears and `cover_me` continues.

  Repeat on Story and Survival. Record a short clip for the PR.
- [ ] 7.2 In the same served build, play `?slot=scratch&jump=r10_flood` through the flood cutscene, the charge and the pry. Then play `?jump=r11` and confirm the climax creature. Both must look and time as before; compare against a build from `foundation` before this change. Stop the server with `npm run playtest:serve -- stop <port>` and close the browser.
- [ ] 7.3 Run `npm run typecheck` and `npm test` (default concurrency). Both must pass.

## Workflow follow-up

- Sync the delta specs to `openspec/specs/blade-creature` and `openspec/specs/enemy-encounters`, then archive the change once reviewed.
