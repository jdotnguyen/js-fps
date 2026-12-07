# Tasks: Episode 3 The Conservatory

> Per `lean-test-suite`, unit tests cover only imported-prop integrity, circular dome & pathway clearance bounds, encounter state transitions, 15 s mist masking logic, checkpoint restore, and disposal; visuals, foliage look, ocean glass, mist clouds, fire VFX, and audio pacing are verified in the browser.

## 1. Import 20 Conservatory Botanical & Bench Assets (`docs/imported-props.md`)
- [x] 1.1 Copy all 20 downloaded models into `../props-src/`, register them in `scripts/props.sources.json`, add trunk-only canopy colliders in `src/world/kit/importedProps.ts`, and record attribution in `CREDITS.md`.
- [x] 1.2 Run `npm run props` for all 20 IDs and verify `src/world/kit/importedProps.test.ts` passes with zero record or credits mismatches.

## 2. Circular Arboretum Dome Kit & Room (`C01_conservatory`)
- [x] 2.1 Implement `conservatory_dome` kit piece in `src/world/kit/conservatory.ts` (registered in `src/world/registry.ts`): circular `28 m` geodesic ocean-glass dome, outer perimeter walkway (`~2.4 m` wide), mossy forest bed + winding paths, circular overhead mist-sprinkler ring (`misterCycle.ts`), pressurized O2/heater tank manifold, and interactive Climate & Bulkhead Console hotspots.
- [x] 2.2 Add `C01_conservatory` (`deck: 8`, `y = 32 m`, `7 x 7` cells, `height: 14 m`), `D_S02_C01`, `D_C01_B01`, checkpoints (`cp_conservatory_entry`, `cp_conservatory_clear`), warm bright grow-lights, and all 20 imported props into `src/data/episodes/ep03/levels/stairwell/`.
- [x] 2.3 Add lean contract & clearance tests verifying `C01_conservatory` builds cleanly inside `loadLevel`, checkpoints resolve to their rooms, and perimeter + forest walkways clear a player capsule.

## 3. Conservatory Encounter Set Piece (`src/world/setpieces/conservatoryEncounter.ts`)
- [x] 3.1 Implement `conservatoryEncounter.ts` (registered in `src/world/setpieces/index.ts`): calm breather -> accidental walk-past blindness-reveal cutscene -> 15 s white-noise mist sprinkler masking -> bulkhead pressurization & quiet-window blind-Stalker one-hit-kill patrol -> O2 tank purge & ignition (`fire:ignite`) unlocking `D_C01_B01`, plus checkpoint restore and `level:reset`.
- [x] 3.2 Add lean unit tests in `src/world/setpieces/conservatoryEncounter.test.ts` covering state progression, 15 s mist masking vs. quiet-window alert, tank detonation unlock, checkpoint restore, and disposal.

## 4. Conservatory Dialogue VO & Session Wiring
- [x] 4.1 Author and record Conservatory VO (`src/data/episodes/ep03/dialogue/conservatory.json`) for Giles & Okafor on pinned models via `scripts/vo-generate.ts --ids` (`vo-check` clean) covering the warm breather, blindness whisper, mist console cue, and tank blast reaction.
- [x] 4.2 Wire `conservatory:*` audio/cutscene/death/bark events cleanly in `src/app/conservatoryWiring.ts` + `src/app/session.ts` with a lean unit test.

## 5. Browser Playtest Verification
- [x] 5.1 Browser-verify `C01_conservatory` via `npm run playtest:serve` (`?level=stairwell&debug&slot=scratch&jump=cp_conservatory_entry`) in headless Chrome with zero console/page errors: inspect the circular dome, imported trees/ferns/bench, mist spray, fire blast, and stop the playtest server when done.

## Polish Follow-Ups (Deferred for Refinement Pass)
- Upgrade the overhead mist sprinkler plumes in `src/world/kit/conservatory.ts` from soft-gradient cones to volumetric/particle mist clouds so no cone silhouette edges show against the trees.
- Fix `cons_tank_fire` (`fire` kit piece) showing a small flame before `fire:ignite` is emitted (check `lit: false` handling in `src/world/kit/fire.ts`).
- Brighten the outer geodesic dome ocean-glass exterior tint & overhead skylight bounce in `C01_conservatory.json` / `src/world/kit/conservatory.ts` so the sanctuary breather feels even warmer and brighter.
- Verify Giles & Okafor companion/player body pairing on Episode 3 (`stairwell` level spawns default `medic` AI squadmate alongside first-person Okafor).
