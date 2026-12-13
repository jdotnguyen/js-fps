# Design: Episode 3 The Conservatory

## Context

`S02_vestibule` in `src/data/episodes/ep03/levels/stairwell/` already sits at Deck 9 (`deck: 8`, `y = 32 m`, cell `[1, -2]`). Expanding the same continuous Episode 3 level folder north of `S02_vestibule` gives zero-load-screen continuity from `S01` (Main Stairwell) -> `S02_vestibule` -> `C01_conservatory` -> (next change) `B01_skybridge` -> `H01_relay`.

Thalassa already ships every system this room builds on:
- **`imported-props` (`docs/imported-props.md`):** 20 downloaded botanical/bench GLBs merge into one draw call per material per room (`~20` unique botanical props stay well within render budgets) while trunk-only colliders on `island_tree_01..03` let players and the Stalker walk freely beneath lush canopies.
- **`exterior-ocean` (`openspec/specs/exterior-ocean/spec.md`):** Shared ocean seabed, floodlights, and swimming fish render behind any room with real windows.
- **`misterCycle.ts` & `fire.ts`:** Pressurized overhead mist spray clouds and reusable fire + scorch-mark VFX (`fire:ignite`) already exist.
- **`SetPiece` (`src/world/setpieces/index.ts`):** All Conservatory encounter logic stays isolated inside `src/world/setpieces/conservatoryEncounter.ts`.

## Goals / Non-Goals

**Goals:**
- Deliver a memorable bright-light visual contrast immediately after the pitch-black stairwell chase: a `28 m x 28 m` circular ocean-glass dome enclosing a real wooded forest surrounded by a `~2.4 m` perimeter ring walkway.
- Communicate the Vault A Stalker's blindness through a tightly paced open-light walk-past cutscene rather than another behind-glass sequence.
- Make the **15 s white-noise mist sprinkler** mechanic readable, tense, and fair: loud mist visibly and audibly masks player movement and bulkhead pressurization; moving/operating loudly in quiet windows pulls the Stalker straight in (one-hit kill on contact).
- Pay off the encounter with a dramatic **O2/heater tank ignition blast** (`fire:ignite`) that leaves scorched flames in the clearing and opens `D_C01_B01` toward the Ocean Glass Skybridge.

**Non-Goals:**
- Building the Ocean Glass Skybridge (`B01`) or Director Hale's Booth (`H01`/`H02`) (next change `ep03-skybridge-and-relay`).
- Adding any sighted-enemy blackout twist (Conservatory grow-lights stay brightly lit throughout per `docs/episode-roadmap.md`).

## Decisions

### D1: Circular `28 m x 28 m` Dome on Deck 9 (`C01_conservatory`, `conservatory_dome`)
- **Decision:** Place `C01_conservatory` on a `7 x 7` cell grid (`x: -2..4, z: -9..-3`, centered at world `(4.0, 32.0, -24.0)`, `deck: 8`, `height: 14.0`), connected south to `S02_vestibule` (`[1, -2]`) by `D_S02_C01` at `cell: [1, 8, -2], rot: 0` (north face of `S02_vestibule` into south face of `C01_conservatory`) and carrying sealed exit bulkhead `D_C01_B01` on its north rim (`[1, 8, -9]`).
- **Geometry (`src/world/kit/conservatory.ts`):**
  - 24-segment circular perimeter curb + brushed-steel geodesic ribs curving inward from radius `13.5 m` (`y = 0`) up to a central skylight oculus (`y = 13.5 m`), glazed with tinted translucent ocean-glass panels (`depthWrite: false`, real exterior ocean visible through 360 degrees!).
  - Circular outer perimeter walkway (radius `11.0..13.4 m`, `metal`/`grate` surface) with subtle steps down onto the central `~20 m` diameter mossy soil forest bed (`concrete`/soft ground) crossed by 4 curved gravel/plank paths meeting at a central sunlit clearing.
  - Overhead circular mist-sprinkler pipe ring (`y = 7.2 m`, radius `9.5 m`) driving downward mist cones & lingering vapor clouds during active 15 s cycles.
  - North-west pressurized **O2 / Heater Manifold Tank** (with glowing pressure gauge, purge pipe, and `fire` + `scorch_mark` nodes) and North-east **Climate & Bulkhead Console** (`PieceInteraction` hotspots for Mist Sprinklers, Bulkhead Pressurization, and O2 Purge & Ignition).

