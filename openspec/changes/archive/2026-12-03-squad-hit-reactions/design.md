# Design

## Context

See proposal.md (Why). Current state, verified:

**Enemy hits on squadmates**
- They go through `EnemyTarget.hurt(amount, from, kind, side)` (`enemy.ts:53`).
- `wireSquadToEnemies` replaces that with `hurt: (amount) => squad.damageMate(m.id, amount)` (`squadEnemies.ts:113-117`), so the attack kind, origin and side are lost.
- `SquadMate.hurt` (`squad.ts:920-935`) subtracts health and, at 0, snaps to `squad_downed` with a 0.25 s blend.
- `hitT` (`squad.ts:257`, set at `:922`, decayed at `:799`) is never read.

**Grabs**
- A grab needs `t.grab` and `host.grabber === null` (`enemy.ts:707`). That is one grabber for the whole director (`enemyDirector.ts:87`).
- `squadTarget` (`enemyTargets.ts:44-62`) has no `grab`, so a squadmate is never grabbed.
- The shove-off branch (`squad.ts:801-810`) needs `e.grabbing === this.id`, but `squadEnemySource` reports only `'player'` (`squadEnemies.ts:45-47`) and nothing supplies `enemies.shove`.
- A grab breaks at `GRAB_BREAK_DAMAGE` 30 (`enemy.ts:131`, applied at `:321-324`).

**Crawlers and draggers**
- They bite at `CRAWL_REACH` 1.0 m (`enemy.ts:123`, `:679-683`) and play no strike motion (`enemy.ts:716-717`).
- `enemy.test.ts:252` pins "crawlers never grab" Jay.

**Existing pieces to reuse**
- `Humanoid.applyCosmeticHit` (`humanoid.ts:1138-1163`): gore burst, chunks, `woundSpurt` on the struck bone, and `animator.kick` (`animator.ts:781`).
- `Humanoid.raycast` (`humanoid.ts:1097`).
- `GoreSystem.mode` is `'full'` or `'reduced'` (`gore.ts:13`, `:399`); reduced halves bursts and darkens blood (`gore.ts:865`).
- Body shader hooks in `src/actors/bodyMaterial.ts`, shared by procedural bodies and imported GLB surfaces (`hook()`, `:189`, used at `:229-245`):
  - `vBodyPos` is the bind-pose position (`:72`);
  - `uTear` places a wound in bind-pose body space (`humanoid.tearChest`, `:777-782`).
- Claw-mark atlas `public/assets/textures/fx/hit-marks.webp` (`render/post.ts:165`; cells in `render/hitMarks.ts:10-24`):
  - R cut, G wet, B height, A draw-on order;
  - swipe cells `[0..3,0]`, bite cells `[0..1,1]`.
- Jay's hit impact sounds `hitClaw` and `hitBite` (`audio/sounds/player.ts:30-31`).
- Jay's hurt-voice path in `BarkSystem.hurt` (`dialogue/barks.ts`, `HURT_GAP` 1 s, `HURT_DELAY` 0.09 s).
- The core mocap library holds Giles's and Okafor's clips. It is 1,200,161 bytes against its 2 MB limit (`scripts/bake-mocap.mjs:905`, `mocapPacks.test.ts:12`).

**Uncommitted changes this builds on**
- `squad-gun-discipline`: only Giles is armed (7-round magazine, `pistolTiming.ts` reload). Okafor keeps back in a braced stance.
- `infected-floor-mocap`: the `infected_crawl` clip from `133_02` and a repaired procedural drag.

## Goals / Non-Goals

**Goals**
- Every attack on a squadmate is seen, heard and voiced at the point it lands, and leaves a mark that fades.
- Legless infected and grabs make a mate visibly fight for himself.
- Standard-difficulty squad survival is no worse than today.

