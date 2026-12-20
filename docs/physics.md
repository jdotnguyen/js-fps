# Physics

Rigid-body physics for severed limbs, pushable things and jointed deaths in Episode 3. The plan is the
`adopt-physics-engine` OpenSpec change (specs [`physics-world`](../openspec/specs/physics-world/spec.md), [`severed-debris`](../openspec/specs/severed-debris/spec.md) and [`physical-interaction`](../openspec/specs/physical-interaction/spec.md)), delivered in blocks that each
ship behind their own switch. The behaviour is specified in its `physics-world`, `severed-debris` and
`physical-interaction` specs. Ragdolls for every death are not planned: the parked `add-physics-ragdolls` change was
removed and is in git history. One scene uses a creature ragdoll: see Creature ragdolls (`ragdoll`) below.

## Engine

[Rapier](https://rapier.rs) (`@dimforge/rapier3d-compat`), chosen in Block 0. See "Block 0 result" in the change's
`design.md` for the trial, its scores, and why powered ragdolls use world-space pose driving rather than joint
motors.

The `-compat` package embeds Rapier's WebAssembly as base64 text, which makes the lazy `physics` chunk about 4.3 MB.
Rapier's bundler package (`@dimforge/rapier3d`) would ship a real `.wasm` file, but Node cannot load it (it lacks
`"type": "module"` and uses extensionless imports), and the tests must run the build the game ships. So the game
stays on `-compat`, and the build allows the `physics` chunk up to 4,500 kB instead of the general 1,500 kB
(`vite.config.ts`, `trim-startup-bundle` design D3). Switch when Rapier publishes a package that both Node and Vite
can load as is.

Gameplay code never imports Rapier. It talks to `src/physics/engine.ts`, a small engine-agnostic interface;
`src/physics/rapierAdapter.ts` is its only implementation and the only file that imports the engine. A few Rapier
details the adapter handles:

- Ball-joint angle limits and all joint motors go through Rapier's raw joint set: its typed wrapper only limits
  single-axis joints.
- Releasing a motor needs a zero force cap; zero stiffness and damping alone still drag the joint.
- Queries (raycasts, overlaps) see colliders as of the last step. Create or move colliders, then step, then query.

## Switches

Each feature has its own switch, stored in the settings: `debris`, `ragdoll`, `powered`, `interact`. `debris`,
`interact` and `ragdoll` are on by default (`PHYSICS_DEFAULT`); `powered` is off and does nothing. They were switched on
by the author without the planned playtest, step-time and memory measurements, so measure before relying on the budgets
below. A settings save records `PHYSICS_REVISION` (now 2). Switches saved without it (while everything defaulted off)
are ignored; those saved at revision 1, when `ragdoll` did nothing, keep every switch but `ragdoll`, which takes the
default. A URL flag overrides the switches for one session:

| URL | Effect |
| --- | --- |
| `?physics=off` | Every feature off. The engine is never downloaded. |
| `?physics` | Every feature on. |
| `?physics=debris,interact` | Exactly those features on. Unknown names log one warning. |

With every switch off the game behaves exactly as before. With a feature on, its fallback still applies until
the engine has loaded, and for good if the engine fails to load (one `[physics]` warning).

## How it runs

- **Loading.** `src/physics/load.ts` imports the engine when a level loads and any switch is on. It is its own
  bundle chunk (`physics`, about 1.66 MB gzipped), never part of the title screen. Nothing waits for it.
- **World.** `src/physics/world.ts` (`PhysicsWorld`) mirrors the level's player collision (`CollisionWorld`) as
  fixed boxes, so bodies hit exactly what the player hits. Every step it follows each box's `enabled` flag, so
  doors open and close for physics too. A door that closes on a body first moves the body out sideways. A
  player-only box (an `invisible_wall` with `playerOnly`) is never mirrored: it stops the player alone, so thrown
  props, debris and bodies pass through it as NPCs do.
- **Stepping.** One step per fixed simulation step, at the start of the in-play update, so a pause freezes physics
  and frame rate does not change how things fall.
- **Restarts.** New game, loads and death restarts rebuild the world empty, so nothing survives from the last
  attempt and nothing leaks.

### Handle lifetime

Body and collider handles belong to one engine. Both `PhysicsWorld.reset()` and `PhysicsWorld.destroy()` invalidate
them and move `world.generation` on. Anything that keeps handles stores the generation it made them in, compares it
with `world.generation` before touching its bodies, and drops them when it changed. Teardown can then dispose systems
in any order without calling into a freed engine.

## Severed debris (`debris`)

