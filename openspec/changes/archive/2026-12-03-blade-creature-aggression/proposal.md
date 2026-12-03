# Proposal

## Why

Playtesters say the creature that drops into R06 during the cover fight feels like a slow zombie. Several things combine to cause that:

- `r06_duct` names no variant, so it gets the shambler variant: 0.8 m/s, with a 1.5 m/s lurch every 5 to 8.5 s.
- At those speeds the blade creature's own charge gait barely engages.
- Its spasm and jaw-chatter layer is off, because a `look` spawn defaults to infection 0.

The encounter should be the moment Episode 1 turns frightening. The creature should be fast and twitchy: it should burst toward you, freeze, and strike. The same creature in the R09/R10 flood scene already plays well and must not change.

Playtest feedback on the first pass (2026-12-02):

- "It seemed scary until killing it was way too easy." At 90 health two pistol rounds take a limb, three limbs kill it, and every leg hit nearly stops it for 0.35 s, so a few quick shots end the fight. The R06 creature must be much tougher: it should take sustained fire, or several heavy hits, to put down. The fight must stay fair now that Giles is the only armed squadmate (squad-gun-discipline: about half his shots hit, a 7-round magazine, a 3.67 s reload), and the R06 door bypass, whose pressure is right, must keep its timing.
- "Its motions were stupid on how it dropped." Today it falls belly-first as a corpse and unfolds off the floor for about 2 s. Out of the vent it should fall, land on its knees, get up quickly and break straight into a run at Jay.

## What Changes

- A new enemy variant, `bladeHunter`, used only by the `r06_duct` spawn. It replaces the shambler's slow pursuit with this hunting pattern:
  - It weaves in toward its target with side-steps.
  - It freezes for 0.3 to 0.6 s.
  - It bursts at 3.5 to 4.5 m/s for 1 to 2 s.
  - It stops hard into a fast but visible windup, or lunges up to 2.5 m and finishes with an overhead blade strike.
  - Ordinary hits make it flinch, not stop. Only a heavy hit, a run of hits close together, or a lost limb staggers it, and then not again for a moment.
  - It keeps the original 90 health and per-part toughness (a 140-health version was playtested and judged too much), and light hits no longer stun-lock it.
  - Out of the vent it falls with its legs drawn up, lands on its knees, rises in well under a second and goes straight into a burst at Jay. This landing replaces the corpse fall and the unfold for the hunter only.
- An opt-in hunting motion style for the blade creature's body, set only by that variant:
  - spasms and twitches that keep going while it moves, and grow stronger for a while after a hit;
  - head snaps with overshoot that do not calm down while it moves;
  - hitch steps;
  - blades held raised while it hunts.

  Bodies without the style move exactly as they do today.
- The R06 spawn turns on the creature's infected jaw chatter and spasms (spawn `infection`), as `flood_elite` already has.
- Hunting shrieks on bursts and lunges, generated with ElevenLabs through `creatures:generate` and registered as creature sounds.
- The blade creature sandbox gets a toggle for the hunting style and buttons to trigger burst, freeze, lunge and hit, so the motion can be judged.
- Regression tests show that `flood_elite`, every other variant, and the blade motion without the style are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `blade-creature`:
  - "One creature in every appearance" lets the R06 fight add a hunting style over the shared body, stance and gait.
  - "Its strikes read as blade attacks" lets the R06 hunter's windup and reach differ, keeping a minimum readable windup.
  - New requirements cover the hunting style, the kneeling landing out of the vent, and hunting shrieks.
- `enemy-encounters`:
  - The escaped-creature scenario now gets the hunter's moves and attacks, not the shambler's.
  - New requirements cover the hunter variant's approach pattern, the lunge, flinching through hits, its toughness, and the rule that only R06 uses it.
  - "A spawn point can set its enemies' health": the R06 creature keeps 90 health at Standard.

## Impact

- Data:
  - `src/data/enemies.json` gains a new variant with optional `hunt` and `body` (damage profile) blocks.
  - `src/data/episodes/ep01/levels/slice01/rooms/R06.json` changes the `r06_duct` spawn's `variant`, `infection` and `hp`.
  - `src/data/creatures/blade/poses.json` gains a lunge coil, an overhead strike, a falling tuck, a kneeling landing and a rise pose, and a `blade_vent_land` sequence.
- AI:
  - `src/ai/enemyData.ts` gains the variant id and validator.
  - `src/ai/enemy.ts` gains the hunt states: stalk, freeze, burst and lunge, plus the flinch through hits.
  - `src/ai/enemyDirector.ts`: the spawn passes the style to the body.
- Motion:
  - `src/actors/blade/motion.ts` gains an optional style that is off by default.
  - `src/actors/humanoid.ts` and `src/actors/animator.ts` gain a style setter, an optional damage profile from the spec, and a named landing sequence in place of the get-up.
  - `src/actors/damage.ts` is unchanged; the hunter's profile is data.
- Audio:
  - `scripts/creatures-generate.ts` manifest.
  - `src/audio/sounds/creatures.ts`.
  - Enemy audio wiring in `src/ai/enemyGame.ts`.
  - `CREDITS.md` only if a downloaded clip is used.
- Sandbox: `sandbox/blade-creature.html` and its script, plus `docs/blade-creature.md`.
- Tests:
  - new tests next to `motion.ts`, `enemy.ts` and `enemyData.ts`;
  - a recorded trace that pins the default blade motion;
  - an R06 encounter simulation in `src/ai/enemySim.test.ts`;
  - a hunter fight simulation (Jay's pistol and ammo, Giles's 50% fire with his magazine and reload, each difficulty) that pins how long the fight lasts and that it stays winnable.
- No change for:
  - `flood_elite` (R09/R10);
  - the R11 hero tier;
  - the Lab B creature and the R08 kill creature (NPC-driven);
  - the other enemy variants.