**Non-Goals**
- Jay's hit feedback, Jay's grab, and crawlers' attacks on Jay.
- Wound marks on enemies. They have gore and severing already; the shader supports any body, but only squadmates get marks here.
- Scripted squad scenes. A scripted mate takes no hits, as today (`squad.ts:921`), so R09 and R10 are untouched.
- The blade creature. It never grabs squadmates in this change (`bladeHunter` keeps its own attacks).
- Squadmates dying. Downed and revive rules stay as ADR-0004 and ADR-0011 set them.

## Decisions

### D1. The hit carries kind, origin and side to the squad
- `wireSquadToEnemies` passes `(amount, from, kind, side)` to `squad.damageMate(id, amount, blow)`, where `blow = { from, kind, side }`.
- `AttackKind` gains `'latch'` for leg holds.
- `SquadMate.hurt` applies difficulty scaling (D12), then the reaction (D3), the voice (D10) and the wound (D8).
- Alternative rejected: reacting to `enemy:attack` events. That splits one hit across two paths and loses ordering with the health change.

### D2. Where a blow lands on the body
Each blow resolves to a `BodyHit` by raycasting the mate's body (`Humanoid.raycast`) from the attacker's strike point toward a joint chosen by kind:
- **Swipe:** chest, or the upper arm on the struck side. The struck side is the one facing the striking arm.
- **Standing bite:** shoulder or forearm nearest the attacker.
- **Latch, or a crawler or dragger bite:** the shin nearest the attacker.
- **Grab:** both upper arms. One wound at the start; blood drips while it holds.

If the ray misses, the joint's surface point nearest the attacker is used. The same hit point drives blood, flinch and wound, so they always agree.

### D3. Hit reaction: reuse the cosmetic hit, then step
- A new `Humanoid.applyBlow(hit, amount, dir, kind)` shares `applyCosmeticHit`'s flinch (`animator.kick`, kick strength from amount) and `woundSpurt`.
- Its blood is smaller than a bullet's: about 12–20 drops, no chunks.
- The mate's motor gets a 0.25–0.35 m push away from the attacker over 0.25 s, through the existing step velocity, so it respects collision.
- `hitT` (0.5 s) now gates firing and the aim spring in the combat step.
- Alternative rejected: directional hit-reaction mocap. It needs a set per direction per character and buys little over the existing directional kick.

### D4. One grabber per target; one squadmate held at a time
- The director holds `grabbers: Map<targetId, Enemy>`. `director.grabber` stays a getter for the player's grabber, so current callers are unchanged.
- `canGrab` checks the target's own slot. For a squad target it also checks that no other squadmate is held.
- A squad grab rolls the variant's `grabChance × SQUAD_GRAB_SHARE` (0.5 to start).
- `squadTarget` gains `grab`, `isGrabbed` and `releaseGrab`, backed by `SquadMate.heldBy`.
- `squadEnemySource.grabbing` reports the grabbed target's id.
- `enemies.shove(id, from)` maps to `director.staggerEnemy(e, 1.0, dx, dz, 0.8)` and ends the grab as `'escaped'`.
- Jay's shots already count toward `GRAB_BREAK_DAMAGE` on any grabbing enemy (`enemy.ts:321-324`), so freeing a mate needs no new rule.
- `bladeHunter` is excluded from squad grabs.

### D5. Grapple and shove motion
**While held**
- The mate stops, faces the grabber, and takes a hand-authored `squad_grapple` pose: hands on the grabber's shoulders, weight back.
- A procedural sway rides it, timed to the grab ticks.
- The grabber keeps its existing `body.grabbing` look.
- The two bodies are held at the grabber's reach, so they don't overlap.

**Shove**
- At 1.0 s (±0.2 s, seeded) the mate plays `squad_shove_0` → `squad_shove_1`, about 0.35 s in all, and the grabber is shoved (D4).
- The dead branch's 0.6 s becomes this timer.

**Giles**
- If armed with rounds loaded, he aims down at the staggered grabber and fires two point-blank rounds. They always hit and come from his magazine.
- With an empty magazine he reloads instead.

