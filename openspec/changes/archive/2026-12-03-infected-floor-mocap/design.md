# Design

## Context

See proposal.md (Why). Where things stand today:

- **Enemy rise.** `Humanoid.getUp` (`src/actors/humanoid.ts:788`) plays the pose sequence `getUp` (`src/data/poses/infected.json:581`): `getUp_0` → `getUp_1` → `getUp_2` → `shamble`. `getUp_0` lies face down (root pitch -90°).
  - Enemies start lying in `corpseProne`, `corpseSupine` or `corpseSide`, picked at random (`src/ai/enemy.ts:205`).
  - Emerge and drop starts use `corpseProne` (`enemy.ts:208`, `:213`).
- **Motion-capture gate.** Motion capture runs only while no sequence and no one-shot clip plays (`src/actors/animator.ts:1101`), and only on upright, alive, walking bodies (`humanoid.ts:1288`).
- **One-shot clips already exist.**
  - `Animator.playClip` (`animator.ts:426`) plays a clip once. It rebases a lying pose onto the clip's root, moves the body's origin so the first frame's hips land where the body lies, and holds the last frame.
  - The caller advances it with `clipPhase` (`animator.ts:508`).
  - Kills use it through `Humanoid.playKillClip` (`humanoid.ts:558`). Priya's rise (`priya_rise`, CMU `77_17`) is the proven case.
- **Leg loss.** When a leg goes, the body drops (`humanoid.ts:1104-1108`) into the `crawl` or `dragging` pose from `src/data/poses/corpse.json:970` and `:1049`. A procedural layer on top drives the reach, haul and frog-push (`animator.ts:1813` crawl, `:1852` drag). Mode comes from legs lost (`src/actors/damage.ts:240`), and crawl speed is 0.55× walk (`damage.ts:248`).
- **Bodies.**
  - Crowd bodies are `necromorph_crowd.glb` and `gamechar.glb` (`src/data/body-models.json:2`, `:84`). They are re-posed and folded onto the 21 joints, and their own animations are dropped (`src/actors/bodyModel.ts:8-15`).
  - The blade creature maps `getUp_0..2` to `blade_unfold_0..2` (`src/data/creatures/blade/creature.json:30-32`). Its kill spawn calls `getUp` (`src/ai/npcKills.ts:1900`).
  - Squadmates have their own `squad_getUp_*`.
- **Clip budget.** The core library is 1047 KB of its 2 MB startup limit (`docs/mocap-sources.md` size table).

## Goals / Non-Goals

**Goals:**
- Captured rise per lying pose, crawl loop with a trailing lost leg, a repaired drag.
- Measure skin deformation first, so motion and weighting faults are told apart.
- Infected rows in the cast motion sandbox for review.

**Non-Goals:**
- Retuning the blade creature, squad or kill clips.
- A new walk.
- New body models. Only rigged models are used; no restore50 or SidewalkNZ model or asset of any kind (mesh, texture, animation) is used.
- Changes to enemy AI timings other than how long the rise takes.

## Decisions

### D1. The rise reuses the one-shot clip path, not the sequence
`getUp` gains a clip branch for bodies that are neither the blade creature nor a squadmate:
- It picks the clip from the lying pose and calls `playClip`.
- Each frame while `gettingUp` it advances `clipPhase` at the seeded rate.
- At the end it sets `alive` and `shamble`, and the motion-capture gate fades the zombie walk or idle in at its existing rate (about 0.4 s).

*Why:* `playClip` already solves lying-to-clip rebasing and the origin shift (`animator.ts:436-450`), which a new path would have to re-solve.

*Alternative:* bake the clip into key poses. Rejected, because that is the defect being fixed.

### D2. The lying pose is remembered on the body
`playDead(pose)` stores the pose. `getUp` maps it to a clip:

| Lying pose | Clip | Source take |
|---|---|---|
| `corpseProne` (also emerge and drop) | `infected_rise_prone` | CMU `77_16` |
| `corpseSupine` | `infected_rise_supine` | CMU `140_08` |
| `corpseSide` | `infected_rise_side` | CMU `77_18` |

Any other pose uses the prone clip.

*Why `77_16`:* `77_17` is Priya's capture (`priya_rise`). Giving the infected a different take keeps her stinger rise unique.

*Why these three:* `docs/mocap-sources.md` documents `140_08` as truly supine and `77_18` as on the side despite its title.

