# Proposal

## Why

Playtest feedback (2026-12-03): when infected attack Giles or Okafor, nothing shows. There is no flinch, no blood, no voice, and no sign of a wound. Legless infected that reach a squadmate's feet do no visible attack. The mate just loses health until he drops into the downed pose.

In code, an enemy hit on a mate only subtracts health:
- `squadEnemies.ts:113-117` throws away the attack kind and position.
- `SquadMate.hitT` is set (`squad.ts:922`) but never read.
- Squadmates cannot be grabbed: `squadTarget` has no `grab`, so the shove-off code at `squad.ts:801-810` can never run.
- A crawler's bite has no motion at all (`enemy.ts:716-717`).
- A crawler or dragger that reaches a mate clips through his feet. Bodies are separated only from Jay (`enemyDirector.ts` puts only player targets into separation), so nothing holds a crawler off a squadmate's legs. The user (2026-12-03): "For the ankle grabbing make the motion believable. I don't want it just clipping endlessly through his feet like it does now."

The squad is the player's company for the whole episode, and their danger has to read on screen.

## What Changes

**Hits read on the mate**
- Every enemy hit on a squadmate plays a directional flinch and a half step away from the blow.
- It throws blood at the contact point and plays a positional impact sound.
- The mate cries out in his own voice.
- Repeated hits leave him favouring the hurt side: a limp for leg wounds, a guarded arm for upper-body wounds.
- Being downed is a real collapse into the downed pose, not a snap.

**Wounds on the body**
- A claw hit leaves a three-streak claw mark on the mate's body where the claw landed. A bite leaves a bite mark.
- Up to six marks per character. A new one replaces the oldest.
- Marks darken as they dry and fade away over about 90 s.
- Marks clear on a load or checkpoint restore.
- Reduced gore draws them as dark scuffs with no red.

**Squadmates can be grabbed**
- A standing infected can grab a squadmate. Both bodies lock together and the mate struggles.
- The mate shoves it off after about 1 s. This revives the unused shove path.
- Giles, when armed and loaded, may then fire point blank at the staggered grabber.
- The mate calls for help.
- Jay can shoot the grabber off, as a teammate frees Jay today.
- Grabs on squadmates are rarer than on Jay, and only one squadmate is held at a time.

**Legless infected attack the legs**
- A crawler (one leg lost) with an arm free reaches for a squadmate's ankle, latches on and bites the calf.
- A dragger (both legs lost) claws at the shin and tries to pull the mate down to one knee.
- The mate stumbles, looks down, then stomps or kicks it off. Giles may instead fire down at it.
- Crawlers still only bite Jay, as today.

**The latch looks physical, not clipped**
- The latcher stops at reach distance from the mate's feet and never overlaps them.
- Its grabbing hand reaches to the mate's ankle or shin and stays on it while latched. Its head and torso stay outside his legs.
- The mate's held foot is pinned or tugged, never slid through.
- It reads as a sequence: reach, grip, pull-in, bite. The stomp breaks it with a visible release.
- The same no-clipping rule holds when a crawler or dragger closes on Jay or any other target.

**Squad damage taken scales with difficulty**
- A new difficulty value scales the damage squadmates take: less on Story, more on Survival.
- Standard is tuned so mates go down about as often as today, even with the new grabs.

**New voice and sound**
- VO lines, recorded with each mate's pinned Gemini voice: hurt grunts, "Get off me!", "It's on my leg!", "Jay, help!".
- ElevenLabs sound effects for the stomp, the shove and the ankle latch.
- The existing claw and bite hit sounds, played from the mate.

## Capabilities

### New Capabilities
- `squad-hit-reactions`: how a squadmate shows, voices and escapes an enemy attack. Covers:
  - hit flinch and step;
  - blood;
  - hurt barks;
  - wounded carriage;
  - collapse;
  - grapple and shove-off;
  - ankle latch and stomp;
  - being freed by Jay;
  - difficulty scaling of the damage he takes.
- `body-wounds`: marks an attack leaves on a character's body. Covers:
  - where a mark lands and what it looks like by attack kind;
  - six slots, the oldest replaced;
  - drying and fading;
  - reduced gore;
  - clearing on restore.

### Modified Capabilities
- `enemy-encounters`: adds requirements for enemies grabbing squadmates (one held at a time, rarer than Jay) and for crawlers and draggers latching onto a squadmate's leg. Existing requirements are unchanged; crawlers still never grab Jay.

## Impact

**Code**
- `src/ai/enemy.ts`: strike choice, grab, and a new latch state.
- `src/ai/enemyDirector.ts`: a grabber per target instead of one.
- `src/ai/enemyTargets.ts`: `squadTarget` gains grab and latch support.
- `src/ai/squadEnemies.ts`: hit pass-through, `shove`, and grabbing by target.
- `src/ai/squad.ts` and `src/ai/squadBrain.ts`: hurt, hitT, grapple, latch, stomp, wounded carriage and collapse.
- `src/actors/humanoid.ts` and `src/actors/animator.ts`: the hit reaction on a squad body, and the latcher's hand IK, head clamp and the held foot (D13).
- `src/actors/bodyMaterial.ts`: wound slots in the body shader.
- `src/actors/gore.ts`: reused, no new effects.
- `src/dialogue/barks.ts`: per-mate hurt reactions.
- `src/app/session.ts`: wiring and restore.
- `src/audio/sounds/player.ts` and a squad sound area.

**Data**
- `src/data/difficulty.json` and `src/data/types/difficulty.ts`: the new damage-taken value.
- `src/data/poses/squad.json`.
- `src/data/mocap-core.json`: the core library, 1.2 MB of its 2 MB limit today.
- `scripts/mocap.sources.json`.
- `src/data/episodes/ep01/dialogue/barks01.json` and `scripts/vo-takes.json`.
- New mp3s in `public/assets/vo/` and `public/assets/audio/`.
- `CREDITS.md`.

**Builds on** the uncommitted `squad-gun-discipline` (only Giles is armed; Okafor hangs back) and `infected-floor-mocap` (the crawl clip and the procedural drag).

**Not affected**
- Jay's own hit feedback.
- The blade creature.
- Scripted squad scenes, including R09 and R10: a scripted mate takes no hits, as today.
