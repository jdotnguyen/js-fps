# Design

## Context

Jay's route already plays from the empty dock through the W12 switchboard to Heins. The W8 control counter sits at `[86, 0, 101.2]` under BERTH W-1. The current pass sits at `[80.2, 0.95, 90.95]`. Both dock objectives currently target the room. The existing `wing_jay_pass_state` restores Kerrigan as a dead NPC using the `jay` guard body.

## Goals / Non-Goals

Keep the investigation quiet on the walk south. Reward a player who noticed Kerrigan in the vault with a recognizable, one-armed attacker on the return. Keep the W13 fight short enough to leave room for the reunion. Josh's existing Stalker encounter and Priya's Episode 4 fight are outside this implementation.

## Decisions

### D1. Dock map, pass and ammunition

Use the existing `document` kit with `params.look: "screen"` and `params.doc: "wing_dock_routes"`. The observation-room terminal in W5c shows the pattern. The document schema needs a `map` kind. `DocumentScreen` already renders the lines in a `pre`, assigns the kind's CSS class, and emits `document:read` on dismissal. Add the terminal style in `src/ui/styles/document.css` and use a screen-appropriate close hint. A static exit schematic fits the information available at the berth.

Keep the arrival objective pointed at W8 until Jay reaches the bay. Then use separate anchors and highlights for the terminal and the pass on the south counter. Verify each prompt from the walkable side. The pass already uses `item:given` and the W10–W12 door already has `access.requires: "track_maint_pass"`. Keep those paths. Resolve the next objective against current progress whenever the dock scene finishes, the map closes, or the pass is taken:

| Player state | Guidance |
| --- | --- |
| Entered W8, map unread, no pass | Highlight the berth screen. |
| Map read, no pass | Highlight the pass beside it. |
| Pass taken first | Finish the dock-counter steps and point to the tunnel door. Reading again leaves later objectives alone. |
| Older save with the original pass objective active | Keep that step completable at the relocated pass. A saved pass still grants access. |

Place a single `kind: "ammo_pistol"` supply at the berth with `shownWhen: "act_jay"`. The level schema accepts the flag for pickups, but `src/game/supplies.ts` currently spawns every placed supply and tests collection by proximity. Make placed supplies honor the flag for both rendering and collection across Josh-to-Jay, load and restart. Keep the existing `pickup:<id>` collection flag and difficulty scaling. The normal collection radius is 1 m horizontally and 1.2 m vertically from the feet. Check the box is reachable from the dry deck. Tune the Standard amount using a low-reserve run through both encounters.

### D2. Risen crew rendering and rig

Reuse existing body models, game joints, and enemy animations. For W13 choose two or three identifiable workwear bodies with visible eyes. Fit the effect to the actual chosen models. If the imported model has a separate eye surface, alter its instance material. On a single-texture face, use fitted eye geometry or an instance-local texture treatment. Check the eye fit during head turns and in W13 lighting. Shared model resources also render healthy crew elsewhere.

Extract the seeded blood treatment in `src/ai/npcs.ts` for use on live enemies. Preserve the existing corpse treatment and give the live enemies lighter coverage that leaves their clothing recognizable. Keep modified materials and generated textures owned by the body, including teardown while textures are loading.

For Kerrigan, silently initialize the missing left upper arm on both the outbound corpse and the hostile instance. Use the joint partition and stump cap already provided by the prepared guard model. Reflect the injury in hit regions and grab capability. The initial injury spends neither HP nor a combat limb loss. Normal combat hits retain their current effects. Use the armored `jay` look and 105 base HP before difficulty scaling (standard rusher 80).

### D3. Trigger and sustain the Vault B charge

Place a repeatable entry volume (`once: false`) across W2 south of the vault. Require `wing_jay_pass_taken` and suppress it once `wing_kerrigan_ambush` is set. A one-shot volume encountered outbound can be held by the sequence runtime and released when the pass flag changes. With a repeatable volume the decisive event is Jay physically crossing it again. Test by walking south across it, picking up the pass in W8, waiting there, then walking back north.

Record the start, remove `kerrigan_body`, and spawn one alerted attacker on the vault side of the forced door. Reuse the player-target seeding in `EnemyDirector.spawn`. Give this spawn an opening charge that sustains running speed and uses a matching run gait until melee contact or interruption. An ordinary rusher walks at 1.6 m/s and peaks at 1.85 m/s in brief lurches. The zombie locomotion sampler plays a shamble. Alerting alone supplies neither the requested speed nor the running pose. Use an encounter-local setting and the existing rig. Verify traversal through the partly pried door against collision and navigation.

Use the existing `labB` score with its `slam` stinger and a short ambush cue. Start the stinger once, fade the cue on defeat, and release it if Jay escapes to the reunion. End the startup sequence promptly so waiting for an optional kill cannot serialize later story beats. Take the planned `cp_wing_jay_kerrigan` checkpoint on actual defeat while the player is still on the return leg. Later checkpoints retain precedence. Cleanup and restoration do not award a defeat checkpoint.