### D3. Rise pace
Each take is trimmed in the bake (`start`/`end`) to the rise itself. At play time the rate is seeded from the enemy id, so the rise lasts 2.2–3.0 s (spec: no more than 3 s).

On top, the infected twitch layer and a few seeded `scriptedKick` jolts on shoulders and neck (`animator.ts:680`). Additive layers already stay on top of a one-shot clip (`animator.ts:423`).

**User decision (2026-12-02): judge the length by eye.** 2.2–3.0 s is acceptable as long as the rise looks realistic in the cast motion sandbox and in R09. If it does not, the fallback is a fast rise:
- the rise is cut to about half (about 1.1–1.5 s), and
- the body breaks out of the rise into a run with its arms flailing wildly, rather than finishing upright and then walking off.

The choice is made by viewing in the sandbox and in-game (task 6.3). Which way was chosen and why is recorded under "Outcome".

**Outcome (2026-12-02, task 6.3): keep the 2.2–3.0 s rise.** In the cast motion sandbox, at 1x, every rise on both crowd bodies reads as one continuous human get-up (rolling or pushing up off the hands, a knee, then standing into the shamble), with nothing that looks slowed down, and the hand-off to the shamble shows no snap (at most 14° per frame across it, `infectedFloor.test.ts`). In the tests the bodies stand at 2.37–2.98 s. In R09 (playtest build, `jump=r09`), the woken play-dead corpse stood and was chasing within 2.2 s of the hit. The R09 screenshots were too dark and murky (the bodies lie under the flood water) to judge the look there, so the call rests on the sandbox. The fast rise with the flailing run was not built.

### D4. The crawl is a looping clip driven by ground speed, in a new motion-capture mode
- **Clip.** `infected_crawl` is baked from `133_02` as a seamless loop (`loop: true`) over its steady crawl window. Its 0.44 m/s baked speed (as `freight_sci_a_crawl`, 3.5–8.0 s) matches crawl speed (0.8 × 0.55). `133_01` and `111_03` are fallbacks if `133_02` won't loop cleanly.
- **Animator.**
  - A `crawl` motion-capture mode joins `shamble`/`heavy`, and the gate admits a living crawling body.
  - The phase advances by speed over the clip's travel per loop, like the shamble (`animator.ts:1157-1160`).
  - The procedural crawl layer is reduced to its turn and pivot parts (`leadTurn`, `PIVOT_DRIVE_CRAWL`), so turning in place still reads.
- **Trailing leg.** The lost leg's thigh and shin trail straight behind through a joint layer (`setLayer`, `animator.ts:530`). The intact leg keeps the capture's knee.
- **Falling into the crawl.** The existing 0.75 s fall into the `crawl` pose stays as the transition.

**What it took on the crowd bodies (implementation, 2026-12-02).** Their arms are shorter than the performer's (necromorphCrowd about 0.40 m and gameChar 0.51 m, against 0.55 m), so the clip alone floats the hands 25–40 cm over the deck. Four things make up for it:
- **Lower trunk.** The trunk bends down over the hands (spine and chest flexed, neck back up) by the shortfall, trimmed each frame by how high the shoulders sit over the planted hands. The hips also sink by part of the shortfall, as far as the kneeling knee and ankle stay off the deck.
- **Planted hands.** Hand contacts are read from the clip (wrist height and speed). A hand that lands is pinned on the deck, halfway in under its shoulder, and lets go when the clip lifts it or the arm is nearly straight. It does not plant again until the clip lifts it.
- **Hands and feet kept out of the deck.** They tip about the wrist or ankle out of the deck (`keepHandsOffFloor`), eased at 900°/s for a hand and 360°/s for a foot.
- **Slower blend.** The clip blends in slower than the other captured modes (rate 3), so the arms don't sweep across the floor.

Measured (`infectedFloor.test.ts`): planted hands slide at most 1.3 cm, the lost leg's knee stays 40 cm behind the hips and 19 cm up, nothing goes more than 2 cm under the deck, and no joint turns more than 15° in a frame in the fall.

**Known residual.** On gameChar, a hand landing in the fall into the crawl tips flat by up to about 28° in one frame. The clip brings the hand down fingers first, at 1.2 m/s, before it has turned flat. The test allows the hands 30° on gameChar and keeps 15° for everything else. A fix would have to start the hand turning earlier, from the clip, before it lands.

*Alternative:* keep the procedural crawl and only retune it. Rejected: the user asked for captured motion, and the capture exists.

### D5. Drag: keep it procedural and repair it
Confirmed by the user (2026-12-02): the both-legs drag stays procedural.

