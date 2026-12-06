# Design: Episode 3 Playable Main Stairwell & Vertical Chase

## Context

`src/world/stairwellTower.ts` (introduced in `ep03-opening-and-cold-open`) already defines the canonical **8-deck, `12 m x 12 m` (`3 x 3` modular cells) open metal-grate side-by-side switchback stairwell tower**:
- Every 2 flights climb `1` full `DECK_H` (`4.0 m`): `10` grated steps x `0.20 m` rise x `0.48 m` tread (`22.6 deg` slope, `3.86 m` clear headroom everywhere).
- Always-closed `LIFT 01` double doors on the North shaft column (`DECK 1`–`DECK 9`).
- Open `7 m x 9 m` vertical shaft beside the East switchback stack (`36 m` tall).
- One mounted electrical power appliance (`breaker_cabinet` on odd decks, `transformer_box` on even decks) at each deck's hairpin corner.
- Angled down-and-across dynamic spotlights (`~-38 deg` pitch, `8.2–9.6 m` tight range) grouped per deck circuit (`setDeckPower(deck, 0..1)`).

Thalassa's engine already provides every rendering and physics primitive needed:
- **`ShadowAtlas` (`src/render/shadowAtlas.ts`, `src/world/shadowPool.ts`, `src/world/lightPool.ts`):** Supports up to 64 arbitrary-aim (`aim?: THREE.Vector3`, `cone?: number`) dynamic shadow-casting `SpotLight`s on High in 2 texture units with zero shader recompiles.
- **Rapier Physics (`docs/physics.md`, `src/physics/`):**
  - `BodyPusher` (already used by the Ep 2 Freight Stalker): unstoppable kinematic capsule on the Stalker so shoving debris never alters its climb path or speed.
  - `PhysicsProps.release` + `Level.throwProp` (`src/world/propThrow.ts`): turns mounted separable appliance doors, housings, and coils into live dynamic rigid bodies with `loose: true` (collides with walls, grates, and railings as pieces tumble down the `7 m x 9 m` shaft, never snags player/NPC feet) and automatic `planTip` fallback when `?physics=off`.
  - `ImpactAudio` (`src/audio/impacts.ts`): drives speed-scaled metallic crashes as shattered transformer/breaker parts clang down the shaft.

## Goals / Non-Goals

**Goals:**
- Reuse `src/world/stairwellTower.ts` 1-to-1 in Episode 3's playable stairwell level so the transition out of `main_stairwell` is seamless.
- Deliver genuine floor-by-floor darkness beneath the open metal grating as the Stalker destroys each deck's power appliance, with crisp dynamic shadows on High (`ShadowAtlas`) and tight-range falloff on Medium/Low.
- Make the Rapier appliance destruction visceral and physically grounded while staying 100% deterministic and non-blocking with `?physics=off` and across checkpoint reloads.
- Keep all stairwell-specific logic inside `src/world/setpieces/stairwellChase.ts` (zero room-name references in `src/world/level.ts`).

**Non-Goals:**
- Building The Conservatory dome, Ocean Glass Skybridge, or Director Hale's Relay Booth (subsequent Ep 3 changes).
- Opening `LIFT 01` (its doors remain permanently sealed on every deck).
- Changing `ep01` or `ep02` rooms, Stalker behavior, or shared lighting budgets.

## Decisions

### D1: Single-source walkable collision & navmesh generated from `stairwellTower.ts`
- **Decision:** Add a pure helper `stairwellTowerCollision()` in `src/world/stairwellTower.ts` that emits the exact `CollisionWorld` AABBs (tread step boxes / smooth climbable ramps matching `STEP_RISE = 0.20 m <= 0.35 m`, landing slabs, inner/outer railing blockers, closed lift doors, and perimeter walls) plus a `stairwellTowerWaypoints()` spine for Giles and the Stalker across all 16 flights.
- **Rationale:** Computing collision and waypoints from the exact same constants (`FLIGHT_A_CENTER_X`, `FLIGHT_B_CENTER_X`, `FLIGHT_Z_NORTH`, `FLIGHT_Z_SOUTH`, `DECK_HEIGHT`) guarantees zero invisible snag ledges, zero headroom clips, and exact alignment between visuals, player physics, Rapier mirrors, and AI navigation.
- **Alternative considered:** Hand-authoring 160 stair collision boxes in JSON. Rejected because any tweak to stair geometry would desync visuals from collision.

### D2: Angled down-and-across `ShadowAtlas` lighting per deck circuit
- **Decision:** Export each deck's sconce placements (`position`, `aim`, `cone`, `range`, `color`, `intensity`) from `stairwellTower.ts` so the playable level binds them as named `PooledSlot` lights (`stair_d1_a`, `stair_d1_b`, ..., `stair_d8_b`) opted into `shadow: true` (`ShadowAtlas`).
- **Range & bleed discipline:**
  - Each deck's primary angled down-and-across spot caps at `range = 9.2 m`, pitch `~-38 deg`, cone `~52 deg`.
  - Room ambient/hemisphere floor inside the stairwell stays whisper-low (`~0.04–0.06`), so when `setDeckPower(d, 0)` cuts Deck `d`, lower decks fall genuinely dark beneath the open metal grates without upper decks washing them out.
  - On Low/Medium tiers (fewer/no shadows), tight `range` (`7.0–9.2 m`) ensures upper-deck fill lights still fall to zero 2 decks down.
  - Because `ShadowAtlas` holds up to 64 tiles, all 8 decks (~16–20 spots) cast dynamic open-grate shadows simultaneously on High with zero shader recompiles.