`GoreSystem` owns severed pieces, the 24-piece cap and the fade-out. How a live piece moves is up to a **debris
backend** (`src/actors/debrisBackend.ts`):

- `floorDebris` is the original ballistic model: gravity, spin, a bounce off the floor height, no walls. It runs
  with the switch off, before the engine has loaded, and in reduced gore.
- `physicsDebris` (`src/physics/debris.ts`) makes each piece a rigid body. Once the physics world exists, `main.ts`
  hands it to the gore system with `setDebrisBackend`. Pieces already in the air keep the model they started with.

A physics piece is a capsule from its first probe to its last, using the piece's radius (a ball for one probe, such
as a physical skull-and-flesh fragment from a burst head, since full-gore decapitations burst the cranium into multiple
fragments instead of detaching an intact head). CCD is on, so a shotgun-speed limb (up to 6.5 m/s) can't pass through
a wall. Its first four contacts with anything other than another piece are reported, each placed by a raycast along its
path, and leave marks where it actually struck (changes `gore-wall-spray`, `visceral-gore-overhaul`):

- a puddle and a spatter on the floor or prop top it lands on, at any speed, once per piece;
- a spatter on a wall it strikes at 1 m/s or faster, once per piece, stood in front of the wall's relief.

A piece that comes to rest without having marked a floor or top (a contact the engine never reported, or the floor
model) leaves its puddle where it lies. The floor model reports its first floor contact too. The marks are
photographic blood decals (`src/actors/bloodDecals.ts`): one instanced mesh over a 4 × 3 atlas of
`public/assets/textures/blood/` (spatters, puddles, downward wall drips and smears), a 256-decal ring shared with
multi-surface spray from player shots, limb severs and head explosions across walls, floors and ceilings, and kept
apart from the glass marks, so a fight never erases the blood from a scripted kill. Airborne arterial droplets also
stop on solid walls and stamp bounded droplet marks into the 160-slot drop-mark ring instead of passing through walls.
The landing thud still plays once, for the first contact. Marks respect the gore clip planes. Pieces sleep when the
engine says they're at rest, and at 6 s they're made static whatever their state: they cost nothing after that, and
new pieces still land on them. A restart drops the bodies and leaves the pieces lying where they were.

| Value | Setting | Where |
| --- | --- | --- |
| Mass | 7 kg per metre of length, at least 1 kg | `LINEAR_DENSITY` |
| Debris friction / restitution | 0.7 / 0.15 | `DEBRIS_FRICTION`, `DEBRIS_RESTITUTION` |
| Damping (linear / angular) | 0.05 / 0.6 | `debris.ts` |
| Level friction | concrete 0.8, metal 0.45, grate 0.95, rubber 1, water 0.2, glass 0.25 | `SURFACE_FRICTION` in `world.ts` |
| Smallest wall strike that leaves a spatter | 1 m/s (landings mark at any speed) | `WALL_MARK_SPEED` in `gore.ts` |
| Contacts reported per piece | 4 | `MAX_IMPACT_REPORTS` in `debris.ts` |
| Blood decals made in play | 256, oldest replaced | `MAX_BLOOD_DECALS` in `bloodDecals.ts` |

Rapier averages the two colliders' friction, so a limb grips concrete, skids on bare metal and slides on glass.
The satin `corridor_deck` has a topcoat friction of 0.45. The collider's optional `friction` overrides the substrate's grip while retaining its footstep sound. Glass still takes precedence.

## Research Wing fragments (`debris`)

The vault impact, Juggernaut roar and Security Lobby blast use a separate `physicsDebris` backend for metal
impacts. The `spineDebris` set piece owns one instanced mesh per burst. Flat pieces supply centred box half
extents so the fragments tumble on edge and settle on a face. The boxes use CCD, friction 0.54 and restitution
0.32. Each burst releases its bodies when all pieces sleep or reach the six-second cutoff. Reset clears the
meshes and bodies. With debris physics off, the same pieces use `floorDebris`. Skips and loads use a seeded
resting layout without replaying impacts or the flash.

## Physical interaction (`interact`)

**Pushing.** `PlayerPusher` (`src/physics/interaction.ts`) is an invisible kinematic capsule that follows the
player's feet: 1.7 m tall, 0.12 m wider than the player's own collision. It shoves dynamic bodies aside, and
nothing comes back from it, so a limb underfoot never slows, blocks or lifts the player. Because it is wider than
the player's collision, it reaches a physics prop first, and the player pushes the prop rather than stopping at it.
Pieces locked in place after 6 s wake up for another 2 s when the player comes within about 1 m of them.

