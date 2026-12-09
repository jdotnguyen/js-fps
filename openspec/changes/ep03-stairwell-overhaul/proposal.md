# Proposal: Episode 3 Main Stairwell Overhaul

## Why

Live browser playtesting of Episode 3's Main Stairwell (`/?level=stairwell`) exposes severe visual, spatial, AI, physics, and gameplay regressions before the Conservatory:
- Duplicate Dr. Tomas Okafor spawns as an AI squadmate (`medic`) while the player already inhabits Okafor, and the player spawns facing `yaw: 180` into a blank South wall with zero HUD objective.
- Shining the shadow-casting flashlight on the walls and Deck 1 floor causes heavy clipping and z-fighting because `HullBuilder` embeds 36 m exterior submarine hull plates (`hullPlate` / `boltPanel`) coplanar with `stairwellTower`'s walls (`±6.000`), while duplicate floor (`y = 0.000`) and ceiling (`y = 36.000`) meshes fight `layout` geometry.
- `stairwellTower.ts` uses flat 2D `<canvas>` `fillRect` textures with zero normal, roughness, or AO maps instead of Thalassa's photoscanned PBR `Materials`, omits Deck 1's cutscene props (the Armored Concourse Bulkhead Door, red warning beacon, and CCTV integrity terminal vanish after the cinematic), and floods the air with underwater-looking white dust dots and un-baffled emissive boxes.
- Standard trailing squad AI leaves August Giles behind Okafor so the Stalker outruns him, the Deck 2 -> Deck 4 skip is an un-faded 1-frame teleport that breaks `cp_stairwell_climb` reloads, `rusher.glb` stalls mid-play with unprepared shader compiles, `stairwellChase.ts` bypasses `HybridGait` limb IK (floating/clipping through stairs with zero lethal catch and softlocking the level if the player waits), inner-wall breaker impulses are 12x too weak (`0.45 m/s` behind three railings), upper decks stay lit at `440` intensity so the player never climbs in darkness, and `Flight 8B` ghosts straight through intact `7B`–`5B` below it.

## What Changes

- **Cast, Spawn Orientation & HUD Wayfinding:**
  - Suppress the duplicate `medic` (Okafor) AI squadmate in Episode 3 (`stairwell`) so only Giles (`engineer`) accompanies the player.
  - Align `playerStart` on Deck 1 with the `main_stairwell` cutscene exit (facing the armored bulkhead, Giles, and `LIFT 01`), set an immediate HUD objective (`Main Stairwell: Climb to the Conservatory`), and mount an official `THALASSA_CYAN` `door_sign` over `D_S01_S02` at Deck 9.
- **PBR Material Parity, Cutscene Continuity & Zero Z-Fighting (`src/world/stairwellTower.ts`, `src/world/kit/stairwell.ts`, `S01.json`):**
  - Set `"hull": false` on `S01`, remove duplicate floor/ceiling planes, cleanly frame `D_S01_S02`, and separate all landing grates, step nosings, and wall decals by `>= 4 mm` so flashlight shadows never z-fight or flicker.
  - Replace all `<canvas>` `fillRect` geometry textures with Thalassa's photoscanned PBR `Materials` (`m.grating`, `m.cleanSlate`, `m.boltPanel`, `m.steelBrushed`, `m.steelDark`, `m.concretePainted`, `m.hazardClean`), baffled wall sconces, and 3 distinct vertical zones:
    - **Decks 1–3 (Sub-Hull Entry):** Deck 1's Armored Concourse Bulkhead Door, sweeping red beacon, `80% -> BREACH` CCTV terminal, maintenance prop clusters, and hung `LIFT 01` hoist cables/counterweight detail near Deck 2–3.
    - **Decks 4–6 (Mid-Shaft Trunk):** Vertical power/coolant risers and loose Rapier maintenance props (`toolboxes, cable spools, cages, canisters`) beside hairpin landings.
    - **Decks 7–9 (Upper Dome Sub-Structure):** Damp condensation, feeder pipes from the Conservatory above, and corroded gusset plates on `Flight 8B`.
