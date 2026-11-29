# Design

## Context

See proposal.md for the motivation; the requirements are in `specs/body-model-streaming/spec.md`.

- `BodyModelLibrary.load` (`src/actors/bodyModelLibrary.ts`) fetches and prepares every entry of the merged table
  (`src/data/bodyModelFiles.ts`: `body-models.json` plus each `cast/<name>/body.json`, 20 models today). It runs from the
  title preload (`ITEMS.bodyModels`, `src/app/titlePrepare.ts`) or the session (`src/app/session.ts`, `adopt`).
- Bodies read their model synchronously: `new Humanoid(spec)` calls `ctx.bodyModels.get(spec.model)`
  (`src/actors/humanoid.ts:293`). A missing model gives a procedural body. Room NPCs are created up front by
  `src/ai/npcs.ts` `create`, the squad by `src/ai/squad.ts`, and enemies by `src/ai/enemy.ts` through `pick(variant)`.
- Rooms and scenes name characters by look and id. The model comes from the look (`src/actors/castLooks.ts`,
  `src/actors/squadLooks.ts`) or from a `model` field.
- `WarmBodies` (`src/actors/warmBodies.ts`) builds one sample body per model during loading so every body program
  compiles before play, then keeps the sample materials alive so three.js never frees those programs.
- `render:warm` (`src/app/session.ts:879`, change D40) already pre-uploads a room's textures and runs `compileForPlay`
  (KHR_parallel_shader_compile) ahead of its door during play.
- Doors open by proximity in `src/world/level.ts` (around line 2690, `doorAccessOpen`), and navigation asks
  `opensForActors`. `src/world/kit/doors.ts` `drawDoorStatus` paints the jamb screens from the door state.
  `level.ts` must not name a room or scene.
- Heins' textures were capped at 1024 px on 2026-11-29 (a direct fix outside this change, measured below), so no single
  model dominates any more. Her GLB is 9.8 MB, mostly mesh.

### Baseline after the Heins texture cap

Measured 2026-11-29: `npm run playtest:serve` builds, headless Chrome on an RX 7900 XTX,
`/?level=slice01&slot=scratch&nosplash&memprobe` at the default quality, `__memprobe.sample()` 3 s after
`[session] ready`. A post-load sample, not the churn run. Timings are from a local server, one run before and two after.

| | Before (4096 px) | After (1024 px) |
|---|---|---|
| `heins.glb` | 62.9 MB | 9.8 MB |
| GPU texture memory | 2,924 MB | 1,628 MB (-1,296 MB, -44%) |
| GPU buffer memory | 149 MB | 149 MB |
| Textures / programs | 619 / 143 | 619 / 143 |
| `texture-upload` stage | 2,304 ms | 1,275 and 1,061 ms |
| Load total | 16.6 s | 13.6 and 12.5 s |

### Prepare time per streamed model (task 2.4)

Measured 2026-11-29: `npm run playtest:serve` build, headless Chrome on the same machine, `?jump=r11` then the player
placed in R02 so every streamed model loads during play. The time is `prepareBodyModel` alone, from the `[body-models]`
log (from after the fetch).

| Model | Triangles | Prepare |
|---|---|---|
| heins | 149,776 | 719 ms |
| assistant | 22,740 | 118 ms |
| hale | 18,300 | 113 ms |
| office1 | 20,542 | 84 ms |
| guard1 | 13,235 | 80 ms |
| office3 | 21,492 | 75 ms |
| office2 | 19,988 | 67 ms |
| botanist3 | 5,738 | 30 ms |
| botanist2 | 5,041 | 26 ms |
| botanist1 | 4,982 | 22 ms |

Nine of the ten were over the 25 ms step budget; Heins alone stalled one frame for about 0.7 s.

**The split.** `prepareBodyModelSteps` is the prepare as a generator: its loops over vertices and triangles (skinning,
normalising, the hand auto-skin, grouping, building the pieces, the stump rings, the torso hulls) check the clock every
256 units of work and hand back once a slice is used up. `prepareBodyModel` runs it in one step, so the loading screen,
sandboxes and tests are unchanged, and the output is byte-identical however it is sliced (checked on seven models, and
`bodyModelSteps.test.ts`). During play the library runs one step per streamer turn with a 4 ms slice. Two more things
were moved onto turns of their own after measuring: the GLB parse (fetched off the main thread, then parsed on a turn,
since ten models arriving together otherwise parsed in one frame), and texture upload (one texture a step).

Re-measured after the split, the same build and route, four runs (`?jump=r11`, then the player put in R02 so all ten
streamed models load at once):

