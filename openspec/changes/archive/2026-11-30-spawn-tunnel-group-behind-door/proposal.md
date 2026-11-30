# Proposal

## Why

The first tunnel zombie in R09 (`r09_floor_1`) pops into existence in plain view. The `r09_tunnel` group spawns only
when the player crosses `trig_r09_enter`, just inside the R07–R09 door, so the player looks down the stairs into an
empty tunnel and then, a step later, sees a standing zombie appear about 7 m ahead with a splash.

## What Changes

- The `r09_tunnel` group spawns as Okafor reaches the R07–R09 biometric panel, several seconds before the door opens, so its enemies
  are already in place when the player first sees the tunnel.
- A new restore sequence, `tunnel_restore`, spawns the group on a restart or load after the door opened and before the
  valve is turned. Before this change the tunnel stayed empty after most such restarts.
- `tunnel_enter` keeps spawning the group for the `r09` debug jump.
- The `spawnGroup` sequence step gains an option that makes an already-spawned group a quiet no-op instead of a
  warning, so the fallback does not warn on a normal playthrough.
- No change to the rise from the water that `flooded-tunnel` describes (floor spawns break the surface and stand up).
  It is still unbuilt: floor spawns arrive standing with a splash. Out of scope here.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `flooded-tunnel`: adds a requirement that the tunnel group is in place before the R07–R09 door first opens, and is
  still there after a restart or load between the door opening and the valve.

The quiet `spawnGroup` option is an implementation detail of the sequence step (no spec describes its warning), so it
is covered in the design, not a spec.

## Impact

- `src/data/sequences/action_tunnel.json` (`medlab_door`, `tunnel_enter`, new `tunnel_restore`)
- `src/script/actions.ts` (`spawnGroup` step option), and its schema if steps are validated there
- `src/script/action.test.ts` (the medlab door and tunnel tests)
- `src/script/host.ts`, `src/script/gameHost.ts`, `src/ai/enemyDirector.ts` (the `hasSpawnGroup` host query)
- No level data, AI behaviour or save format changes.