### D2: Forest Composition & Draw-Call Hygiene
- **Decision:** Populate the central `20 m` diameter forest bed with all 20 imported props:
  - 8–10 hero canopy trees (`island_tree_01..03`) framing the clearing and winding paths (trunk-only collision boxes `0.7 m x 0.7 m` so canopies never snag movement).
  - 14–18 understory clusters (`shrub_01..04`, `fern_02`, `pachira_aquatica_01`, `anthurium_botany_01`, `calathea_orbifolia_01`, placed `solid: false` on low ferns/moss so the player brushes smoothly past foliage).
  - Mossy forest floor dressing (`rock_moss_set_01..02`, `moss_01`, `root_cluster_01`, `dead_tree_trunk`, `dead_tree_trunk_02`, `tree_stump_01..02`) plus Berk Gedik's `park_bench` tucked in Giles's quiet east-side retreat alcove.

### D3: `conservatoryEncounter.ts` State Machine & Blind-Stalker Acoustic Loop
- **Decision:** Self-contained `SetPiece` (`src/world/setpieces/conservatoryEncounter.ts`, registered in `setpieces/index.ts`):
  - `breather`: Warm calm ambience; Giles & Okafor dialogue (`cons_giles_01`, `cons_okafor_01`) on entering `C01_conservatory`.
  - `reveal_cutscene`: Triggered on entering the central clearing (`T_cons_clearing`). Emits `conservatory:cutscene` (`active: true` for `~7.5 s`) while the Stalker steps into full bright grow-light, pauses `3 m` away, hears a hissing irrigation valve (`cons_valve_hiss`), snaps its head toward the valve, and stalks past — followed by Giles whispering *"It didn't see us... it's blind!"* (`cons_giles_02`).
  - `stealth`: Blind Stalker patrols the forest path waypoints (`cons_patrol`).
    - **15 s Mist Masking (`conservatory:mist_toggle`):** Activates overhead mist sprinklers for `15.0 s` (`mistRemaining`), emitting loud white-noise spray (`oneshot-mister-spray`) that suppresses player noise & machinery alerts.
    - **Bulkhead Pressurization (`conservatory:pressurize`):** Requires `1` pressurization cycle (`6.0 s`) to prime `D_C01_B01` and open the O2 purge interlock. Triggering while mist is **off** creates a loud acoustic ping that draws the Stalker rapidly toward the console; triggering while mist is **on** completes safely!
    - **Catch / One-Hit Kill:** If the Stalker hears the player during a quiet window (or player sprints within `3.2 m` unmasked) and closes within `1.45 m`, emits `conservatory:caught` -> player death / checkpoint reload (`cp_conservatory_entry`).
  - `tank_blast` -> `cleared`: Once bulkhead pressurization is primed, triggering `conservatory:ignite_tank` (while the Stalker is lured near the O2 manifold — or pulling it in via purge hiss for `2.5 s` before detonation!) fires `fire:ignite`, spawns scorch/explosion shockwave, throws the burning Stalker back into the foliage/duct, unlocks `D_C01_B01`, and saves `cp_conservatory_clear`.
  - Clean `conservatory:restore`, `level:reset`, and `dispose()`.

## Risks / Trade-offs

- **[Risk] 20 unique imported GLBs could add noticeable load/VRAM weight if textures are huge.** -> Mitigation: `npm run props` already downscales to WebP (`256 px/m` on 7 m trees, `512 px/m` on shrubs/rocks) and merges repeated copies per material; `importedProps.test.ts` enforces exact recorded byte sizes and `CREDITS.md` entries.
- **[Risk] Circular dome glass must trigger `exterior-ocean` without double-drawing flat walls.** -> Mitigation: Mark `C01_conservatory` outer shell edges `open` and include real ocean-window sockets/flags on `conservatory_dome` so `Level` activates the shared exterior ocean seamlessly.
