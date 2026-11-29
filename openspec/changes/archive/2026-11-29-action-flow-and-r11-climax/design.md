# Design

## Context

See `proposal.md` for motivation and scope. This change depends on `add-rusher-monster` landing first so the `rusher` enemy variant is registered in `src/data/enemies.json`, `src/data/body-models.json`, `ENEMY_VARIANT_IDS`, and `SPAWN_VARIANTS`.

Key engine facts verified in the codebase:
- `src/physics/interaction.ts` (`PhysicsProps`) manages loose Rapier rigid bodies (`dynamic: { mass, loose: true, sound: "metal" }`) with CCD, floor/wall bouncing, `ImpactAudio` velocity-delta clatter, `PlayerPusher` underfoot nudging, and zero `CollisionWorld`/navmesh obstruction (`docs/physics.md`).
- `src/world/kit/slice.ts` (`ceiling_vent`) currently simulates `ventGrate:set { id, state: "fallen" }` with a scripted gravity loop (`vy -= 9.81 * dt`) and no Rapier body, paired with `ruptured_duct` (`src/world/kit/labWing.ts#L681`) for a recessed ceiling duct cavity.
- `src/world/setpieces/` owns room-specific cinematic mechanisms so `src/world/level.ts` never names a room or scene (enforced by tests).
- `R06` already has `trig_r06_enter` (`[[-5.7, 0, 26.3], [1.7, 2.6, 29.7]]`) immediately south of `D_R05_R06` (`x = 0, z = 26`), unused by `cover_me` (`trig_r06_door` at `z = 34.3..37.7`).
- `R11` (`x = 30..42, z = 34..46, height = 5.0`) already has 3 lighting banks (`r11_bank_1a/b`, `2a/b`, `3a/b`), 3 ammo caches (`ammo_r11`, `ammo_r11_b`, `ammo_r11_c`), and connects north via heavy bulkhead `D_R13d_R11` (`x = 36, z = 34`) straight into `R13d` (`z = 30..34`, clear corridor).

## Goals / Non-Goals

**Goals:**
- Give breakable ceiling vents (`ceiling_vent`) and new recessed wall service panels (`wall_vent`) real Rapier rigid-body launch/tumble physics when blasted open, with seamless `?physics=off` and `instant` restore fallbacks.
- Deliver a non-locking, physically grounded ceiling-grate claw ambush at `R06`'s entry (`trig_r06_enter`) that preserves `R05`'s no-fight rule and `cover_me`'s legs lesson.
- Relax `r10_ambush` player locks (weapons usable, slow move, clamped look, immediate release on slam/sever) and trim `valve_turn`'s initial wheel wait without violating any `flooded-tunnel` choreography invariant.
- Turn `R11 Power Bay` into a crisp 3-phase wave-gated holdout with physical break-ins and a Phase 3 `rusher` bursting through the opening `D_R13d_R11` bulkhead.

**Non-Goals:**
- Changing `R16` arrival terminal framing or `R16b` corpses (shelved).
- Adding new VO recordings (existing squad lines and barks cover every beat).
- Changing `R05` into a combat room (`R05` stays strictly tension/audio-only).

## Decisions

### D1. Latched-to-loose Rapier rigid bodies for `ceiling_vent` and `wall_vent`
Extend `PhysicsProps` (`src/physics/interaction.ts`) and `Level` prop wiring so a vent grate or wall service panel can register a latched loose physics body (held kinematic/sleeping in its recessed frame until released) and expose a `release(id, impulse, spin)` path triggered on `ventGrate:set { id, state: "fallen", instant: false }`:
- **Physics on:** Switches the body to dynamic with CCD enabled, applies an outward/downward linear impulse (`~3.5–5.5 m/s`) plus off-center torque so the grate flips and bounces physically off pipes, machinery, walls, and the floor, emitting `ImpactAudio` (`metal`) clatters and remaining kickable by `PlayerPusher`.
- **Physics off (`?physics=off`):** Runs the existing lightweight ballistic drop + `grateClatter` SFX fallback.
- **Instant (`instant: true`):** Places the grate silently in its deterministic settled floor pose (and freezes/sleeps the physics body there) so checkpoint restores and skips are silent and identical.
- **New `wall_vent` kit (`src/world/kit/slice.ts`):** Mirrors `ceiling_vent` for vertical walls — builds a recessed dark steel duct housing (`~0.85 m x 0.95 m`, `0.35 m` deep interior box so looking in shows real depth, never a flat wall) framed in steel with a latched heavy louvered service panel that blasts outward into the room on `ventGrate:set { id, state: "fallen" }`.
- **Upgrades `r06_vent` for free:** Because `r06_vent` already uses `ceiling_vent`, it automatically gains real Rapier tumbling physics during `cover_me` too.