`PlayerPusher` is a `BodyPusher` sized for the player. A set piece's creature gets a `BodyPusher` of its own through
`SetPieceInstance.setPhysics`, which the session calls only once the engine has loaded with `interact` on: the
freight Stalker's is 0.84 m wide (its 0.72 m body plus the same margin), 1.85 m tall and 1.45 m crouched, follows its
root, and is removed on a checkpoint restore and when the scene is disposed. Like the player's, it is never pushed
back, so the creature's path is the same with physics on or off (stalker-weight-and-clearance D7). A capsule lower than
its width sinks into the floor so its top stays at the height asked for.

**No stomp.** The player's stomp was removed on 2026-12-02 (change `player-crouch`); C is crouch.
`BodyDamage.applyToCorpse` and `Humanoid.stompHit` are still there but nothing calls them.

**Physics props.** A level prop marked `"dynamic": { "mass": 40 }` becomes one rigid body built from its own
collision boxes (`PhysicsProps`). Unmarked props never move. The body's pose is written back every step through
`Level.setPropPose`, which moves the prop's meshes and its player-collision boxes together, so the player and
enemies collide with it where it is now. The static physics copy of those boxes is left out
(`PhysicsWorld.exclude`). A dynamic prop isn't merged into its room's mesh, so it costs its own draw calls; mark
only a few. Restarts put props back where the level placed them. With the switch off, a marked prop stays
static like any other.

**Loose props.** Small dressing is marked `"dynamic": { "mass": 0.4, "loose": true }`. Its boxes shape the rigid
body but never enter `CollisionWorld`, so the player, enemies and the navmesh pass it standing or fallen: a flask on
the floor never snags a scripted walk. It still lands on the level mirror and other bodies, and has CCD so a thrown
one can't pass through glass. With the switch off it just stands there. Because nothing stops a body walking through
it, place a loose prop beside a walk, not across it.

- Each loose prop costs about two draw calls plus its shadow, so keep a room to around ten. Build its mesh with one
  part per material (`addMerged` in `kit/labWing.ts`).
- Place it flush on its support. `src/physics/labB.test.ts` checks that nothing in Lab B moves on its own.
- Dressing that nothing can reach doesn't need a body: `lab_item` takes `"fixed": true` and merges into the room.

**Knocks.** A kill beat's `{ "t": 0, "do": "knock", "reach": 0.9, "strength": 1 }` event (`data/kills.json`) makes
the victim knock over loose props for the rest of that beat: each one that comes within `reach` m of them over the
floor is hit once, out to its side of their path and a little ahead and up, high enough to topple it
(`KNOCK` in `interaction.ts`; strength 1 is about 1.6 m/s). Skipped and restored kills knock nothing, and neither
does a session without the switch. A restart stands everything up again; so does loading a save made after the kill.

Lab B no longer uses the knock (voss-death-scene §5): see "Sweeps and tips" below.

A claw swing knocks with `style: 'swing'`: what is within reach of the claw goes along the swing, a little away from
the claw and up (`SWING_KNOCK`). Each swing of the freight Stalker's flail does this at its claw (1.1 m, strength 2.4).

**Impact sounds.** A dynamic prop with `"sound": "cart" | "glass" | "metal" | "thud"` is heard when it hits something;
without one it is silent. `PhysicsProps` reports any step in which such a prop's velocity changes by more than
`IMPACT_NOISE`, gravity apart, and `physicsDebris` reports each severed piece's first impact (a wet thud, with the
`debris` switch). `ImpactAudio` (`src/audio/impacts.ts`) turns a report into a sound: nothing below 0.5 m/s, louder
with speed, a separate recording for a cart crash (2.2 m/s and up) and a hard glass drop, a short rest per object, six
voices at most, silent past 16 m. What a sweep or a tip throws plays at ×0.35 for 1.5 s (`SCRIPTED_DUCK`), under the
kill's own designed crash; a kinematic prop makes no impact sounds of its own. Clips are built by `npm run impacts:generate` from the CC0 downloads in
`../audio-src/physics/`. A `dish` (the R08 kidney dish) clinks like `metal` and, landing hard, spins down to rest.

**Kinematic props.** `"dynamic": { "mass": 30, "kinematic": true }` makes a scripted body: physics never moves it, and
whatever rests on it rides along or is shoved when a script moves it (`PhysicsProps.drive`, with
`Level.setPropPose` for its meshes and collision). Its collision stays in `CollisionWorld`, so it is still an
obstacle. Without physics the script moves it the same way. The two R08 instrument carts are
(openspec changes `livelier-cart-slam`, `priya-cart-throw-death`).