### D4. Worker activation and the reunion

Place two or three inactive, blood-spattered regular workers in `wing_jay_w13`, spread between the W13 entrance and the platform door. Trigger them when `wing_jay_switched` is set. The switchboard powers Car B. ~~It unlocks `D_maint_R16a` immediately; players can fight or run.~~ Superseded by D6f: the door stays locked until the workers are cleared. The live `wing_jay_heins` sequence starts on **entry into R16a** after the switchboard. Retire any surviving encounter groups on entry, release active grabs and the ambush cue, and preserve the reunion dialogue, train checkpoint and Security Room handoff.

### D5. Restore and debug jumps

`src/ai/enemyGame.ts` rebuilds the director on reload and restart. Natural group clearance writes `group:<id> = "cleared"`. `despawnGroup` cancels the live group but does not emit the natural-clear event. Persist retirement explicitly, or use the saved reunion flag to suppress restoration. Do not count escape as a kill. Check the registration and reset order on both load paths.

| Saved progress | Result after restoration |
| --- | --- |
| Before the Vault B return trigger | One slumped guard. The pass, if held, arms the next physical crossing. |
| Ambush started, group unresolved | One live Kerrigan, no static duplicate or replayed opening stinger. Defeat still ends the cue. |
| Kerrigan cleared or retired | Both guard instances absent. |
| Switchboard completed, workers unresolved | Car B lit, platform door locked (D6f), one worker group. Existing saves at the switch checkpoint follow this rule. |
| Workers cleared, or reunion already reached | Workers stay gone. At the train checkpoint the existing ending restore owns the handoff. |

Use the jump presets in `src/app/session.ts`. `jay_dock` starts before W8 entry. `jay_keeper` and `jay_tunnel` represent progress beyond Kerrigan. `jay_r16a` actually starts **in W13 facing the unlocked door**. Treat it as the post-fight reunion shortcut and mark the workers resolved there. Use `jay_tunnel` to test the worker activation. `jay_ending` starts beyond both encounters.

### D6. W13 after the playtest (2026-12-05)

The dock-to-train playtest was fine apart from the W13 fight. Five fixes, all found by playing `?jump=jay_tunnel`.

```
 W10 Keeper's Service Hall --D_keeper_tunnel (pass)-- W12 tunnel (track -0.6 m, 3-step stairs at both alcoves) --D_tunnel_maint-- W13 workers --D_maint_R16a-- R16a
```

