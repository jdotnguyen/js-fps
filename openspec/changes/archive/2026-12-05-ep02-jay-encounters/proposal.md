# Proposal

## Why

Episode 2's first half (Josh's act) builds strong dread and culminates in the Freight Storage Stalker stealth encounter and Josh's death, but Jay's act currently has zero combat encounters despite returning Jay's pistol, leaves the Docking Bay pass objective pointing to the middle of the room instead of a visible counter, and turns the backtrack from the empty dock to `R16a` into an uncontested walk. Adding two sharp, lore-consistent risen-human combat beats and an interactive berth routing terminal on the south dock counter keeps players on edge through the second half and pays off Jay's firearm without inflating scope.

## What Changes

- **Docking Bay (`W8`) south berth routing terminal and accurate pass objective.**
  - Make the visible south berth `console_bank` under `BERTH W-1` (`[86, 0, 101.2]`) `[E]` interactable in Jay's act, opening a terminal route-map screen (`kind: "map"`) showing sealed vs. reachable exits out of the Research Wing (Moon Pool empty, Concourse sealed, Keeper's Service Hall -> South Track Tunnel -> Track Maintenance -> `R16a` Platform).
  - Relocate `P_track_maint_pass` from the tucked-away north-west crew console to the same south berth counter, and split the post-dock guidance into two accurate counter-anchored objectives: first checking the berth routing terminal (`obj_wing_jay_console`), then picking up the Track Maintenance Pass (`obj_wing_jay_pass`) to unlock `D_keeper_tunnel` (which stays red/locked without it).
  - Add a small pistol ammo pickup in Jay's act at the berth before the first fight. Verify Josh cannot see or collect it, and tune the amount in a low-reserve playtest.
- **Kerrigan's Vault B resurrection ambush (return trip up the Spine).**
  - On Jay's first walk south to the dock, Dale Kerrigan's body remains dead inside the Specimen Vault (`W5b`) with the same missing arm and uniform Jay will recognize on the return.
  - Once Jay leaves the dock heading back north up the Research Spine (`W2`) with the pass, Kerrigan's static corpse is removed from `W5b`, a scary/dread music cue fires, and Kerrigan charges out of Vault B's forced door (`D_W2_W5b`) in a full sprint and attack (`rusher` behavior on his armored guard body, slightly higher base HP for his security armor, one arm pre-severed, moderate blood spatter — not drenched).
- **Track Maintenance (`W13`) risen crew encounter.**
  - Replace the empty-room rule in `W13` (Track Maintenance): after Jay completes the `W12` South Track Tunnel CRT switchboard (lighting Train Car B; `D_maint_R16a` unlocks once the workers are cleared), 2–3 risen workers occupy `W13` between Jay and the `R16a` platform door.
  - These enemies use regular human crew body models (not grotesque necromorph models) with moderate blood splatter and dead milky-white eyes, keeping the horror grounded and foreshadowing Episode 4's tougher, longer-resurrected Priya encounter.
- **Reusable enemy spawn appearance & pre-injury options (engine).**
  - Extend level spawn points (`SpawnPointData` / `EnemyDirector.spawn` / `Humanoid`) with optional `blood` (`'light' | 'heavy'`), `whiteEyes` (`boolean`), `missingLimbs` (pre-severed limb regions at spawn without flying debris or kill-count penalty), and `alert` (spawn already hunting the player) so both encounters are data-driven. Kerrigan also needs a sustained opening charge and a running gait on his guard rig.

- **W13 workers, after the dock-to-train playtest (2026-12-05).** The playtest was fine apart from the W13 fight:
  - The workers rendered as procedural bodies, not their `botanist1`–`botanist3` models. Streamed models are counted only for room NPCs and scene spawns, never for a room's enemy spawn points, so the models were never loaded when the group activated. A room's enemy spawn models now count as that room's models.
  - Their light coat stamped the round `drop_*` floor textures across their clothes as big perfect discs. No body stamps drop textures any more (corpses included). The workers wear a `heavy` coat of spatters, smears, leaks and fabric soaks, and a heavy coat leaves white eyes unstained.
  - They stopped at the W12 stairs when Jay backed into the Keeper's Service Hall (`W10`). `D_keeper_tunnel` needs the pass, so it never opens for enemies, and a group enemy with no route is removed after 10 s out of view. The switchboard now holds that door open while the workers are active, so they chase into `W10`.
  - The reveal had no musical hit: `contact` faded in only on entering `W13`. Opening `D_tunnel_maint` onto pending workers now plays the `ambush` cue with a `stab` stinger and the workers react at once.
  - Jay could run past the workers onto the platform. `D_maint_R16a` now stays locked after the switchboard until the W13 group is cleared, so the fight must be won.
  - The downloaded Pete and Construction Site Worker models were tried and set aside for later use; the botanist bodies stay.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `research-wing`:
  - `W8` Docking Bay south berth `console_bank` gains an `[E]` interactive berth routing map screen in Jay's act; `P_track_maint_pass` moves to that counter; the post-dock objective splits accurately onto the counter's terminal and pass (plus a Jay-act pistol ammo pickup).
  - Returning north up the Spine from `W8` triggers Kerrigan's Vault B resurrection ambush (static corpse removed, scary music cue, one-armed armored `rusher` sprinting out of `W5b`).
  - `W13` Track Maintenance spawns 2–3 blood-spattered, white-eyed risen regular-crew workers once the `W12` switchboard completes (revising the prior "no enemy spawns" requirement in `W13`), and save/load + story jumps preserve both encounter states cleanly.
