# Design

## Context

See proposal.md (Why) and the delta in `specs/flooded-tunnel/spec.md`.

Today the only `spawnGroup r09_tunnel` is the second step of `tunnel_enter` (`src/data/sequences/action_tunnel.json`),
fired by `trig_r09_enter`, a box that starts at x = 6.3, right past the R07–R09 door at x = 6. `r09_floor_1` is a
`floor` spawn at (13, -1.2, 44), so it gets the `stand` start (`src/ai/enemyDirector.ts`, `spawnFrom`) and appears
already standing about 7 m down a straight, lit sightline from the doorway. The other three points of the group are past
the bend at x ≈ 16 and appear out of view, so only this one is noticed.

The door is opened by `medlab_door` (on `door:denied` for `D_R07_R09`, requires `sec_done`, unless `medlab_open`):
squad regroup, Okafor walks to the panel, `render:warm R09`, his line, the `biometric` task (waits), `doorState open`,
more lines, `setFlag medlab_open`.

Facts that constrain the approach:

- **Group state is not saved.** A death restart or load calls `EnemyDirector.reset(cleared)` (`src/ai/enemyGame.ts`),
  which sets every group back to untriggered unless it was already cleared. After a restart, nothing spawns the group
  unless a sequence triggers it again.
- **`medlab_door` never runs again once `medlab_open` is set**, and that flag is saved. So a restart or load past the
  door opening, or the `r09` debug jump (`src/app/session.ts`, `cp_flooded` with `medlab_open: true`), cannot rely
  on it.
- **A level trigger fires once per session.** A death restart or a load from the pause menu does not re-arm it (only
  `Level.resetToData`, a load from the title, does), so `trig_r09_enter` cannot be relied on after a restart. Found
  in play while checking this change; the first version of D2 assumed otherwise.
- **`cp_flooded` is a position checkpoint at (6.9, 0, 44)**, inside `trig_r09_enter`. It is reached as Jay steps in,
  while `tunnel_enter` is running (that sequence is `resumeFromCheckpoint`).
- **`spawnGroup` warns when the group is already triggered** (`src/script/actions.ts`), and the tunnel tests in
  `src/script/action.test.ts` assert `noWarnings`.
- **The spawn splash is water only.** `enemy:spawned` → `waterFx.land` disturbs the water and fires the splash
  callback. Behind a shut door, the ripples settle in a few seconds.
- **Hearing goes by walking route** (`hears` with `routeLength` over open doors). A dormant enemy behind the shut
  door does not hear Jay in R07, and `r09_floor_1` is more than 4 m (footstep range) from the door anyway.

## Goals / Non-Goals

**Goals:**
- The group exists, dormant and settled, before the door starts to open on the first pass.
- Every way into the tunnel with the group not yet spawned in this run (restart, load, debug jump) still spawns it.
- No new warnings on a normal playthrough.

**Non-Goals:**
- The rise from the water in `flooded-tunnel` ("Tunnel encounters use the water"). Floor spawns keep the `stand` start.
- Changing which enemies are in `r09_tunnel`, where they stand, or the valve sequence's `despawnGroup`.
- Saving spawn-group state.

## Decisions

### D1. Spawn the group at the start of `medlab_door`, beside `render:warm R09`

Put `spawnGroup r09_tunnel` immediately before the `render:warm R09` emit, ahead of Okafor's line and the biometric task.

- That is several seconds (a line plus the panel task) before the door opens, so the splash ripples have settled and
  the zombie is still, as if it had always been there.
- Warming R09 after the spawn means the frame that warms the room also covers the new body.
- Alternative: spawn just before `doorState open`. That gives the AI less time to tick, but the ripples would still be
  spreading as the door slides open, which can read as the zombie having just appeared. Rejected.
- Alternative: spawn at level start (`active: true`). The group would tick AI and count toward the 8-enemy cap from
  R01 on, and the valve sequence's `despawnGroup` stays the only cleanup. Rejected.

### D2. Make a repeated `spawnGroup` quiet, and keep it in `tunnel_enter`

`spawnGroup` gets an option, `unlessSpawned: true`, that treats an already-triggered group as expected: no spawn, no
warning. An unknown group still warns. `tunnel_enter` keeps its `spawnGroup r09_tunnel` step with the option.

- First pass: `medlab_door` already spawned the group, so the step does nothing.
- The `r09` debug jump: the step spawns the group as Jay is placed.
- Restarts and loads are covered by D4, not by this step.
- The host's `spawnGroup` returns only `false` for both "unknown" and "already triggered". A host query,
  `hasSpawnGroup`, tells them apart.
- Alternative: a saved flag (`tunnel_group_out`) set in `medlab_door` and checked with `if` in `tunnel_enter`.
  Rejected: flags are saved and group state is not, so after a restart the flag would say the group is out when it
  is not.

### D4. Spawn the group again from a restore sequence

`tunnel_restore` (in `action_tunnel.json`) runs on `game:mode` playing from the title, which a death restart also
re-runs, when `medlab_open` is set and `valve_done` is not. Its one step is the quiet `spawnGroup r09_tunnel`.

- The enemy director's `game:restarted` reset is registered before the sequence manager's, so it runs first and the
  restore's spawn survives it.
- A pause and resume re-runs nothing. A saved `group:r09_tunnel = cleared` keeps the group dead.
- The group appears as play resumes, not as Jay walks in.
- Alternative: re-arm level triggers on a restart. Rejected: it changes every one-shot trigger in the level, and a death
  inside the entrance box would still not fire it.

### D3. Leave the splash as it is

The early spawn's splash plays behind the shut door while Okafor talks. It is quiet and partly covered by his line, so
no special case. If the browser check shows it as a distraction, drop the splash for spawns that happen beyond a
closed door. That is a later tweak, not part of this change.

## Risks / Trade-offs

- [The dormant zombie wakes before the door opens, for example from a gunshot heard through another route] → Hearing
  needs a walking route, and R09's only other way in is the R10 door, which is shut until the valve. Checked in play:
  `r09_floor_1` is still `dormant` at its spawn point when the door has opened.
- [`r09_vent` emerges as soon as it spawns] → Seen in play: behind the shut door it climbs out, and it and
  `r09_floor_2` walk toward the bend, then idle, out of view of the doorway. Accepted unless the fight reads too tame.
- [The group counts toward the enemy cap a few seconds earlier] → The group is 4 enemies against a cap of 8, and it
  would have spawned seconds later anyway. All 4 were out when the door opened in play.
- [A restart puts Jay on the landing with the group just spawned] → It spawns during the restart's fade (D4).

## Migration Plan

None. This changes sequence data, one step option and one host query. Saves are unaffected because group state is not saved.