**a. Load the workers' bodies with their room.** The workers drew as procedural bodies: `botanist1`–`botanist3` are streamed models, and `bodyModelRange.ts` counts only room NPCs (`roomModels`) and the NPCs scenes spawn (`sceneModels`, `roomSpawnModels`). A room's `spawns[].model` was never in range, so the models were absent when `spawnGroup` ran and `Humanoid` fell back to a procedural body. With `?bodyStream=off` the botanists appeared, which confirmed it. Count each room's enemy spawn models (`model`, or a `look`'s model) as that room's models, so they load with the room's usual two-door lead time (W13's models load while Jay is in W10 or W12). Keep resident models out of it as before. A late model still falls back to procedural rather than waiting; the lead time is the fix.

**b. No round discs: no drop textures on bodies.** `bodyBlood.ts` drew 90–180 px stamps from `LIGHT_TEX`, whose `drop_01`–`drop_03` are solid round blobs. Every W13 seed picked two of them, so 40% of the stamps were perfect discs. Drop textures are floor decals. Leave `drop_*` out of both coats, for every body (corpses included, by the user's choice): the light coat uses spatters, smears and leaks; the heavy coat spatters, smears, leaks and the `pool_*` fabric soaks. Corpses keep their coverage and lose only the discs.

**c. The workers wear the heavy coat, with white eyes kept.** The W13 spawns move from `blood: "light"` to `"heavy"` ("covered in blood"). A heavy coat stains every surface, eyes included, which would turn white eyes red. When the body's white eyes are on (`setWhiteEyes(true)` succeeded), a heavy coat skips the eyeball surfaces too. Order does not matter: `stainBody` runs before `setWhiteEyes` in `EnemyDirector.spawn`, but the stamping is asynchronous, so the check is made when the images arrive. A corpse's heavy coat, without white eyes, still stains everything. This narrows D2's "lighter coverage" for these workers only. Kerrigan keeps his light coat.

**d. Let them chase into the hall.** `D_keeper_tunnel` carries `access.requires: "track_maint_pass"`. `opensForActors` refuses any door with `access`, so the door's nav polygons stay off and the workers' route ends below its alcove stairs. Worse, "A group enemy that can't reach anyone is removed" then takes them away 10 s after they leave Jay's view. When the workers activate, the sequence sets `doorState: open` on `D_keeper_tunnel`. A scripted open is held (`setDoor` sets `held`), and nav treats a held-open door as passable. Do this in the same places the workers are restored: the switchboard, `wing_jay_w13_restart`, the switch checkpoint restore and `jay_tunnel`. The engine rule about access doors stays as it is, so creatures elsewhere still cannot open keycard doors. Check with a navmesh route from each W13 spawn to W10 through both 34° tunnel stairs (0.2 m steps, under the 0.35 m climb and 45° slope limits).

**e. A hit on the reveal, and a reaction.** Today the only W13 cue is `contact` (drone, fast heart, voice, hold; 1.5 s fade) on `room:entered W13`, after Jay has already seen the workers through the opening door, and without a hit. Replace it with a one-shot trigger on `door:opened` `D_tunnel_maint`, requiring `wing_jay_switched` and unless `wing_jay_w13_done` and unless the reveal already played:
- `score labB`, cue `ambush`, stinger `stab`. This reuses Kerrigan's cue (pulse, rise, brutal) with a sharper stinger than his `slam`, so the act's two fights sound related.
- Alert the `wing_jay_w13` group toward Jay at once, so they turn and groan on the hit. No script step alerts a live group today. Add one (for example `alertGroup`) that runs the spawn-time `alert` path for each living member of the group.
- If a worker hears Jay at the switchboard and opens the door from its side, the same trigger fires as it comes through.
- A checkpoint or restart with the workers pending replays no stinger. The restored group starts the `ambush` cue alone, as Kerrigan's restore does. `end` and `stop` stay as they are.

**f. The platform door waits for the fight.** This replaces D4's "Players can fight or run." The switchboard still lights Car B, but `D_maint_R16a` stays `locked` while the workers are pending. The switch-state restore (`wing_jay_pass.json`, the `wing_jay_switched` branch that sets it `closed`) unlocks it only when `wing_jay_w13_done` is set. `wing_jay_w13_cleared` (natural `group:cleared`) sets the flag, sets the door `closed` (unlocked, auto), plays its unlock clunk and keeps the `end` cue. Until then, using the door is refused with its locked sound and red panel. A stuck worker cannot soft-lock the exit: "A group enemy that can't reach anyone is removed" counts it dead for its group, so the group still clears. `wing_jay_w13_retire` (entering `R16a` with workers active) can no longer fire in play. Keep it as a guard for the `jay_r16a` jump, which already marks the workers resolved and must land with the door unlocked. The objective stays `obj_wing_jay_train`. Restore table: switch checkpoint with workers pending → door locked; workers cleared → door unlocked.

The downloaded Pete (Mixamo rig, spec-gloss materials, eyes painted into the body) and Construction Site Worker (SidewalkNZ, a game-engine rig needing renames) were tried and set aside for later. The botanist bodies stay.

## Risks / Trade-offs

- Both neighboring changes replace requirements in `research-wing`. Preserve the keeper's-hatch blood **and** Pruitt's trail ending in R16c from `ep02-wing-pacing`. Preserve the final Heins line and Security Room ending from `ep02-ending-and-credits`. Reconcile the two named requirements against whichever deltas have landed when syncing.
- Use a private production playtest with a scratch save for the dock-to-train run. Data assertions can verify trigger configuration, but only the playable route shows whether the pass can be targeted separately, Kerrigan clears the doorway at speed, and the workers' faces read under track lighting.

## Implementation notes

- **Kerrigan's state has its own sequence.** `wing_jay_pass_state` emits `wing:kerrigan_state`, and `wing_kerrigan_restart` emits it again on `game:restarted`. A death restart clears scene-placed bodies (`NpcDirector.reset`) and the enemy director, and nothing else in Jay's act re-lays the wing then. Re-emitting all of `wing:jay_state` would also re-run the Heins and ending state, so only Kerrigan's part runs. After 0.1 s, so the resets have run, it lays the one-armed body before the ambush, brings back one live Kerrigan with the `ambush` cue (no stinger) while the ambush is open, and does nothing once he is done. The W13 workers follow the same pattern (`wing_jay_w13_restart`).
- **A cue without its stinger.** The `labB` score gains an `ambush` cue: the `door` cue's layers with no stinger. The crossing plays it with `stinger: "slam"`; a restore plays it alone. The score is loaded when the pass is taken, so the slam lands on the crossing frame.
- **Checkpoints.** `cp_wing_jay_kerrigan` is taken on a natural `group:cleared` only while `wing_jay_switched` is unset. Retiring at `R16a` sets `wing_kerrigan_done` without a checkpoint or a kill.
- **White eyes.** On the maintenance bodies (botanist1–3), the eyeball surfaces lose their iris map and take a clouded grey-white (0.5, 0.52, 0.48) at roughness 0.85. The first, paler and glossier white (0.74 at 0.3) blazed like headlights in the flashlight. The procedural shader mix uses the same tone. Bodies whose eyes are painted into the face texture (office, guard) report that they cannot whiten their eyes. They are not used for the workers.
- **No squad barks in a squadless level.** A developer URL on the research wing loaded Episode 1's squad barks, so Giles called out the W13 workers. Bark lines now load only where the squad is present (`!solo` in `src/app/session.ts`).