- `enemy-encounters`:
  - Spawn points gain optional `blood` (`'light' | 'heavy'`), `whiteEyes`, `missingLimbs`, and `alert` fields so enemies can spawn as moderately bloodied regular crew with milky-white eyes, pre-severed limbs, or immediately alerted pursuers.
  - No body stamps the round `drop_*` textures; a `heavy` coat on a white-eyed enemy leaves its eyes unstained; a scene can alert a spawned group at once (playtest addition).
- `body-model-streaming`:
  - A room's enemy spawn points count toward the streamed models that room places, so an encounter's imported bodies are loaded before its group activates (playtest addition).
- `readable-documents`:
  - `DocumentDef.kind` adds `'map'` for dark terminal route-map screens rendered over the paused game with the same `[E]`/`[Esc]` document flow.

## Impact

- **Episode 2 level & script data:**
  - `src/data/episodes/ep02/levels/research_wing/rooms/W8.json`, `W2.json`, `W5b.json`, `W13.json`
  - `src/data/episodes/ep02/levels/research_wing/level.json` (pass position + Jay-act pistol ammo pickup)
  - `src/data/episodes/ep02/documents.json` (`wing_dock_routes` map screen)
  - `src/data/episodes/ep02/objectives.json` (`obj_wing_jay_console` + updated `obj_wing_jay_pass` target/highlight)
  - `src/data/episodes/ep02/sequences/wing_jay_pass.json` (console read beat, Kerrigan ambush & music cue, `W13` worker spawn on switchboard completion, save/load restore)
  - `src/app/session.ts` (Jay’s story-jump flags, inventory and objectives)
  - Playtest addition: `W13.json` spawns (`blood: "heavy"`); `wing_jay_pass.json` (hold `D_keeper_tunnel` open while the workers are active, and the door-opening reveal cue and group alert in place of the `contact` cue on entry)
- **Engine & UI:**
  - `src/actors/bodyBlood.ts` (shared blood-stamping helper extracted from `src/ai/npcs.ts`, supporting `'light'` vs `'heavy'`)
  - `src/actors/humanoid.ts`, `src/actors/bodyModel.ts`, `src/actors/bodyMaterial.ts`, `src/actors/damage.ts` (`whiteEyes` on crew models, silent pre-severing via `missingLimbs`)
  - `src/data/types/level.ts`, `src/ai/spawner.ts`, `src/ai/enemyDirector.ts` (new spawn fields + `alert`)
  - `src/data/types/documents.ts`, `src/ui/documentScreen.ts`, `src/ui/styles/document.css` (`kind: 'map'` terminal styling)
  - `src/game/supplies.ts` (honor `shownWhen` on placed ammo throughout the act change and reload)
  - `src/ai/enemy.ts` and the humanoid animation path (Kerrigan’s opening run and attack transition)
  - `src/data/scores.json` (ambush scary music cue / stinger wiring for Kerrigan's charge)
  - Playtest addition: `src/app/bodyModelRange.ts` (room spawn models), `src/actors/bodyBlood.ts` (no drop textures, eye-safe heavy coat), `src/script/actions.ts` and `src/ai/enemyDirector.ts` (alert a spawned group)
- **Tests:**
  - `src/world/wingJayPass.test.ts`, `src/world/researchWing.test.ts`, `src/ai/enemy.test.ts`, `src/actors/damage.test.ts`, `src/data/types/documents.test.ts`, `src/world/kit/documents.test.ts`, `src/game/supplies.test.ts` and `src/ai/enemySim.test.ts`
  - Playtest addition: the body-model range tests, `src/actors/whiteEyes.test.ts`, `src/ai/enemySpawnDressing.test.ts`, and a navmesh route check from `W13` to `W10`
- **Overlaps with in-flight changes:**
  - `ep02-wing-pacing` also modifies `The guards' fates`. Its hatch blood in W10 and trail endpoint in R16c both carry forward. Kerrigan is the only risen guard.
  - `ep02-ending-and-credits` also modifies `Track Maintenance Room and R16a reunion with Heins` in the `research-wing` spec. Reconcile both deltas before archiving the second change so the worker encounter and Security Room ending both survive. Preserve the current reunion and ending in `wing_jay_pass.json` when adding the encounter transitions.