**Bursts.** A kill's `slam` event can carry `"burst": { "reach": 0.5, "strength": 1.3, "up": 0.45 }`: when it lands,
every loose prop whose centre is within `reach` m of the impact is thrown once, up and away, mostly along the slammed
prop's long axis and partly toward the kill's glass (`BURST` in `interaction.ts`; strength 1 is about 2.5 m/s at the
impact, less at the edge of the reach). Things below the impact, on a shelf, go out rather than up. The same slam can
carry `"prop"` and `"jolt": { "slide": [x, z], "yaw": 2, "rock": 3.5, "edge": 0.275 }`, which rocks the prop it
lands on about its bottom edge and leaves it slid and turned; the slam's mark moves with it. `"windup"` sets that
slam's own wind-up. Skipped and restored kills throw and move nothing.

**Layouts.** A prop can carry `"after": { "group": "r08_cart", "pos": [...], "quat": [...] }`: a kill's
`{ "do": "layout", "prop": "r08_cart" }` event puts every prop of that group there, at rest and silent, but only in a
skipped or restored kill, so the scene shows the aftermath a played one leaves.

R08 (`priya-cart-throw-death`): the creature throws Priya into the first cart (`r08_cart`, nine loose instruments in
`r08_cart_load`), which tips over onto its side away from the glass, and on its way to her it knocks over the second
cart (`r08_cart2`, three in `r08_cart2_load`) the same way. Both are `tip`s, so they fall on the same frames with
physics on or off. The instruments' `after` poses are recorded from a headless played kill:
`R08_RECORD=1 npm test -- src/physics/r08.test.ts` writes them into `R08.json`, and the same file checks a played kill
lands them near there. Re-record them when the tips, their bursts or the items change. The kill's `still` beat lays
out all four groups, so a skip at any beat leaves the same end state.