| | Before | After |
|---|---|---|
| Longest prepare step | 719 ms (heins, one step) | 4-5 ms (heins: about 120 steps) |
| Longest warm step (sample build, compile, body build) | not split | 23.7 ms (building Heins' body or sample) |
| Frames over 33 ms during the stream-in | 0.7 s stall | none |
| Frames of 33 ms (one missed vsync) | | 0, 0, 4 and 1 in the four runs, while Heins' bodies are built |
| Time from entering R02 to all ten ready | | about 6 s |

The remaining step near 20-24 ms is building a `Humanoid` on Heins' 150k-triangle model (about 9 ms of it cloning the
geometry, 15 ms `buildMeshes`), the same cost an enemy spawn pays in play. Splitting it means changing how a
`Humanoid` is built and is left out of this change.

### Memory (task 5.2)

Measured 2026-11-29, the same build and machine, `?slot=scratch&nosplash&memprobe`, sampled 3 s after `[session] ready`
with JS heap read after two forced collections (CDP).

| Post-load | JS heap | GPU textures | Texture memory | GPU buffer memory |
|---|---|---|---|---|
| New game | 87 MB | 607 | 1,587 MB | 147 MB |
| New game, `?bodyStream=off` | 85 MB | 619 | 1,602 MB | 149 MB |
| `?jump=r11` | 66 MB | 503 | 1,358 MB | 104 MB |
| `?jump=r11&bodyStream=off` | 85 MB | 655 | 1,611 MB | 152 MB |

A new game starts in range of every streamed model but Hale, so it saves little; a start late in the level saves about
250 MB of textures, 48 MB of buffers and 19 MB of heap.

The walk (debug jump to R11, the player put in R02 until all ten streamed models were ready, then R11 for 40 s, then R02
again, twice):

| | JS heap | GPU textures | GPU buffers | Programs | Texture memory |
|---|---|---|---|---|---|
| R02 before | 86 MB | 553 | 9,607 | 147 | 1,558 MB |
| R11, lap 1 (all ten released) | 73 MB | 496 | 9,461 | 147 | 1,366 MB |
| R02, after lap 1 | 89 MB | 555 | 9,714 | 147 | 1,558 MB |
| R11, lap 2 | 74 MB | 496 | 9,461 | 147 | 1,366 MB |
| R02, after lap 2 | 90 MB (+4.7%) | 556 (+0.5%) | 9,769 (+1.7%) | 147 | 1,562 MB |

Within the spec's tolerances (heap 10%, textures and buffers 5%), and no program built on the way back. The first run
found the body's bone texture outliving it (`Humanoid` never disposed its skeleton): 31 textures more after one lap.
`Humanoid.releaseAllButMaterials` now disposes the skeleton.

### Implementation notes

- D4 as built: a body-less NPC is not an `NpcActor` without a `Humanoid`. The NPC director keeps it as a waiting entry
  (where it is, its pose, infection, the scene steps given meanwhile) and makes the actor when its model is warm, with
  that state; a release turns the actor back into a waiting entry. Code that looks NPCs up by id already handled a
  missing actor, so nothing else needed a nullable body.
- The hold covers only a door that is fully shut (`open === 0`): a door still closing near the player reopens as before.

## Goals / Non-Goals

**Goals:**
- Load time for a jump or restore scales with the start area, not the cast.
- GPU and JS memory for cast and crew scale with what is near the player.
- No visible cost: no pop-in, no first-use compile while a body is visible, no frame over 33 ms from streaming.

**Non-Goals:**
- Streaming room geometry, props, materials, audio or the finale creature (`src/render/fx/juggernaut.ts`).
- GPU-compressed textures (KTX2). Considered and set aside for now; the 1024 px cap makes it unnecessary.
- Moving model preparation into a worker.

## Decisions

### D1. Resident or streamed is derived, with an explicit flag for the squad

A model is **resident** when it has enemy `variants`, a creature `rig`, or `resident: true` in its table entry. Every
other model is **streamed**. The squad's entries (bram, ruiz, sung, priya, and the mechanic and doctor bodies their looks
use) get `resident: true`. Priya is in many scenes and is kept resident for that reason.

*Alternatives:* an explicit list of streamed models, which new crew models would silently miss; or treating everything
as streamed including the squad, which would need a body swap on characters who never leave the player.

### D2. Range is door steps from the player's room, computed from a table built at level load

At level load a pure function builds `roomModels: room -> streamed model ids` from each room's NPC placements, resolving
looks to models the same way `npcs.ts` does, and `sceneModels: sequence -> streamed model ids` from each sequence's
placed characters. A tested helper gives the rooms within two steps of a room over the door graph (`doors.json`). Rooms
joined without a door (an open passage such as R01a and R01w) count as zero steps, because each is visible from the other.
In range = models of the rooms in reach, plus those of every running scene, plus those of any NPC whose current room is in
reach (an NPC that walks out of its authored room).

Two steps gives one full room of walking time to load. The largest streamed model is Heins at 9.8 MB, then the office crew at about 2.5 MB.

*Alternative:* room order in `level.json`. Rejected: it is not play order (R15/R16 come before R12/R13, R14 comes last).

### D3. A streaming driver owns load and release; the library gains per-model state