### D2. `R06` entry ceiling-claw ambush setpiece + `playerDamage` action
- **Room props (`R06.json`):** Place a sealed `ruptured_duct` (`y: 3.45`) + `ceiling_vent` (`id: "r06_entry_vent"`, `ceiling: 3.45`, `size: 0.64`) over the `D_R05_R06` entry lane (`x = 0.0, z = 27.6`), inside `trig_r06_enter`.
- **Setpiece (`src/world/setpieces/r06CeilingClaw.ts`):** Follows the Lab B setpiece pattern (`src/world/setpieces/index.ts`, zero room names in `level.ts`). Listens for an event (`setpiece:r06_claw`) emitted by `r06_threshold_ambush`: builds a dark mutated forearm + clawed hand mesh hidden inside the recessed duct mouth, lunges it down ~1.1 m over `0.16 s`, sweeps it rapidly across the upper lane over `0.24 s` with sparks/dust particles, then retracts it up into the dark duct over `0.32 s` and hides it. Cleans up and resets cleanly on `level:reset`.
- **Non-lethal damage action (`playerDamage` in `src/script/actions.ts`):** Add a minimal sequence action `playerDamage { amount: number, minHp?: number, source?: TargetRef }` that applies damage through the player vitals/damage-feedback path clamped so resulting HP is at least `minHp` (e.g. `amount: 18, minHp: 15`) — giving real red flash, hit direction, and audio feedback without ever causing an unfair scripted death.
- **Sequence (`r06_threshold_ambush` in `action_contact.json`):** Triggers on `trigger:r06_enter` (`requires: "contact_done"`, `unless: "r06_ambush_done"`), sets `r06_ambush_done`, blasts `r06_entry_vent`, triggers `setpiece:r06_claw`, plays `ventCoverBurst` + creature shriek/slash SFX + `cameraShake`, applies `playerDamage { amount: 18, minHp: 15 }`, with **no `playerControl` lock**. `action_restore.json` sets `r06_entry_vent` `fallen instant` when `r06_ambush_done` is set.

### D3. Relax `r10_ambush` locks and tighten `valve_turn` wheel hold
- In `action_tunnel.json` (`r10_ambush`):
  - Replace `{ move: "locked", look: "locked", weapons: false, interact: false }` with `{ move: "slow", look: "free", weapons: true, interact: false }` paired with the brief `0.35 s` `playerFrame` snap toward `anchor:r10_porthole` followed by `playerClampLook` (~55° cone around `r10_porthole`) during the pry so the scare still frames the blades while letting Jay shoot and backpedal.
  - Move `playerFrame { clear: true }` and `playerControl { reset: true }` up immediately after `npcSever` + `cameraShake` (line ~859), before the `1.6 s` wait and `flood_okafor_03`, cutting ~2.4 s of post-scare freeze.
- In `action_tunnel.json` (`valve_turn`): shorten the initial `3.0 s` silent hold after `valveTurn` (line 200) to `1.6 s`, keeping every spec-required beat (squad placement behind Jay, red beacon sweep, klaxon, far scream, run, squad fire, door slam, free aftermath) intact.

### D4. `R11 Power Bay` 3-phase wave-gated climax & `D_R13d_R11` rusher breach
- **Break-in architecture in `R11.json`:**
  - `r11_vent_ne`: `ruptured_duct` (`sealed: true`, `y: 4.35`) + `ceiling_vent` at `(37.4, 0, 36.6)` (clear of `power_generator` at `x=39.5` and `D_R13d_R11` aisle!).
  - `r11_vent_sw`: `ruptured_duct` (`sealed: true`, `y: 4.35`) + `ceiling_vent` at `(35.2, 0, 43.2)`.
  - `r11_alcove_se`: recessed `wall_vent` on the south/east service wall clear of `gas_cylinder` / `platform_trolley` (e.g. south wall at `(37.0, 0, 45.9)`, facing north into the bay, or west/south clear bay wall — verified against `R11` prop bounds & `>= 1.2 m` aisle checks).