**Sweeps and tips** (voss-death-scene D8-D10). A kill's `sweep` event (`{ "from": mark, "dir": [x, z], "reach",
"strength", "group" }`) throws the loose props within `reach` of the mark along `dir` (`BurstOptions.dir`: a burst
aimed one way, spread a little outward, `BURST.spread`). A `tip` (`{ "prop", "s", "edge", "keys", "burst", "group" }`)
sends a kinematic prop over to its `after` pose in `s` seconds (`src/ai/killTip.ts`): a yaw about its origin, a roll
about its bottom edge `edge` m toward the fall, and the slide left over; by default the roll speeds up like a fall.
It moves through `moveProp`, so with physics off it falls on the same frames to the same pose. As it starts, its
`burst` throws what stands on it the way it falls. With physics off (no `PhysicsProps`), a sweep or a tip lays out its
`group` instead, at that moment. Skipped and restored kills do neither; their `layout` events lay the groups out.

Lab B: the seven things on the top of the bench beside Dr. Voss are loose, and her sweep throws the two under her hand
(group `labb_bench`). The `prep_cart` is kinematic (`labb_cart`, an obstacle like R08's) and goes over to the west as
she lunges for the glass; its nine items are loose (`labb_cart_load`). The `after` poses of both groups are recorded
from a headless played kill (`src/physics/labB.test.ts` checks a played kill throws exactly those). Re-record them when
the sweep, the tip or the items change. The shelf above the bench and the far bench keep fixed `lab_item` dressing.
Lab B has 16 loose props, over the guide of ten: the seven on her bench add about two draw calls each.

**Scene throws** (ep02-breach-hide-polish D4). A sequence's `propThrow` step (`{ "id", "from", "strength", "tumble":
"tip" | "roll", "s" }`) throws a named prop with an `after` pose away from `from` (`Level.throwProp`,
`src/world/propThrow.ts`). With `interact` on, a `dynamic` prop is released into a dynamic body (`PhysicsProps.release`)
with an impulse of `strength` m/s (at most `THROW.maxSpeed`): a `roll` stays low and slews, a `tip` lifts a little and
is hit above its centre so it goes over its bottom edge. It lands where physics leaves it. With the switch off it
tumbles over `s` seconds on a scripted track (`planTip`) to its `after` pose. Either way its own impact sounds are ducked
like a sweep's (`prop:thrown`), under the scene's designed crash. `"instant": true`, and a skipped step, put it at its
`after` pose at once, silently, and a scene's restore lays thrown props out that way. The step is refused while the
prop overlaps the player. The Research Spine's two commercial carts, its transfer cart and the transfer cart's two cases
are thrown so by the hide scene's juggernaut beat (`src/world/spineThrow.test.ts` runs the scene's throws with physics on
and off). A box sliding on the floor with `PROP_FRICTION` goes about 8 m at 12 m/s, so aim a long throw at where it
should stop.

## Hale in the flooded relay (`ragdoll`)

Episode 3 takes over Hale’s pose when the ocean window bursts. After his last reach, the session module
`src/app/episodes/ep03/relayFlood.ts` hands the current skeleton to `WaterRagdoll`. The existing humanoid trial
rig supplies 14 dynamic bodies and their joint limits. Before each fixed Rapier step, each body samples the local
current and water depth. `src/world/waterMotion.ts` applies buoyancy and drag relative to that flow. Angular
damping takes the speed out of the limbs. The torso has more lift than the shoes and head.

The water level is the room’s standing water. The current is authored for this sealed volume. Neither the
whitewater nor the glass fragments displace water in the room. With ragdolls off or unavailable, the cast
rig continues into a drifting pose. A post-flood load starts from that pose and resumes simulation when
available. Reset and disposal release the body and its joints. See the Surface Relay check in `docs/PLAYTEST.md`.

## Creature ragdolls (`ragdoll`)

`CreatureRagdoll` (`src/physics/creatureRagdoll.ts`) turns a `CreatureRig` limp: a few dynamic bodies over its bones,
each one or more capsules or balls, joined by ball joints limited about the creature's own axes at rest or by the rig's
own hinges (elbows, knees). It starts from the pose and velocity the creature has, and each frame `sync` puts the root
where the root body is and each other bone where its body is, as a layer over no pose, so `rig.update` still runs its
clamps, twist helpers and springs. Bones without a body (neck, collarbones, hands, fingers, toes) keep their rest pose
inside the body they belong to. The whole body shares one no-collide group (14), so overlapping parts never push each
other apart. Two helpers shape a fall without scripting it: `reach` drives chosen joints toward angles for the first
seconds, then lets go, and `steer` turns chosen bodies toward a way of lying for the first moments. A ragdoll has
settled when every body sleeps or `maxSeconds` have passed; its owner then disposes of it and the pose stays. It keeps
the world's generation (Handle lifetime above), so a restart or teardown in any order is safe: `sync` then returns false.

A set piece gets ragdolls through `SetPieceInstance.setRagdolls`, which the session calls once the engine has loaded with
`ragdoll` on, apart from `interact`. The one user is the Conservatory's burning Stalker (ep03-conservatory-blackout D18;
its shapes, limits and fall in `src/actors/creature/stalkerRagdoll.ts`). Without the switch, before the engine has loaded,
and on a restore, it lies in the pose a recorded fall came to rest in: `stalkerRagdoll.test.ts` with
`STALKER_RAGDOLL_RECORD=1` writes it (`dead_sprawl`) into the Stalker's poses and prints the root's turn and offset for
`TANK_BLAST.lie`. Record again after changing its shapes, limits or fall.

| Value | Setting | Where |
| --- | --- | --- |
| Stalker bodies | 14 (hips, two spine, head, two each per arm, three per leg) | `STALKER_RAGDOLL` |
| Density / friction | 1000 kg/m³ / 0.8 | `STALKER_RAGDOLL` |
| Damping (linear / angular) | 0.1 / 0.8 | `STALKER_RAGDOLL` |
| Longest fall | 5 s, then its bodies go | `maxSeconds` |
| Arms held raised ahead | 2.5 s | `stalkerFall` |
| Hips steered face down | 0.8 s | `stalkerFall` |

## Debug view

With `?debug`, the lil-gui panel has a **Physics** folder: tick **show colliders** to draw them over the scene.

| Colour | Meaning |
| --- | --- |
| Grey | Level collision (open doors are hidden) |
| Green | Active body |
| Blue | Body asleep |
| Amber | Frozen body (a settled corpse made static) |
| Violet | Kinematic body (follows animation) |

The folder also shows the engine version and the step time (average and peak over the last 2 s), to compare with
the budget of 1.5 ms average and 3 ms peak at High on the target desktop PC.

## Sandbox trial

`/sandbox/actors.html?physics` runs the Block 0 trial in the actors sandbox: **J** throws a severed limb at a wall,
**K** shoots a shambler on the stairs, **L** spawns a powered shambler (again to shove it), **B** runs the timing
bench (6 ragdolls and 24 limbs), **X** clears. It uses the procedural body only.

## Tests

`src/physics/*.test.ts` run Rapier headlessly in Node: the adapter, the trial ragdoll cases, switches, loading,
the collider mirror (walls, doors, a door closing on a body), the fixed step, and leak-free restarts.
`src/actors/creature/stalkerRagdoll.test.ts` drops the Stalker's ragdoll out of a run onto a floor and checks it comes
to rest on it, frees every body, and survives a world reset.
