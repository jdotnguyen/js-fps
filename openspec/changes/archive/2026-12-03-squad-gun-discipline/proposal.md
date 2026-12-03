# Proposal

## Why

Episode 1 playtesting found Giles and Okafor "too accurate, shoot too fast, and never need to reload". The code backs this up.

- Most of the squad's fire in the set pieces comes from scripted bursts. They have no magazine, no reload and no miss.
- In autonomous combat, a shot that rolls a miss leaves no trace at all, so the player only ever sees hits.
- The autonomous reload is a silent 2.2 s freeze. Its "Reloading!" bark is often blocked.

The squad should feel like two frightened station crew, not a turret. Only one of them should be armed.

## What Changes

- **BREAKING (content):** Okafor is unarmed.
  - He never holds a pistol and never fires, in autonomous combat or in scripted bursts.
  - In a fight he hangs back behind Jay, watches the threat and calls it out. He keeps his revives.
  - Where a scene aims him at a creature, he takes a braced, watching stance and turns his light on it. His light becomes a lamp worn on the chest instead of a gun light.
- Giles is the only armed squadmate. His pistol behaves like a real weapon:
  - He hits about half his shots on Standard. Misses visibly strike the surroundings.
  - He fires roughly every 0.7 s instead of every 0.33 s.
  - His magazine holds 7 rounds.
  - His reload takes as long as Jay's own pistol reload (3.67 s, the length of the pistol's reload animation). The value comes from one shared definition, not a second copy of the number.
- Every Giles reload can be seen and heard:
  - a reload arm motion;
  - Jay's magazine-out, magazine-in and slide sounds, played from Giles's position and timed like Jay's reload;
  - his "Reloading!" callout on every reload.
- Scripted bursts draw from the same magazine as autonomous fire. A long scripted volley therefore pauses for a reload partway through, and no scripted burst fires faster than his normal rate.
- Okafor's two reload barks (`bark_reload_03`, `bark_reload_04`) are removed, together with their takes and audio files.
- Giles gets exactly two new "Reloading!"-type lines, recorded with the project's Gemini TTS pipeline in his pinned voice (`docs/voice-casting-standard.md`), so he has four reload barks. If the generation key is missing or the call fails, the lines go into the data without audio and the gap is reported.
- The Episode 1 sequences stop listing Okafor in `squad:scripted_fire` and stop posing him with a pistol. The scene's timing and story lines stay as they are.

## Capabilities

### New Capabilities
- `squad-sidearm`: Covers how the squad's one gun behaves:
  - who carries it;
  - accuracy per difficulty, fire rate and magazine size;
  - reload length, motion, sound and callout;
  - visible misses;
  - the magazine shared between autonomous and scripted fire;
  - what the unarmed squadmate does in a fight.

### Modified Capabilities
- `squad-scripted-combat`:
  - Okafor's weapon-mounted flashlight becomes a chest lamp.
  - Scripted bursts fire only from an armed squadmate, never faster than his normal rate, and use his magazine.
- `held-props`: Only Giles ever shows the pistol. The scenarios that had Okafor aiming or firing now use Giles.
- `in-world-audio`: The squad gunshot and squad brass scenarios that had Okafor firing now use Giles.

## Impact

- **Squad AI**
  - `src/ai/squadBrain.ts`: the `COMBAT` table gets a per-mate `armed` flag, a fire interval of 0.7 s, a magazine of 7 and a reload length taken from the shared pistol timing.
  - `src/ai/squad.ts`:
    - the fire step and the scripted burst step;
    - reload state and the reload motion;
    - Okafor's pose mapping;
    - the light moves to a chest lamp;
    - `squad:reloading` is emitted from scripted fire too.
- **Shared pistol timing:** a new small module (`src/game/pistolTiming.ts`) holds the reload length and cue times. `src/render/viewmodel/viewmodel.ts` `CUES.pistol` reads from it, and a test checks the length against `public/assets/models/weapons/pistol.glb`.
- **Presentation**
  - `src/app/squadShots.ts`: reload sounds and miss impacts.
  - `src/dialogue/barks.ts`: the reload callout rule.
  - `src/data/poses/squad.json`: the reload key poses.
- **Data**
  - `src/data/difficulty.json`: `squadAccuracy` becomes 0.6, 0.5 and 0.4 for Story, Standard and Survival.
  - `src/data/episodes/ep01/sequences/action_tunnel.json` and `action_climax.json`: drop Okafor from scripted fire and pistol poses.
  - `src/data/episodes/ep01/dialogue/barks01.json`, `scripts/vo-takes.json` and `public/assets/vo/bark_reload_03.mp3` / `_04.mp3`: remove Okafor's reload barks.
  - The same files gain Giles's two new reload barks (`bark_reload_05`, `bark_reload_06`) and their Gemini takes.
- **Tests:** `src/ai/squad.test.ts`, `src/ai/squadBrain.test.ts`, `src/dialogue/barks.test.ts`, `src/app/squadShots.test.ts`, `src/render/viewmodel/viewmodel.test.ts`, and a content test that no sequence arms Okafor.
- **Not affected:** the player's weapon behaviour, enemy AI and squad tasks such as bypasses and the biometric lock.