`BodyModelLibrary` gains `ensure(id)` (fetch, then prepare), `release(id)` and `state(id)`: `absent`, `loading`,
`ready` or `failed`. `load` becomes `loadSet(ids)`. A `BodyModelStreamer` in `src/app/` checks range every 0.5 s and on
every room change, starts `ensure` for models coming into range, and releases models that have been out of range for
30 s (hysteresis, so stepping back through a door costs nothing). It takes one step per frame, so a frame never does
two heavy jobs:

```
 fetch + GLB parse (async) --> prepare (one model per frame, after a yield)
   --> upload textures (initTexture, up to two per frame) --> compileForPlay(sample body)
   --> ready: build waiting bodies, lift door holds
```

`prepareBodyModel` is synchronous. Its cost per model is measured in task 2.4. A model over 25 ms gets split there.

### D4. Bodies using a streamed model are built when it is ready, and dropped when it is released

An `NpcActor` whose model is streamed keeps its logic, position, pose and scene state from level load, but its `Humanoid`
is created only once the model is ready. Until then it has none, which nobody can see, since its room is behind a held or
far door. On release the body is disposed and the actor keeps its state. When the body is rebuilt, it takes the actor's
current pose, placement, infection and blood.

A model is **pinned**, never released, while any body using it carries state that a rebuild cannot restore: lost limbs,
gore, a scene-driven pose in progress, or a corpse a scene made. Pinning is the safe way out. It costs memory and never
correctness.

*Alternative:* a placeholder procedural body that is swapped later. Rejected: it can be seen through glass doors and
portholes, and it doubles the bodies.

### D5. Warming a model as it arrives; programs outlive the model

Once a model's textures are uploaded, the streamer builds one `WarmBodies`-style sample for it, compiles it with
`compileForPlay` under the scene's lights, and then releases the sample's geometry. One **keeper** material per program is
kept for the session, as `WarmBodies` does, so releasing a model never frees a program and coming back costs no compile.
A released model's textures are disposed and their image data dropped. The keeper materials are never drawn.

### D6. The door hold is a predicate on the level, not a door state

`Level` gets `setDoorHold(fn: (doorId) => boolean)`. When it returns true, proximity opening, `opensForActors` and
navigation treat the door as closed, and the jamb screen draws the hold. The session supplies `fn`: "does a room on the
far side of this door, within range, use a model that is not ready or failed?". `level.ts` stays free of room names, and
the saved state, `doorStates()` and scene checks are unchanged.

Only `closed` doors that would otherwise open can hold. Locked, sealed and jammed doors keep their own screens.

`drawDoorStatus` takes a `holding` flag: amber (`DOOR_COLORS.jammed`), a rotating segment ring in place of the icon,
and `AUTHENTICATING…` in place of the state name. The screen redraws only while holding, as the blinking states do now.

### D7. Scenes wait instead of failing

A `doorState` step that opens a held door waits until the hold lifts, then applies. A sequence that places a streamed
character puts its models in range when it starts, and its first step that shows one waits until it is ready. Both waits
are bounded at 10 s. After that the step carries on, and a missing model is a procedural body with a warning, as with a
failed load.

### D8. The loading screen loads the start set only

The session works out its start room (new game, restore, `?jump`, `?seq`), then loads the resident set plus that room's
range set through the same `ensure` path. It warms them with the existing `WarmBodies` and lets the streamer take over
after the fade. The title preload (`ITEMS.bodyModels`) loads only the resident set, since it does not know the slot's
start room. The session adopts that and adds the rest.

The `[body-models]` log reports prepare time (from after the fetch), not time since the load began, and says `streamed`
or `resident`.

## Risks / Trade-offs

- [prepareBodyModel over the 33 ms frame budget for the biggest crew models] → measured in task 2.4, split there if over
  25 ms; the hold covers any delay.
- [A rebuilt body differs from the one that was released (pose, idle phase)] → it is rebuilt only out of view (two doors
  away), and pinning (D4) covers state that cannot be restored.
- [Programs compiled during play stall on drivers without KHR_parallel_shader_compile] → they compile while the model's
  rooms are still out of view, so a stall at worst lands one room early. The first-use compile report (session-loading)
  exempts streamed bodies only before they are visible.
- [A door holds visibly on slow storage] → the hold reads as a story beat ("AUTHENTICATING…"). Two steps of lead time
  should make it rare, and the playtest checks it with network throttling.
- [Memory measurements now depend on where the player is] → runtime-memory compares in the same room (spec delta).

## Migration Plan

Ship behind `?bodyStream=off` (every model resident, as today) for the first playtests, then remove the switch when the
change is archived. Rollback means flipping the default.

## Open Questions

- Exact amber shade and spinner style for the AUTHENTICATING screen: settled in the playtest (task 4.4).
- Building a `Humanoid` on Heins' model takes 20-24 ms in one step (see task 2.4's numbers): splitting it, or cloning
  its geometry a step ahead, if the playtest shows the one missed frame.
