# Proposal

## Why

The Conservatory's stealth section does not hold up in play (feedback on commit `8e7cbe8`). The mist blinds the player,
the Stalker glides in one frozen pose, Giles slides along in a kneel, both of them wander the dome at random, and no
music plays. Nothing tells the player what to do except dialogue: the objective still reads "Climb to The Conservatory".

The section should be tense but easy to follow, for players who are here for the ride. This change rebuilds it around one
idea: cut the dome's grow lights to blow up the oxygen tank, so the player sneaks through the dark and the burning tank
lights the way out.

## What Changes

- **One task at a time, with markers.** The stealth becomes four steps, each with its own objective, marker and spoken
  line: cut the grow lights, reach the oxygen tank, open its valve, get to the breaker and throw it.
- **The dark dome.** Cutting the grow lights leaves two emergency spotlights, one over the north door facing south and one
  over the south door facing north. The floodlights outside stay on. The Stalker can always be made out. The lamps dying
  draw it toward the console, slowly enough for the player to get clear.
- **The tank kills it.** The open valve roars. The Stalker charges the tank and tears at it until the player throws the
  breaker from cover. At the tank it still hears the player, less well: one noise makes it growl, and a second breaks it
  off to charge before it goes back. The surge lights the oxygen and the tank blows. The power stays off: the fire lights
  the forest.
- **Two optional machines.** Overloading the electrical box by the console shocks the Stalker and slows it. Bursting the
  irrigation valve draws it there and covers the player's noise for a while. Neither is needed to finish.
- **BREAKING: the mist is removed**, with its whiteout, its 15 s noise cover and the bulkhead pressurization step.
- **Forgiving stealth.** The Stalker stops, turns and growls before it charges. Each step has its own checkpoint. Story
  difficulty gives it weaker hearing and one more warning. A mistake counts against the player for a while, and the next
  one while it counts brings a charge. Crouching on soil is quiet, and heard only right beside it.
- **It learns by ear.** The Stalker remembers where it heard the player, comes nearer when it hears them there again, and
  goes back once for a second look. It never knows where a silent player is.
- **Real movement.** The Stalker walks, listens, searches and charges with the movement it has in Episode 2. Giles gets a
  real crouched walk.
- **Set routes.** The Stalker walks one authored loop per step, stopping to listen, at least 7 m from the machine the
  player needs next. The loop passes once along the way to that machine and listens there only briefly. Giles holds one
  hiding place per step.
- **Music.** A dread track plays while sneaking, with a second layer while the Stalker hunts.
- **Clean doors.** The north and south doors of the dome lose their rusty surround.
- **A setting to turn objective markers off**, for every episode. It is on by default.
- **Fix:** `?jump=conservatory_stealth` leaves Giles standing in his idle pose instead of sneaking.

This replaces the roadmap's decision to keep the Conservatory fully lit. The Stalker's entrance still plays in full light.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `conservatory`: the stealth section's steps, light, noise rules, the Stalker's warnings and memory, its answer to the
  blackout, tank kill, optional machines, patrol, Giles's behaviour, music, doors, checkpoints and jumps. The mist
  requirements are removed.
- `hud-wayfinding`: objective markers can be switched off.

## Impact

- **Depends on `ep03-conservatory-overhaul`**, which must be archived first: this change edits requirements it adds.
- **Encounter:** `src/world/setpieces/conservatoryEncounter.ts`, `src/world/setpieces/conservatory/`,
  `src/app/conservatoryWiring.ts`, `src/app/stairwellCheckpoints.ts`, the jumps in `src/app/session.ts`.
- **Dome:** `src/world/kit/conservatory.ts`, `src/world/kit/palettes.ts`, `src/world/level.ts` (a room's ambient preset
  can be switched), room `C01_conservatory`, and the `stairwell` level's doors and checkpoints.
- **Characters:** `src/ai/npcs.ts`, `src/actors/animator.ts`, a new crouched-walk capture baked by
  `scripts/bake-mocap.mjs`.
- **Episode data:** Episode 3's `objectives.json` and `dialogue/conservatory.json`. Lines that mention the mist or the
  pressurized bulkhead are rewritten and re-recorded.
- **Shared:** `src/core/settings.ts`, the settings menu, `src/game/guidance.ts`, `src/data/difficulty.json`.
- **New audio:** two music loops and the sounds of the valve, the shock and the breaker.
- **Docs:** `docs/episode-roadmap.md`, `docs/PLAYTEST.md`, `CREDITS.md` and the episode's credits.