Alternative rejected: a two-person CMU interaction take. It needs both characters retargeted in step and placed exactly. That's too costly for a 1 s beat.

### D6. Leg latch for crawlers and draggers
**Start**
- A crawler or dragger with an arm free, attacking a target that supports `latch`, winds up a low reach: 0.45 s, arm extended toward the target's ankle.
- It latches if it connects within `CRAWL_REACH` and `REACH_DY`.
- Only squad targets support `latch`. Jay's target does not, so `enemy.test.ts:252` stays true.
- A crawler with no arms (`biteOnly`) bites as today.

**New `latch` state**
- **Crawler:** holds the ankle and bites every 0.6 s for `biteDamage`.
- **Dragger:** claws the shin every 0.5 s at half the variant's `grabDps`, and at 1.2 s calls `target.pullDown()`, which drops the mate to one knee for 0.8 s.

**Ends on**
- a stomp or point-blank shots (D7);
- reaching `GRAB_BREAK_DAMAGE`;
- the latcher's death;
- the mate going down.

**Body motion**
- The latcher plays its crawl or drag base with a procedural reach and haul toward the held leg. It reuses the `infected-floor-mocap` crawl and drag layers with the reach target set to the ankle.
- Contact, spacing and the phase sequence are D13.

### D13. The latch is physical: spacing, hand IK, foot hold, phases
Added from the user's review (2026-12-03): the latch must not clip through the mate's feet.

**Spacing (every target)**
- Every alive target's feet go into body separation, not only Jay's. A squadmate is put in at his footprint radius, so a crawler is held off his legs as it is off Jay's.
- A crawler or dragger stops its chase at `CRAWL_STANDOFF` from the target's feet, measured from the head end of the body, not the root. Its root keeps at least `CRAWL_ROOT_MIN` (0.75 m) from the target's feet.
- The bite and latch reach (`CRAWL_REACH`) is measured from the same point, so a crawler that stops short can still strike.
- This applies to Jay and to any target.

**Hand on the leg**
- The grabbing hand is IK-targeted to the mate's ankle (crawler) or shin (dragger) bone in world space, plus a contact offset of about 5 cm out from the bone toward the latcher, so the fingers sit on the skin.
- The latcher reuses the two-bone arm IK and hand pins of the `infected-floor-mocap` crawl plants. While latched the hand pin follows the bone every frame.
- If the bone is beyond the arm's length, the root closes in only as far as `CRAWL_ROOT_MIN` allows. The hand never stretches through the leg.
- The head and torso are clamped outside the mate's leg capsules. A bite is a head dip toward the calf that stops at the capsule surface.

**The mate's foot**
- While latched, the held foot is pinned where it was gripped: it does not slide with his walk. The mate stops walking.
- On pull-in the foot is tugged up to 10 cm toward the latcher, with the hip following, and on the dragger's pull it drops him to one knee (D6).

**Phases**

| Phase | Time | What shows |
|---|---|---|
| reach | 0.45 s (the windup) | arm extends low toward the ankle |
| grip | 0.15 s | hand closes on the ankle, pin set |
| pull-in | 0.3 s | latcher hauls its chest toward the held leg (never past `CRAWL_ROOT_MIN`), foot tugs |
| bite / claw | loop | crawler dips its head to the calf every 0.6 s; dragger claws the shin every 0.5 s |
| release | 0.25 s | on stomp, shots or break: hand opens, pin clears, the arm swings back as the latcher is pushed off |

**Test**
- A latch-contact test samples a latch at fixed steps through every phase. It builds capsules for the mate's foot, shin and thigh from his bones and asserts:
  - no crawler joint penetrates any capsule by more than 3 cm;
  - the crawler's root stays at least `CRAWL_ROOT_MIN` from the mate's feet;
  - the grabbing hand stays within 8 cm of the ankle or shin while latched.
- The same spacing assertion runs for a crawler closing on Jay.