- **Spawn points (`R11.json` + `R13d.json`):**
  - `r11_wave_1` (2 shamblers): `r11_spawn_ne1` (`ceiling`, `start: "drop"`, under `r11_vent_ne`) + `r11_spawn_sw1` (`ceiling`, `start: "drop"`, under `r11_vent_sw`, spawned staggered 2.5 s later as a second sub-group or delayed spawn).
  - `r11_wave_2` (3 enemies): `r11_spawn_alcove` (`vent`, `variant: "shambler"`, `hp: 95`, `look: "lab_creature"`, right inside `r11_alcove_se`) + 2 staggered shamblers from `r11_vent_ne` / `r11_vent_sw`.
  - `r11_wave_3` (1 `rusher`, in `R13d.json`): `r13d_bulkhead_rusher` at `(36.0, 0, 31.8)` (`kind: "floor"`, `variant: "rusher"`, `group: "r11_wave_3"`, `active: false`), directly north of `D_R13d_R11` (`x = 36, z = 34`).
- **Sequence choreography (`r11_power_bay` in `action_climax.json`):**
  1. Phase 1 (`r11_bank_1a/b` stabilize): `ventState r11_vent_ne fallen` + `ventCoverBurst` + `cameraShake` -> `spawnGroup r11_wave_1a`, 2.5 s later `ventState r11_vent_sw fallen` + `spawnGroup r11_wave_1b` -> `waitGroup r11_wave_1a` + `waitGroup r11_wave_1b`.
  2. Phase 2 (`r11_bank_2a/b` stabilize): `ventState r11_alcove_se fallen` + `ventCoverBurst` + `cameraShake` -> `spawnGroup r11_wave_2` -> `waitGroup r11_wave_2`.
  3. Phase 3 (`r11_bank_3a/b` stabilize, beacons off, `r11:power_state online`): `heavyBulkheadOpen` + `doorState D_R13d_R11 open` -> wait `1.0 s` (bulkhead visibly parting) -> `sfx creatureCharge` + `sfx ambushSting` + `spawnGroup r11_wave_3` (`rusher` bursts through `D_R13d_R11`!) -> `waitGroup r11_wave_3` -> `r11_okafor_02` + `r11_giles_07` -> `setFlag r11_powered` + `checkpoint cp_r11_powered` + `emit r11:walk_to_train`.
  - Note: Keep `r11_power_cascade` untouched as the standalone debug preview sequence, and update `action_restore.json` so loading `cp_r11_powered` snaps `r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se` to `fallen instant`.

## Risks / Trade-offs

- **Staggered enemy pathing inside `R11`'s `12 m x 12 m` bay** → Limiting each wave to 2–3 enemies staggered by 2–2.5 s prevents doorway pileups and lets the existing `enemy-encounters` unreachable-group timeout guarantee `waitGroup` never soft-locks.
- **Spawned `rusher` in `R13d` pathing through `D_R13d_R11` while opening** → Wait `1.0 s` after `doorState D_R13d_R11 open` before spawning `r11_wave_3` (or verify `CollisionWorld` / navmesh opens `D_R13d_R11` on `doorState open` immediately so the `rusher` charges straight through the widening gap without snagging on the door collider).
- **Existing tests asserting `R11` has zero spawns (`slice01.test.ts`, `action.test.ts`)** → Update those assertions explicitly in tandem with the `transit-wing` delta spec so the test suite verifies the new 3-phase holdout, `>= 1.2 m` aisle clearance, and clean `cp_r11_powered` restore.
- **Physics draw-call and step-time budget** → Each breakable grate/panel is 1 merged mesh + 1 box collider (only 1 in R06 entry + 1 in R06 cover + 3 in R11, never active simultaneously across rooms), well within `docs/physics.md` budgets.