- **Continuous 8-Deck Live Climb & Scripted Lead-Runner Giles:**
  - Remove the jarring 1-frame Deck 2 -> Deck 4 teleport skip in favor of an unbroken ~33 s live 8-deck climb (`y = 0 -> 32 m`) driven by chase tension music.
  - Script Giles to sprint immediately out of `"Stairs, Tomas—MOVE!"` with unlimited stamina (`~5.4 m/s`), staying `0.5–1.5` decks ahead of Okafor's stamina-paced sprint with his flashlight slicing across upper grates before holding `D_S01_S02` at Deck 9.
- **Rapier Riser-Box Destruction, Loose Prop Scatters & Upstream Pitch-Black Blackouts:**
  - Mount separable riser trunk boxes on the **inner shaft columns (`x = +1.05`)** overhanging the `7 m x 9 m` void. When struck by the Stalker, mass-scaled Rapier impulses (`PhysicsProps.release`, `sound: "metal"`, `loose: true`) hurl doors, housings, and coils over the inner rail down the 32 m shaft alongside knocked loose landing props (`?physics=off` deterministic fallback preserved).
  - **Upstream blackout cascade:** Deck 1 breach kills `Decks 1–3`; smashing `D3` riser kills `Decks 4–5`; `D5` riser kills `Decks 6–7`; `D7` riser kills `Deck 8`—plunging the flights *ahead* of Okafor into **pure flashlight-only pitch black**, leaving only a tiny non-illuminating red fault LED on each dead riser box.
- **Pre-Warmed `HybridGait` Stalker, Blind-Hearing Voice Surge & Lethal Catch:**
  - Pre-warm `rusher.glb` during session loading (eliminating mid-game `[shaders]` stalls), drive it along true stair slopes (`z = -3.2 <-> +1.6`) via `HybridGait` limb IK and `shoulderCharge`/`flail` strikes, trigger an alert shriek + speed surge whenever Giles/Okafor shout VO barks (foreshadowing Conservatory sound stealth), and trigger a lethal first-person Stalker catch + Episode 3 death/checkpoint screen if Okafor stalls.
- **Framed 4-Tier Rapier Domino Collapse (`Flight 8B -> 7B -> 6B -> 5B`):**
  - When Okafor clears onto Deck 9, briefly frame the outer column as the lunging Stalker shears `Flight 8B` in a bright spark shower, releasing `8B`, `7B`, `6B`, and `5B` sequentially as Rapier dynamic steel spans (`?physics=off` kinematic fallback) lit by cascading impact sparks before vanishing into pitch darkness and crashing 32 m below.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `stairwell-chase`: Replaces the Deck 2 -> Deck 4 teleport skip and single-deck blackout with a continuous 8-deck live climb, PBR/zero-z-fight tower architecture with Deck 1 cutscene props, single-Okafor cast discipline with scripted lead-runner Giles, inner-column Rapier riser destruction causing upstream pitch-black blackouts (with tiny red fault LEDs), pre-warmed `HybridGait` Stalker motion with voice-bark surges and lethal catch, and a framed 4-tier domino collapse (`8B -> 7B -> 6B -> 5B`) into darkness. Updates the spec's missing Purpose.

## Impact

- **World & Kit (`src/world/stairwellTower.ts`, `src/world/kit/stairwell.ts`):** PBR `Materials` adoption, Deck 1 bulkhead/beacon/terminal + 3-zone shaft dressing, inner-column riser mounts with mass-scaled Rapier `latchedProp` impulses, collapsible `8B/7B/6B/5B` Rapier/kinematic groups, zero coplanar faces.
- **Set Piece & Session Wiring (`src/world/setpieces/stairwellChase.ts`, `src/app/stairwellWiring.ts`, `src/app/session.ts`):** Suppress `medic` AI clone in `stairwell`, pre-warm Stalker shaders, scripted Giles lead climb, `HybridGait` stair locomotion + voice surge + lethal catch overlay, upstream riser blackout cascade, Deck 9 collapse framing, clean checkpoint restore.
- **Episode 3 Data (`src/data/episodes/ep03/levels/stairwell/`):** `level.json` (`playerStart` yaw, checkpoints), `rooms/S01.json` (`hull: false`, no duplicate floor/ceiling, balanced sconce intensities, loose Rapier landing props, `door_sign`, triggers), `dialogue/stairwell_chase.json` if barks are tightened, and refreshed `public/assets/episodes/ep03/card.webp`.
