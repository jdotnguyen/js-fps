# Creature rig

Creatures have a rig of their own, outside the 21-joint humanoid skeleton and its body pipeline (spec `creature-rig`, changes `rig-juggernaut` and `rig-stalker`). The **Juggernaut** is the first (walks and roars; spec `creature-motion`, change `juggernaut-walk-and-roar`), and the **Stalker** is the second (blind, jawless Episode 2 stealth mini-boss with hybrid bipedal-prowl and asymmetric tripod-bound locomotion). This page covers the models, the data, walking and hybrid locomotion, sequences, and the sandbox.

## The Juggernaut model

`public/assets/models/infected/monster_juggernaut.glb` ("monster juggernaut" by sanyaork, CC BY 4.0) is built from the Sketchfab export by `scripts/fix-juggernaut-glb.mjs`, which:

- **moves the face parts onto the head.** The eyes, teeth, tongue and tongue teeth were exported at another scale, hundreds of units off. The script fits one similarity transform per placeholder group and bakes it into them.
- **attaches the hands and feet.** It moves the hands under the forearms, the feet under the last leg segment, and the aim marker `head_ik_094` under the head.
- **sets the neutral pose.** It sets every weighted joint to its bind pose, the symmetric modelled stance. The exported, posed frame becomes the pose `exported_rest`, which the R16 finale shows.

The face parts must pass the script's checks, or it writes nothing:
- inside the head;
- mirrored across the midline;
- on their joints;
- teeth between the jaws;
- tongue behind the teeth.

Joint names, their order, weighted inverse-binds and every vertex's skin stay as they were, so clips keyed on the original names can still be added. `scripts/lib/juggernautRepair.mjs` holds the details.

The source is the export as committed in `900e513`. To rebuild:

```
git show 900e513:public/assets/models/infected/monster_juggernaut.glb > previews/sources/monster_juggernaut_src.glb
node scripts/fix-juggernaut-glb.mjs            # writes the model, exported_rest and scripts/fixtures/juggernaut-source.json
node scripts/fix-juggernaut-glb.mjs --check    # exit 1 unless the shipped files match a rebuild
```

The fixture records what the tests need about the source: its joints, hashes of its skin and inverse-binds, and its exported joint matrices. `scripts/fixJuggernaut.test.ts` can then check the shipped model without the source.

## Data

`src/data/creatures/juggernaut/creature.json` defines the rig. It is validated by `src/data/types/creatures.ts`, and the rig code in `src/actors/creature/` is generic.

- **`chains`**: joints by role. The solvers require `spine`, `neck`, `head`, `arm.L/R` (shoulder, upper arm, forearm, hand) and `leg.L/R` (either 3 joints: thigh, calf, ankle; or 4 joints: thigh, shin, third segment, foot). `jaw`, `tongue`, `eyes`, `lashes`, `crown`, `fat`, `stomach`, `fingers.L/R`, `toes.L/R`, `guts`, `roll`, and `extras` are optional. Every joint that carries skin is in exactly one chain.
- **`limits`**: one per chained joint, relative to neutral, in degrees.
  - `hinge` has an `axis` in the joint's neutral local frame, a `range` (positive bends further) and `play` (the wobble allowed off the axis).
  - `ball` has `twist` about its `axis` (default local +Y, the bone) and a `cone`: the half-angles of the swing ellipse about local X, with its part along the bone removed, and the bone crossed with that.

  Every write is clamped.
- **`ik`**: each limb's `pole` (the direction the elbow or knee bends toward, in the model frame), plus `hock` on 4-joint legs (the angle the third segment keeps to the thigh, like a pantograph).
- **`lookNeckShare`**: the share of a look-at turn the neck takes. The head takes the rest, then each eye aims (if an `eyes` chain is present).
- **`face`** (optional): the partial poses that open the jaw and move the tongue. Omitted on blind, jawless creatures such as the Stalker.
- **`rolls`** (optional): roll-bone twist sharing (`joint`, `driver`, `axis`, `share`) so forearm, upper-arm, and thigh roll bones smooth out limb twist without pinching.
- **`springs`** (optional): damped second-order spring chains (`joint`, `axis`, `freq`, `damping`, `accelGain`, `maxDeg`) driven by root acceleration for dangling anatomy such as the Stalker's hanging guts.
- **`height`**, **`heightPose`**, **`standPose`** (optional): the creature is scaled to `height` metres in `heightPose`; mid-stride-bound creatures specify `standPose` so flat-footed sole contact is captured there before returning to bind neutral.