**As built** (`src/ai/enemy.ts`, `src/ai/squad.ts`, `src/actors/humanoid.ts`, test `src/ai/latchContact.test.ts`)
- The floor body's root is at its feet end, with the head about 1.5 m ahead; that offset was the clipping. Reach, stand-off and separation are measured from the live head joint (`headOff`). `CRAWL_REACH` 0.75, `CRAWL_STANDOFF` 0.5, `CRAWL_ROOT_MIN` 0.85 m (pelvis to his feet, flat).
- Approach to a leg: it heads for a point `LATCH_APPROACH` (0.32 m) short of his ankle nearer it, picks the arm whose shoulder is nearer that ankle, and reaches once that shoulder is within 95% of the arm's length, or its head is `LATCH_HEAD_CLEAR` (0.34 m) from his feet, never closer.
- The grip point is fixed on the lower leg when it takes hold (0 to 0.3 of the way up the shin for a crawler, 0.2 to 0.6 for a dragger, nearest its shoulder) and moved out by `LATCH_CONTACT` (7 cm, not 5: the wrist joint sits that far off the skin with the palm on it). The two-bone IK holds it; past the arm's length the clavicle swings the shoulder up to 8 cm toward it.
- While holding it keeps the heading it gripped with; turning to face his middle swung the shoulder off the leg. The pull-in creeps toward the grip point (0.45 m/s, then 0.25) until the shoulder is within 85% of an arm, the pelvis is at `CRAWL_ROOT_MIN`, or the head at the clearance.
- His feet are planted for the hold (`plantFeet`); he lurches at the pelvis when it takes hold, and the grip and pull-in each tug the held shin toward it (`Humanoid.jolt`, 0.35 rad) rather than translate the foot 10 cm.
- The test measures the wrist against its grip point (8 cm) and the grip point against the held bone point (9 cm), the head, spine, chest, neck and pelvis capsules against his leg capsules (2 cm slack), and runs with nobody shooting: a shot on the holding arm flinches the hand off for a beat, which is the flinch, not the hold.
- Result (2026-12-03): worst joint penetration 1.7 cm (a dragger's forearm in his foot), worst trunk overlap 0.1 cm, pelvis never nearer than 0.87 m, the wrist within 1.5 cm of its grip, the grip within 8.1 cm of the bone; on Jay the crawler bites, its pelvis no nearer than 0.85 m.

**Review**
- The latch is reviewed in the cast motion sandbox from at least three angles (side, front, top-down), with screenshots under `previews/shr/`.

### D7. Stumble, look down, stomp
On a latch the mate:
1. Plays a short stumble, about 0.4 s. It comes from CMU `104_13` or `22_12` (both already listed in `docs/mocap-sources.md`), trimmed and baked into core.
2. Turns his gaze to the latcher's head.
3. At 0.8–1.3 s, seeded, stomps.

**The stomp**
- Source: a CMU take if one fits. Task 4.1 surveys the CMU index for stomps and front kicks; otherwise it is hand-authored as `squad_stomp_0..1`.
- It applies `director.applyHit` on the latcher's head or torso for 15 damage, attributed to the mate.
- It staggers the latcher for 0.8 s and pushes it 0.6 m away.

**Giles** with rounds loaded fires down instead half the time: two rounds that always hit.

### D8. Wound slots in the body shader
**Uniforms**

Six slots per body, in the existing uniform set (`BodyUniforms`):

| Uniform | Contents |
|---|---|
| `uWound[6]` | vec4: bind-pose centre xyz, radius |
| `uWoundAxis[6]` | vec4: bind-pose streak direction xyz; w = atlas cell plus 8 if mirrored |
| `uWoundNormal[6]` | vec4: bind-pose outward normal xyz; w = strength 0..1 |
| `uWoundAge[6]` | float: seconds since made |
| `uWoundDark` | float: 1 in reduced gore |

**Placing a wound**
- The hit point and swing direction from D2 are carried from the struck bone's current frame into bind pose through the bone's bind matrix (the inverse of `skeleton.boneInverses[i]`).
- That is the same space `vBodyPos` (`bodyMaterial.ts:72`) and `uTear` use, so a mark rides the skin through any pose.

**Drawing it**
- The vertex shader adds a `vBodyNormal`, the bind-pose normal.
- For each live slot, the fragment shader projects `vBodyPos − centre` onto (axis, normal × axis) to get cell UV.
- It masks by facing (`dot(vBodyNormal, slotNormal) > 0.2`) and by depth along the normal (under 0.6 × radius), so a mark never shows through to the far side.
- It samples the atlas cell (R cut, G wet) and darkens `diffuseColor`:
  - wet red, roughness down for the first 20 s;
  - drying to brown;
  - fading out over 60–90 s.
- `uWoundDark` swaps the red for dark scuffs.
- Slots with strength 0 are skipped, so bodies with no wounds pay one loop of early-outs.

**Texture and recompile**
- The atlas texture is shared with the post grade. Its loader moves to a cached shared promise, and slots draw nothing until it is in.
- The hook keys bump, which forces a recompile.

**Lifecycle**
- A seventh wound reuses the oldest slot.
- Ages advance on game time, so pause holds them.
- Restore, load, restart and title clear all slots (D11).

**Alternatives rejected**
- Projected decal geometry on the skinned mesh: it doesn't deform with skinning unless re-skinned per frame.
- Painting into a per-character render target: needs clean, non-overlapping UVs on the imported GLBs (`mechanic.glb`, `doctor.glb`), plus memory per character.

Uniform slots follow the skin, need no UVs, and cost one sampler and a short loop.

### D9. Wounded carriage and the collapse
**Wounded carriage** (health at or below half)
- After a leg wound the mate walks with a limp, using a clip from CMU `77_19`–`77_24` (already listed in `docs/mocap-sources.md`, hurt right leg), mirrored for the left.
- Otherwise an upper-body guard layer (`squad_guard_L` or `_R`) holds the wounded side.
- The guard is skipped on Giles's left arm while his story injury weight (`humanoid.setInjury`, `humanoid.ts:2152`) is above 0, so it never fights the concealed-injury motion.
- Cleared on restore; a revive (at 50% health, `squad.ts:942`) keeps it.

**Collapse**
- `SquadMate.hurt` at 0 health plays the sequence `squad_collapse_0` (knees buckle, one hand out) → `squad_collapse_1` (onto the side) → `squad_downed`, over about 0.9 s.
- It uses `animator.playSequence` (`animator.ts:744`), as the infected rise does.

**Core library budget**
- About 0.8 MB of headroom remains.
- The new clips (stumble, limp ×2, plus a stomp or kick if found) are estimated at under 0.3 MB.
- `bake-mocap.mjs` already fails over the limit.

### D10. Voice: per-mate hurt reactions and calls
**Event and pools**
- The squad emits `squad:hurt` `{ id, kind, amount, severity }`.
- New pools in `barks01.json`, each line spoken by its own mate:

  | Pool | Lines |
  |---|---|
  | `mate_hurt` | 3 grunts or short cries each |
  | `mate_grabbed` | "Get off me!", "Jay, help!" each |
  | `mate_latched` | "It's on my leg!", "Get it off me!" each |

**Hurt grunts**
- `BarkSystem` gets a per-mate hurt path like Jay's: `HURT_GAP` 1 s per mate (a heavier hit may replace a lighter one), `HURT_DELAY` after the impact.
- It does not play over a story line or while the mate is scripted.

**Grab and latch calls**
- These are urgent rules, `who: 'self'`, cooldown 4 s.

**Recording**
- Lines are recorded with each mate's pinned Gemini voice (`scripts/lib/voCast.ts`) per `docs/voice-casting-standard.md`, then checked with `vo-check`.
- If a grunt does not come out convincingly from TTS, the line becomes a short spoken exclamation ("Agh!", "Ngh, no!") rather than mixing in another voice provider.

### D11. Sound, restore and difficulty
**Sound**
- Squad impacts reuse `hitClaw` and `hitBite` as positional world sounds at the hit point.
- New ElevenLabs effects for the stomp on flesh (3), the shove impact (2) and the ankle-latch scrabble (2) go in a new `src/audio/sounds/squad.ts` area, listed in `index.ts`, per `docs/audio-assets.md`, and credited.

**Restore**
- `Squad.requestPlacement` (`squad.ts:1585`, called on load and checkpoint restart) also clears wounds, carriage, grapple and latch on each mate.
- The director's restore clears grabs as today.

**Difficulty** (D12)
- A new `squadDamageTaken` field in `difficulty.json` and its schema (`types/difficulty.ts`). It is distinct from `squadDamage`, which is the mates' outgoing damage.
- Starting values: Story 0.7, Standard 0.85, Survival 1.15.
- Before changing any code, a simulated baseline measures how often mates go down in the R06 and R11 fights today. Standard is tuned until it goes down no more often than that baseline.
- Baseline, recorded 2026-12-03 before any other code of this change (`src/ai/squadFightKit.ts`, test in `enemySim.test.ts`): the real Squad and director in a plain room, Jay standing behind his mates and shooting the nearest enemy, 6 seeds each on Standard.
  - R06 (the blade hunter, 90 health): 0 downs; the mates lost 49.8 health per fight on average.
  - R09 (two shamblers, a crawler and a dragger; added because it is the squad's crawler fight): 0 downs; 14.2 per fight.
  - R11 (the hero tier): 0 downs; 66.9 per fight.
  - Nobody went down in 18 fights, so the check is twofold: no downs, and mean health lost per fight within 5% of the baseline.
- Tuned (2026-12-03, the full change, same fights and seeds): `squadDamageTaken` Story 0.7, Standard 0.85, Survival 1.15 (the starting values held); `SQUAD_GRAB_SHARE` 0.5; latch timings as D13 (reach 0.45 s, grip 0.15, pull-in 0.3, bite every 0.6, claw every 0.5, dragger pull at 1.2, stomp 0.8 to 1.3 s after the latch).
  - R06: 0 downs; 41.6 health lost per fight (baseline 49.8).
  - R09: 0 downs; 9.2 per fight (baseline 14.2), with a leg latch in one of six fights.
  - R11: 0 downs; 56.9 per fight (baseline 66.9).
  - The squad's 0.85 scaling more than pays for the new latch damage. The test in `enemySim.test.ts` asserts no downs and the mean within 5% of the baseline.

## Risks / Trade-offs

- **[Risk]** Gemini TTS grunts may sound flat. → Fall back to short spoken exclamations in the same voice (D10).
- **[Risk]** Bodies overlap during a grapple, given the imported meshes' bulk. → Hold the pair at the grabber's reach and review in the sandbox. A small push-apart runs if the gap drops under 0.35 m.
- **[Risk]** Giles's point-blank rounds make him too strong. → Two rounds at most per escape, from his magazine. The kill-share guard (`squadBrain.ts:56-90`) still applies.
- **[Risk]** The wound loop costs fragment time on every body using the shared shader. → Slots at strength 0 early-out. Check with the memory and FPS probe (`?memprobe`) on a crowded room.
- **[Risk]** The combat guard and Giles's story injury fight each other. → Skip the guard on that arm while the injury weight is above 0 (D9).
- **[Trade-off]** Okafor keeps back (squad-gun-discipline), so he is grabbed less than Giles. Accepted: it matches his role.
- **[Risk]** Crawler mocap (`infected-floor-mocap`) does not yet support a reach target. → The latch reach is a procedural arm layer over whichever crawl base is active, so it works with the clip or the fallback pose.

## Migration Plan

- No data migration.
- `squadDamageTaken` is required in `difficulty.json` and is added to all three difficulties in the same commit.
- Rollback is reverting the change. Saves carry no new state, because wounds and carriage are cleared on load.