No free source has a belly crawl (`docs/mocap-sources.md`, Crawl row). The options were:

| Option | Verdict |
|---|---|
| (a) Keep the procedural drag and repair its base pose and amplitudes against the D6 measurements | **Chosen.** Cheapest; drag is the rarest state |
| (b) Derive a belly crawl from `133_02` with bake `rotate` (pelvis and legs laid flat), as `voss_hurt_walk` does | Arms planted at hands-and-knees height would float or cut the deck once the chest is lowered |
| (c) Source a new take | Nothing in the allowed sources has one |

If (a) still fails sandbox review, revisit (b) as a follow-up. That would not change this spec.

### D6. Skin check first
A node test in `src/actors/bodyModel.test.ts` poses `necromorph_crowd` and `gamechar`:
- at sampled frames of the current `getUp_0..2`, `crawl` and `dragging` poses;
- then at the new clips' frames.

It measures edge stretch with the existing helper pattern (`bodyModel.test.ts:539-546`; 3 mm edges, 2.5× limit).

If the current poses already fail on one mesh while the clips pass, the motion was the cause. If both fail in the same place (for example the hip under a deep knee bend), the weight folding needs a fix in that model's preparation, made in the same change.

The diagnostic task runs before the motion work and its result decides whether a skin-fix task is needed.

**Finding (2026-12-02, task 1.2): a weight fault on both meshes.** The authored floor poses tore both meshes at the same places: the crotch (`thigh_*`/`pelvis`) and the armpits (`shoulder_*`/`upperArm_*`). Worst stretch per pose:

| Mesh | getUp_2 | crawl |
|---|---|---|
| necromorphCrowd | 6.29× | 5.68× |
| gameChar | 19.96× | 5.14× |

The cause was in the source weights. Vertices a few millimetres apart were weighted to different bones with nothing between them, so any motion would tear there. The fix is in preparation, not in the motion:
- `smoothSeams` in `body-models.json`, set for both meshes (`bodyModel.ts`, `smoothSeamWeights`), blends the weights across such seams over about 6 cm of surface.
- After it, the floor poses hold 2.5×. necromorphCrowd's worst pose is 1.89× and gameChar's 2.41× (per-pose numbers in tasks.md 1.1).
- Preparing gameChar takes about 210 ms longer, sliced over frames.

**In motion**, necromorphCrowd keeps to 2.5× through every rise, crawl and drag. gameChar does not:
- its crotch reaches 3.0× for a moment as the supine rise swings a leg through;
- its shoulder reaches about 2.7× as an arm pushes up.

This is a known residual of linear skinning on that mesh, where the weights are already blended. `infectedFloor.test.ts` allows gameChar 3.05×, so the spec's 2.5× is met on necromorphCrowd only. A further fix would be corrective joints or a better-weighted mesh for gameChar.

### D7. Clips go in the core library
Infected appear across Episode 1, so their clips load with every session. A per-character pack would have to load with every enemy anyway.

Four clips at roughly 25–40 KB each keep the core near 1.2 MB, well within 2 MB. The bake's size table confirms it.

### D8. The authored `getUp` sequence stays
It remains the fallback (spec "Missing infected clips fall back") and the blade creature's rise through its pose map. `bodyGeometry.test.ts:42` keeps asserting it.

## Risks / Trade-offs

- **[Risk]** A clip's lying first frame doesn't match the corpse pose, so the rise starts with a visible snap. → `playClip` rebases onto the clip's root. If the gap is still visible, blend over 0.25–0.35 s or retarget the corpse pose to the clip's first frame.
- **[Risk]** A sped-up capture looks like a fast-forwarded human. → The seeded rate stays at 1.3–1.7×, the twitches hide the even pace, and the sandbox review decides. If it still reads badly, D3's fast rise (about 1.1–1.5 s, breaking into a flailing run) replaces it.
- **[Risk]** Crawl hands slide when the speed differs from the clip. → Crawl speed is fixed by data at 0.44 m/s. The phase follows real speed, and pivots stay procedural.
- **[Risk]** The trailing-leg layer looks stiff. → A small seeded drag sway on that leg, reviewed in the sandbox.
- **[Risk]** Get-up length changes the encounter pace. Today the sequence takes about 2.1 s; the new rise takes 2.2–3.0 s. → The enemy is already hittable while getting up (`enemy.ts:243`). Playtest R09.
- **[Trade-off]** Infected and Priya both rise from CMU captures and could look alike. → Different takes, plus speed and twitches.
