# Design

## Context

See proposal.md (Why). The current state that shapes the approach:

- **The gait.** `HybridGait` (rig-stalker D5) has the modes `standing | prowl | coil | bound | sweep | settling`.
  `standing` returns early in `update`, which is why the body freezes. Sequences (`SequencePlayer`) blend poses over planted
  limbs but cannot move the root.
- **Stalker data.** `src/data/creatures/stalker/poses.json` has 7 poses (`standing_prowl`, `crouched_coil`, `bound_reach`,
  `listen_cock_l/r`, `sweep_l/r`) and 2 sequences (`freeze_coil`, `frantic_sweep`). Chains: `spine`, `neck`, `head`,
  `arm.L/R`, `leg.L/R` (two-segment), `fingers.L/R`, `guts` (springs), `roll`.
- **Kill attackers.** `KillDirector` (`src/ai/npcKills.ts`) gets its attacker from `KillWorld.find(id): NpcActor`. It uses a
  small set of members:
  - actor: `position`, `place`, `moveTo` (track, curve, pose, speed), `stopMove`, `turnTo`, `lookAt`, `followTarget`, `busy`;
  - body: `heading`, `turnHeading`, `jointWorld(joint)`, `setPose`, `charge`, `gaitRate`, `playPerformance`,
    `stopPerformance`, `beginKill`/`endKill`, `alive`, plus `blade`/`bladePoint` for the blade creature.