`src/data/creatures/juggernaut/poses.json` holds named poses. Each one gives `joints` (XYZ Euler degrees relative to neutral) and optionally `offsets` (model units, in the parent joint's frame) and `scales`.

- `exported_rest` is written by the repair script; don't edit it by hand.
- `jaw_open`, `tongue_extend` and `tongue_curl` are partial poses. The rig slerps their joints from the base pose by an amount from 0 to 1.

A pose naming a joint that is in no chain fails to load, and the error names the pose and the joint.

Each `update` evaluates in a fixed order, with nothing carried between frames except the blend timer and spring inertia:

1. neutral;
2. the base pose, or a blend into one;
3. the jaw and tongue (when present);
4. per-joint adjustments;
5. arm and leg IK;
6. look-at (neck, head, and optional eyes);
7. roll-bone twist sharing (`rolls`);
8. damped spring secondary motion (`springs`).

## The Stalker (`src/data/creatures/stalker/`)

The Stalker uses `public/assets/models/infected/rusher.glb` directly in its bind pose (59 bones, 2-segment legs, oversized ~1.28 m right arm, 6 roll bones, 3 gut spring chains, blind and jawless), loaded by `src/render/fx/stalker.ts` and validated by `src/actors/creature/stalker.ts`.

**Hybrid gait.** `HybridGait` (`src/actors/creature/hybridGait.ts`) drives four modes on the Stalker's root:
- **`prowl(path, speed)`**: slow hunched bipedal stalk (0.7–1.2 m/s), hands free (`arm.R` dangling), distance-driven foot phase.
- **`coil(soundTarget)`**: hard brake to 0 m/s within 0.25 s, deep crouch (`crouched_coil`), head snaps to the sound target, right hand slams onto the floor while the gut springs swing past and settle.
- **`bound(path, speed)`**: explosive asymmetric tripod surge (3.5–4.5 m/s) planting hind legs and the oversized right arm with a real airborne flight phase (`inFlight`), inward corner banking (`bankAngle`), and touchdown callbacks for both feet and the right hand.
- **`sweep(acts)`**: planted feet, hands released, plays `frantic_sweep` (wide dual-claw swipes, listening head-cocks, settle to `standing_prowl`).

## Walking and sequences

**Walk.** `CreatureGait` (`src/actors/creature/gait.ts`) owns a root object: the creature's ground point and facing. Call `walk(path, speed)` with world points on the floor, then `update(dt)` before `rig.update(dt)` each frame.
- **Steps.** It steps in a diagonal-sequence knuckle-walk: left leg, right hand, right leg, left hand.
- **Plants.** Each hand and foot is planted by the rig's IK for 70% of the cycle, then swings on an arc to where its standing place will be halfway through its next stance.
- **Phase.** The phase follows the distance walked, so plants never slide.
- **Body.** The body bobs (4 cm) and rolls (2°) with the steps.
- **Stopping.** At the path's end, the swings in flight finish, then any limb more than 15 cm from its standing place takes one settling step.
- **Touchdowns.** `onTouchdown(side, point, kind)` fires once per landing.
- **Tuning.** The stride, duty, lifts, bob and roll are in `DEFAULT_GAIT`.

**Sequences.** A pose file's `sequences` are lists of steps. Each step has:
- `pose` (a name, or `null` for neutral);
- `blend` and `hold` in seconds;
- optionally `jaw`, `tongueExtend` and `tongueCurl`;
- optionally `tremble` (degrees on the neck, head and jaw);
- optionally `hands` (0 lets the pose lift the hands off their plants);
- optionally `look` (0 frees the head from the look target).

Amounts are reached over the step's blend. `SequencePlayer` (`src/actors/creature/sequences.ts`) plays them over the walk, because the limbs stay with the gait. A step naming an unknown pose fails when the data loads. The Juggernaut has:
- `roar_walk` (2.9 s, upper body, for the CCTV roar);
- `roar_full` (5.25 s: wind up, rear up with the jaw wide and the hands off the floor, a trembling 2.9 s hold, settle).

**Footfalls.** `juggernautStep` (4 variants) and `juggernautKnuckle` (3) come from `scripts/footsteps-generate.ts` (ElevenLabs; `npm run footsteps:generate -- --id juggernaut-step-1`). The finale plays them on each touchdown.

**The finale.** `src/render/fx/juggernaut.ts` drives the gait and the sequences: `reveal` walks the creature from the hide anchor to the reveal anchor at 0.9 m/s (about 5.2 s with the start and the settle), and the event `transit:juggernaut_act` plays a sequence. `docs/PLAYTEST.md` has the R16 finale check.

## Sandbox

`/sandbox/creature-rig.html` on a dev server (on the shared machine, your own `npx vite --mode playtest --port 5200`, as AGENTS.md says) shows either creature beside a 1.78 m reference figure:
- `?creature=juggernaut` (default) or `?creature=stalker` (also switchable live from the top dropdown);
- `?light=studio` (default) or `?light=dark` (**Dark Storage** raking-shadow preset with a low warm work lamp, red rim beacon, and storage rack/crate silhouettes);
- `?view=full | face | faceSide`.

- **Drag:** pick a handle (a hand, a foot, the look/sound target, or a limb's pole) and move it with the gizmo. Tick it under **Targets on** to make the rig follow it.
- **Pose:** blend into a named pose over the given seconds.
- **Face:** jaw, tongue out, tongue curl (shown only for creatures with face poses).
- **Rotate a joint:** pick a chain and a joint, then turn it on X, Y and Z. **limit** draws its range (a hinge's arc or a ball joint's cone).
- **Parts:** show or hide each mesh part.
- **Walk and act:** on the Juggernaut, **Walk to look handle** and **Play** (`roar_walk`, `roar_full`). On the Stalker:
  - **Prowl to handle**, **Bound to handle**, **Freeze & Coil**, **Frantic Sweep**, **Stand still**, and **Reset to origin**;
  - **Stand (living idle)**: its stand, with the breathing, weight shifts and twitches the readout's `living stand` weight fades in;
  - **Head Snap to handle**: the fast head turn of an `orient` notice;
  - **Search at handle** for the given seconds;
  - **Charge to handle** at 3.5–5 m/s, in `charge_run`;
  - **Lunge & Strike at handle** (the handle's height, kept between 0.3 m and 1.6 m);
  - **Shoulder-Charge the crate**: a crate stands 3 m ahead and it drives its shoulder into it;
  - **Drag (back-pedal 4.5 m)**: it walks backward holding a point low in front of it (the orange sphere, an ankle's height);
  - **Haul up the chute**: it climbs a 2.5 m wall by its claw and alternating footholds, onto the lip.
- **Kill preview (Stalker):** pick a kill and **Play kill** (**Stop** ends it). The list has the test-only styles (`stalkerPinTest`, `stalkerDragTest`, from `src/actors/creature/stalkerKillTestStyles.ts`), played on a stand-in crew body (`freight_sci_a`, botanist 1). It also has every Stalker kill (`attackerRig: "stalker"` in `src/data/kills.json`) that a sequence plays, with that sequence's kill step, spawn step and victim, on its level's anchors, moved so the victim starts at the origin. The level's walls and props are not there. The Stalker starts 5 m behind her, facing her. The readout's `kill` line shows the beat and, every frame, the distance from the claw to the part it holds. While a new grip is still drawing her in it says "drawing in"; after that it keeps the most the hold has been. The time controls apply.
- **Audio audition (Stalker):** tick **Sound on** and pick a floor **Surface** (`Metal deck`, `Metal grate`, `Concrete`) to hear ElevenLabs footsteps, hand slams, arm swings, coil chitter, and snarls synced to live movement, toggle **Idle bed** for the passive breathing/gut loop, or click **Hit Metal Rack**, **Scrape Metal**, and **Hit Wood Crate** directly.
- **Time:** pause, step one 1/30 s frame, play at 1x, 0.5x or 0.25x.

The readout shows each solver's remaining distance, gait state / flight phase / touchdown count, gut spring angles, corner bank and living-stand weight (on the Stalker), the kill preview's beat and hold, and every joint resting at a limit. From the console, `window.creatureRig` exposes `rig`, `creature`, `juggernaut`, `stalker`, `motion`, `select(joint)`, `view(...)`, `setLighting('studio' | 'dark')`, `prowlTo()`, `coilAt()`, `boundTo()`, `sweepNow()`, `standStill()`, `standNow()`, `snapNow()`, `searchAt(s)`, `chargeTo(speed)`, `lungeAt()`, `shoulderNow()`, `dragNow()`, `haulNow()`, `playKill(label)`, `stopKill()`, `killStyles()` and `preview`.

The Stalker's kill joints (`killJoints` in `src/data/creatures/stalker/creature.json`) map the joints a kill names to its own bones. `hand_R`'s offset puts the grip point in the middle of the claw's grip. While a kill's grip holds her, the claw's arm reaches onto the part it holds, never lower than 0.14 m above the floor. A grip on a part the arm cannot reach makes it lunge (up to 2.5 m) so the claw lands on her at arm's length in front of it; she stays where she is until it lands (`gripReady`), so her body never slides to the claw. A grip from further out than a lunge, or while a walk order holds it, holds where the claw is and draws her in to it. Kill poses keep each upper arm's twist within 15° (more turns the elbow's bend sideways and wrings the skin); `frantic_sweep` is a wind-up, a forehand slash across the chest with the big claw, and a backhand with the other arm.

Tune limits and poses in the data while watching the sandbox, then run:

```sh
npm test -- src/actors/creature/*.test.ts src/ai/killRun.test.ts src/data/creatures/juggernaut/juggernaut.test.ts src/data/creatures/stalker/stalker.test.ts src/data/types/creatures.test.ts
```

Close the tab when you are done.