### D3: Rapier power-appliance destruction (`BodyPusher` + `PhysicsProps.release` + `planTip` fallback)
- **Decision:** Each deck's mounted power appliance (`breaker_cabinet` or `transformer_box`) is composed of:
  1. A static wall-mounted backing frame (remains bolted to the wall showing scorched wiring + shorting spark emitter after destruction).
  2. 2–3 separable rigid-body sub-parts (`door`, `housing`, `coils`) marked `loose: true` (`sound: "metal"`, `mass: 6–18 kg`), held pinned until the Stalker crosses that deck's smash trigger.
- **Trigger & impulse:** When the Stalker rounds deck `d`'s hairpin turn (or its claw swing passes within `1.2 m`), `stairwellChase.ts` plays an electrical arc burst + breaker snap SFX, fires `PhysicsProps.release` with an outward-and-downward impulse aimed toward the inner stair railing / `7 m x 9 m` open shaft (so parts crash off the yellow railings and plummet down the abyss with `ImpactAudio` metal clangs), and drives Deck `d`'s lighting circuit through a `0.45 s` `failing` stutter into `off` (respecting `reducedFlashing` by smoothly dimming out over `0.45 s` instead of strobing).
- **Fallback (`?physics=off` & checkpoint restore):** With physics off, the detached sub-parts animate via `planTip` to precomputed `after` poses at the bottom of the shaft; on checkpoint reload past deck `d`, appliances for `1..d` start destroyed and their deck lights start off.

### D4: Stalker vertical chase pacing & Deck 8 open-grate collapse
- **Decision:** Implement the encounter as a self-contained set piece (`src/world/setpieces/stairwellChase.ts`) registered in `src/world/setpieces/index.ts`:
  - **Beat 2 (Deck 1 -> Deck 2 false relief):** Player spawns on Deck 1 as Dr. Tomas Okafor (`playerBody: "doctor"`) right out of `main_stairwell`; Giles leads up Flight 1A; 1–2 heavy door slams shake the sealed concourse bulkhead with no visible breach; once Okafor reaches Deck 2, a brief tilt-up + fade-to-black skips the monotonous middle stretch to Deck 4 (`y = 12 m`) with a checkpoint (`cp_stairwell_climb`).
  - **Beat 3 (Deck 4 -> Deck 9 vertical chase):** The armored door gives way far below (`oneshot-concourse-metal-tear` + muffled Stalker roar). The Stalker mounts a `BodyPusher` (`0.84 m` wide, `1.85 m` tall) and sprints up the open-grate switchback flights directly beneath Okafor and Giles, rubber-banded gently so it stays 1–2 decks below (terrifyingly visible through the grates right before each floor goes dark, catching the player only if they stall or walk back down).
  - **Voice panic:** Neither Okafor nor Giles knows the Stalker is blind — their panicked barks draw louder roars and faster surges up the grating.
  - **Deck 8 collapse:** Flight 8B (`y = 30 -> 32 m`, leading onto the Conservatory vestibule) is built as a hinged/breakable steel-grate span. Once Okafor and Giles clear onto the Deck 9 landing (`y = 32 m`), the Stalker lunges onto Flight 8B; the support pins shear with a metallic shriek, the grate span tilts/tears free (Rapier / scripted fall), plunging the Stalker back down into the black 32 m shaft and sealing the return path cleanly for the Episode 3 ending (stranded upstairs in the Relay Dome).

## Risks / Trade-offs

- **[Risk] 16–20 dynamic shadow-casting spots in one tall room could stress GPU shadow redraws if all moving casters trigger redraws on every deck.** -> Mitigation: `ShadowPool` only redraws tiles whose light reach contains a moved `ShadowCaster` (`shadowCasters.ts`). Because each deck spot has a tight `8–9.6 m` reach, the moving player, Giles, Stalker, and falling debris only dirty the 2–3 decks they actually occupy on any frame, keeping cached tiles free!
- **[Risk] Falling Rapier appliance debris could snag the player or Giles on the narrow `2.2 m` stairs.** -> Mitigation: Mark all detached appliance parts `loose: true` (never enters `CollisionWorld`) AND bias their release impulse inward over the open shaft rail so they tumble visibly down the void rather than piling on treads.
- **[Risk] Rapid deck blackouts could violate `reducedFlashing` accessibility.** -> Mitigation: Under `reducedFlashing`, replace the `0.45 s` arc stutter with a clean smooth ramp-down to `0` (`<= 3` state changes/sec) and mute arc flash spikes.