- **Kill data.** `src/data/types/kills.ts` already carries a placeholder for `orient` ("a short animal head-snap for mindless
  creatures, is the expected second kind; not built"). `validateKillTable` already confines attacker events to `mauled`.
- **Motion-capture packs** belong to a cast look (`src/data/cast/<look>/mocap.json`, written by `scripts/bake-mocap.mjs` from
  each clip's `pack`). A victim's takes therefore need a cast look.
- **CMU candidates,** from the local index `previews/sources/mocap/cmu/cmu-mocap-index-text.txt`:

  | Use | Takes |
  |---|---|
  | Crawl | `111_03` "Crawling", `133_01`/`133_02` "Walk Crawl" |
  | Creep | `17_03`/`17_04` walk stealthily; `77_29`–`77_32` creeping and silent walk |
  | Creep and freeze | `77_34` "creep and pause, repeat" |
  | Backward walk | `69_34`–`69_41`, `76_09` walking backwards, `76_11` quick large steps backwards |
  | Stumble | `22_12` "A stumbles into B" |
  | On the back | `77_18`, `139_18`, `140_08` (laying on back, getting up) |
  | Scared | `79_73` |

  None of the CMU takes is a dragged-on-the-back flail. The crawl takes are untitled as to style (belly or hands and knees)
  until auditioned.

## Goals / Non-Goals

**Goals:**
- One shared Stalker motion vocabulary that any scene drives the same way: the hunter AI, a sequence or a kill.
- The kill system treats a rigged creature as a first-class `mauled` attacker, with no behaviour change for the R08
  humanoid attacker.
- Every new move can be judged by eye in the creature rig sandbox before any level uses it.

**Non-Goals:**
- Freight content: hall layout, the cutscene timelines, camera, sounds, lights. These stay in `ep02-freight-storage`, which
  authors the two Stalker kill styles on top of this change.
- Motion capture on the Stalker. Creatures stay off the humanoid skeleton (`creature-rig`).
- A general creature AI. `FreightHunter` only swaps its frozen search for the new stand and search.

## Decisions

### D1. A living stand is the default state, not a new mode to remember
`standing` gets an idle layer, instead of a separate `idle` mode that callers must enter. The layer adds low-amplitude
breathing on `spine`/`neck`, a slow noise drift on `head`, and every 3–6 s a listen turn that blends toward
`listen_cock_l/r`. It acts on joints only; the root and planted feet do not move, which keeps the `creature-motion` rule
that a standing body's height varies by under 5 mm. It fades out over 0.2 s whenever another mode starts.

- *Alternative:* fix only `FreightHunter` by prowling immediately after a sweep. Rejected because every caller (the kill
  system, the sandbox, later scenes) would hit the same freeze.

### D2. One scripted move covers drag, haul, lunge travel and shoulder-charge
A new mode, `move`, takes a list of timed marks `{ t, pos: [x,y,z], yaw, sequence?, contacts? }`. The root follows a
Catmull-Rom curve through the marks, reaching each at its time. While moving, the planted feet step on the gait's
distance-driven phase as prowl does. A mark's `contacts` pin a hand or foot to a world point by IK. A held hand follows a
supplied point every frame, which is how the drag keeps the victim's ankle in the claw. The ground height for a step is
the root's mark height, so the root can rise (a haul up a chute) with hands and feet holding the marks' contacts.

The lunge, the drag and the shoulder-charge are then thin wrappers: a 2–3 mark move plus a sequence. The haul up a chute is
a move whose last marks rise.

- *Alternative:* one bespoke gait mode per move. Rejected: each would re-implement timing, the root path and contacts, and
  the kill system would need to know them all.

### D3. The upright charge is its own gait mode, sharing the bound's engine
`charge` reuses the bound's distance-phase, flight-phase and banking code with bipedal offsets (`leg.L` 0, `leg.R` 0.5; no
`arm.R` stance) and a new `charge_run` pose: torso pitched 15–20° forward, head up, arms pumping through a two-pose layer.
`bound` stays as it is for low, scrambling moves. `FreightHunter` picks `charge` for investigations longer than 4 m and
`bound` for short scrambles.

### D4. Head snap is a look-at with a fast blend, not a pose
`snap(point)` sets the rig's look target with look weight 1 and a 0.12 s blend, plus a small `tremble` burst. It does not
change the gait mode, so it can play over a stand, a prowl or a kill's freeze. The `orient` notice (D7) calls it.

### D5. The kill system talks to a `KillAttacker` interface
The attacker members listed in Context are extracted into a `KillAttacker` interface, held in `npcKills.ts` or a sibling
module. `NpcActor` satisfies it unchanged. `KillWorld.find` returns `KillAttacker | null`. A new `StalkerAttacker`
(`src/actors/creature/stalkerAttacker.ts`) wraps a `Stalker`:

| Kill system asks | `StalkerAttacker` does |
|---|---|
| `position`, `place`, `turnTo`, `heading` | root position and yaw; `place` uses `gait.placeAt` (skips and restores only) |
| `moveTo` (with `track`/`curve`/`speed`) | `gait.prowl` for slow, `gait.charge` above 2.2 m/s, or `gait.move` when the beat gives timed marks; resolves on arrival |
| `stopMove` | brake into the living stand |
| `lookAt` / `followTarget` | rig look target; `followTarget` re-paths every 0.5 s |
| `body.jointWorld(joint)` | the creature's kill joint map (D6) |
| `body.setPose(pose)` | `rig.setPose` with Stalker pose names |
| `body.playPerformance(perf)` | `acts.play(sequence)` |
| `body.charge` | lunge lean, blended onto the current pose |
| `body.gaitRate` | stepping-rate scale |
| `body.beginKill` / `endKill` | suspend and resume its controller (D8) |
| `body.blade` | false (the blade path stays humanoid-only) |

`ATTACKER_EVENTS` keep their meaning. A data check rejects a Stalker kill whose `attackerPose`/`attackerPerf` names a pose or
sequence the Stalker does not have, the same way the creature's own sequences are checked.

- *Alternative:* the set piece drives the Stalker on its own clock and the kill drives only the victim. Rejected in
  exploration: grips and drags would be two clocks kept in step by hand, which is what looked broken in the first build.

### D6. Kill joint map in creature data
`creature.json` gains `killJoints: { hand_R: { joint, offset }, hand_L, head, chest, ... }`, validated against the rig's
joints when the data loads (`creature-rig` "A creature names the joints a kill uses"). The Stalker's `hand_R` maps to
`Bone_SM_Hand_R_43` with an offset to the oversized claw's grip point, judged in the sandbox.

### D7. `orient` notice
`NOTICED_KINDS` becomes `['stare', 'orient']`. `orient` takes `target: 'player' | <mark>`, `hold`, and an optional
`turnBody`. It runs through the same notice timing (`at`, `until`, `kill:notice` to bring it forward), so the fixed beat
clock rule holds.

### D8. Who owns the Stalker during a kill
A level registers its Stalker with the kill world under an id (`stalker`) through `KillWorld.find`. `beginKill` sets
`busy`; `FreightHunter` checks `busy` at the top of `update` and does nothing while a kill owns the body, but still calls
`model.update`. `endKill` hands the body back in the living stand, at the position the kill left it, with the hunter's state
reset to `prowl`. This keeps one owner per frame without the hunter knowing about kills.

### D9. Impact reports come from the controller's push-out
`resolveRackCollision` already computes the push (`dx`, `dz`). When `|push| > 0.05 m` and the root's speed exceeds 2 m/s, it
reports `onImpact({ point, normal, speed, surface })`. The point is the body capsule's contact on the collider face, the
normal is the push direction, and the surface comes from the collider's material tag. Reports are rate-limited per collider
id at 0.25 s. `ColliderQuery` returns bare boxes today (`Aabb` has only `min` and `max`, `src/actors/motor.ts`), so this
change adds optional `id` and `surface` fields to `Aabb`, filled from each solid's material tag when the level builds its
colliders; boxes without them report `surface: 'default'` and are rate-limited by position. Freight decides on sparks and
sound in its own change.

### D10. Victims are two cast looks with their own packs
Motion-capture packs are per cast look, so each scientist becomes a cast look on an existing rigged crew body:
`freight_sci_a` (the crawler, Neil Ashby, `botanist1`) and `freight_sci_b` (the walker, Tomas Reyes, `botanist2`). The two
bodies are different source models, so the scientists never look alike. Each gets `body.json` and
`motion.json`, and the clips it plays are packed under its look. Shared takes (the backward walk, the creep) are listed once
per pack that uses them, as Bram and Voss already do. No restore50 or SidewalkNZ bodies are used.

Later (2026-12-02): `ep02-freight-storage` design 16 replaced the fan-pool kill with the Mezzanine cabin reveal, which has no victim, so `freight_sci_b` (Tomas Reyes) was removed; only `freight_sci_a` remains.

- *Alternative:* put the clips in the core library. Rejected: the core library is capped at 2 MB and these clips are used
  in one level.

### D11. The dragged flail is authored, not captured
No source has a person dragged on their back. The drag beat plays `77_18`'s first lying-on-the-back seconds as a base, with a
kill `layer` of authored arm-clawing poses on the arm joints, and `touch` events putting the hands on the floor. This reuses
voss-death-scene D6 (layers) and D4 (touch).

## Risks / Trade-offs

- [`move` contacts fight the gait's own foot phase on steep rises] → while a mark has foot contacts, the distance-phase stepping
  is suspended and the feet hold their contacts; it resumes on the flat. The sandbox Haul control is the check.
- [The `KillAttacker` extraction regresses R08] → the existing R08 and Lab B kill tests must pass unchanged before any Stalker
  code lands (task 3.1 runs them first).
- [The CMU crawl takes are hands-and-knees, not a belly crawl] → audition `111_03` and `133_01/02` before baking. If none is a
  belly crawl, use the closest and lower it with a hips offset in the beat, or fall back to authored poses with `touch` on the
  elbows. Record the outcome in `docs/mocap-sources.md`.
- [The upright charge looks like a human jog on a 2.35 m body] → `charge_run` keeps the forward-pitched torso and long arms;
  it is tuned against the reference figure in the sandbox's Dark Storage lighting.
- [Kills hold the Stalker while the hunter AI expects it] → D8's `busy` gate; a hunter test covers a kill starting
  mid-investigation.

## Migration Plan

Additive. `NpcActor` is unchanged apart from being typed as a `KillAttacker`. Existing kill data validates as before, since
`stare` is unchanged and `orient` is new. Rollback means removing the Stalker adapter and the new kill data; the gait additions
are inert until called.
