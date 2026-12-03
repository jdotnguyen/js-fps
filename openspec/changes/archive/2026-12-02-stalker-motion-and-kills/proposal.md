# Proposal

## Why

The Stalker is Episode 2's main monster, but it can only prowl, coil, bound low to the floor, and do a claw sweep on the
spot. After a sweep it stands frozen for 6–10 s, because the gait's `standing` mode does nothing while the search timer
runs out (`hybridGait.ts:375,390`, `freightHunter.ts:251`). Its charges also read as a 2.35 m creature shrinking into a
crawl (`bound_reach`). It cannot hold a body either. The scripted kill system (`src/ai/npcKills.ts`) can stage a creature
that walks up to someone, grabs them, drags them and kills them, but it only accepts a humanoid `NpcActor` attacker.
Freight Storage's two cutscenes (the ankle drag into the reject hopper, and the blind kill in the fan's light pool) need
all of this. Faking them with separate clocks is what made the first build look broken, so it belongs in shared systems
that later Stalker scenes reuse.

## What Changes

- **Stalker motion set.** New gait modes on `HybridGait` and new poses and sequences in
  `src/data/creatures/stalker/poses.json`:
  - a living stand (breathing, head drift, slow listening turns) instead of a frozen `standing`;
  - a sniff-search that circles and probes around a noise point;
  - a head snap toward a sound;
  - an upright charge stride for fast runs at full height (the low `bound` stays available);
  - a lunge that ends in a strike;
  - pin and hold on the floor;
  - an ankle grab and a back-pedal drag;
  - a haul up into a chute or over a lip;
  - a shoulder-charge into an object.
- **Scripted moves.** A gait mode that carries the creature's root along an authored 3D path on a clock while a pose
  sequence plays. It covers the drag, the haul or climb, the lunge and the shoulder-charge without one bespoke mode each.
- **Collision impacts are reported.** When the Stalker's body is pushed out of a solid while moving fast, `FreightHunter`
  (and any later Stalker controller) reports an impact with point, normal, speed and surface, so a scene can play sparks
  and a hit sound. This change defines the report; scenes decide what to do with it.
- **The Stalker can be a `mauled` kill's attacker.** The kill system addresses its attacker through a small attacker
  interface. Both `NpcActor` and a new Stalker adapter implement it. The adapter maps walking, hauling and dragging to the
  gait, attacker poses and performances to rig poses and sequences, grips and follows to rig joints (through a joint map
  in the creature data), and looks to the rig's look-at. Victims stay ordinary crew `NpcActor`s.
- **A sound-driven notice.** A `mauled` kill's `noticed` gains the `orient` kind the kill types already anticipate: a
  short head snap to a mark (where a sound came from), so a blind attacker can find its victim by ear.
- **Victim motion capture.** New takes in `scripts/mocap.sources.json` for the scientists who die to it: a creeping walk,
  a creep-and-freeze, a backward walk, a stumble, a face-down crawl, and getting up off the back (frames for a body
  dragged on its back). CMU has candidates for each except a dragged flail, which stays authored poses.
- **Sandbox.** The creature rig sandbox exposes the new modes and sequences for the Stalker. It also gets a kill preview
  that plays a Stalker `mauled` kill on a stand-in crew body.

## Capabilities

### New Capabilities

None. Every behaviour here belongs to capabilities that already exist.

### Modified Capabilities

- `creature-motion`: the hybrid predator gains a living stand, a sniff-search, a head snap, an upright charge, a lunge
  and strike, scripted root moves (drag, haul, shoulder-charge), and impact reporting. The frozen stand after a sweep is
  replaced.
- `creature-rig`: the sandbox requirement adds the Stalker's new modes, sequences and the kill preview.
- `infection-kills`: a `mauled` kill's attacker may be a rigged creature through the attacker interface, with its grips
  and holds meeting the same contact rules; `noticed` gains `orient`.

## Impact

- **Code:**
  - `src/actors/creature/hybridGait.ts` (new modes, scripted move, idle);
  - `src/render/fx/stalker.ts` (adapter surface);
  - `src/world/setpieces/freight/freightHunter.ts` (impact report, uses the new idle and search; no freight content);
  - `src/ai/npcKills.ts` (attacker interface);
  - `src/data/types/kills.ts` (`orient`; attacker joint names resolved through the creature's map);
  - `src/sandbox/creatureRigSandbox.ts`.
- **Data:**
  - `src/data/creatures/stalker/poses.json` (new poses and sequences);
  - `src/data/creatures/stalker/creature.json` (kill joint map, gait tuning);
  - `scripts/mocap.sources.json`, plus the baked packs it writes.
- **Docs and credits:** `docs/mocap-sources.md` gains the new CMU takes, and `CREDITS.md` already covers CMU.
- **Consumers (not in this change):** `ep02-freight-storage`'s Cutscene 1 ankle drag into the hopper, and the fan-pool
  blind kill. That change owns the level content, the cutscene staging and its sounds.
- **Unchanged:** creatures stay off the humanoid skeleton and motion capture (`creature-rig`). Existing `mauled` kills
  (R08, Lab B) keep their behaviour: `NpcActor` attackers are untouched by the interface.
