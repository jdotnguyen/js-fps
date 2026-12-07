# Proposal: Episode 3 The Conservatory (Circular Arboretum Dome & Bright-Light Stalker Encounter)

## Why

After surviving the pitch-black vertical stairwell chase (`ep03-stairwell-chase`) and collapsing Flight 8B behind them, Dr. Tomas Okafor and August Giles step through `S02_vestibule` (`y = 32 m`) into **The Conservatory** (Episode 3 Beat 4 on `docs/episode-roadmap.md`): a lush, warmly lit circular deep-sea forest dome under the dark ocean. This area delivers three pillars of Episode 3: a brief warm emotional breather (Giles's hidden sanctuary), an open bright-light scripted walk-past cutscene that reveals the Vault A Stalker's blindness to Okafor and Giles for the first time, and a tense acoustic stealth & machinery encounter culminating in an exploding pressurized O2 tank that clears the way to the Ocean Glass Skybridge.

## What Changes

- **20 Imported Botanical & Dressing 3D Assets (`docs/imported-props.md`):**
  - Imports and WebP-optimizes 19 CC0 Poly Haven trees, shrubs, ferns, tropical plants, mossy rocks, roots, fallen logs, and stumps (`island_tree_01..03`, `shrub_01..04`, `fern_02`, `anthurium_botany_01`, `calathea_orbifolia_01`, `pachira_aquatica_01`, `moss_01`, `rock_moss_set_01..02`, `root_cluster_01`, `dead_tree_trunk`, `dead_tree_trunk_02`, `tree_stump_01..02`) plus Berk Gedik's CC BY 4.0 `park_bench` into `public/assets/models/props/`, with trunk-only canopy colliders in `src/world/kit/importedProps.ts` and attribution in `CREDITS.md`.
- **Circular Arboretum Dome Kit & Room (`C01_conservatory`):**
  - Adds `conservatory_dome` kit piece (`src/world/kit/conservatory.ts`): a `28 m x 28 m` (`7 x 7` cell, `14 m` tall) circular steel-and-glass geodesic dome at Deck 9 (`y = 32 m`) with 360-degree real ocean glass (`exterior-ocean` floodlights & swimming fish), a raised circular outer perimeter walkway (`~2.4 m` wide), a `~20 m` diameter wooded central forest floor with winding pathways, full warm grow-lights kept on throughout, a circular overhead mist-sprinkler ring (`misterCycle.ts`), a pressurized O2/heater tank manifold (`fire.ts` + `scorch_mark`), and an interactive **Climate & Bulkhead Console**.
  - Connects `C01_conservatory` directly north of `S02_vestibule` via `D_S02_C01` inside Episode 3's continuous level (`src/data/episodes/ep03/levels/stairwell/`), with `D_C01_B01` leading north toward Beat 5's Ocean Glass Skybridge and checkpoints `cp_conservatory_entry` and `cp_conservatory_clear`.
- **Conservatory Encounter Set Piece (`src/world/setpieces/conservatoryEncounter.ts`):**
  - **Calm breather:** Warm ambient sanctuary & Giles/Okafor dialogue beside Giles's park bench.
  - **Accidental walk-past blindness reveal:** Scripted freeze-in-full-light cutscene where the Stalker pauses feet away, pivots toward a hissing irrigation valve, and stalks past — revealing it is blind.
  - **Acoustic stealth + Climate Console + exploding O2 tank:** Toggle **15 s white-noise mist sprinklers** to mask footsteps & bulkhead pressurization (one-hit kill if caught in a quiet window), then trigger the **O2 tank purge & ignition blast** (`fire:ignite` + scorch) as the Stalker investigates the manifold — seemingly killing it (charring it for Beat 5's Hale Booth climax) and unlocking `D_C01_B01`.

## Capabilities

### New Capabilities
- `conservatory`: Circular `28 m x 28 m` ocean-glass arboretum dome with perimeter walkway and wooded central forest pathways, bright-light walk-past blindness-reveal cutscene, Climate & Bulkhead Console with 15 s white-noise mist masking, blind-Stalker acoustic stealth, and exploding pressurized O2 tank climax.

### Modified Capabilities
- None (isolated strictly to Episode 3 level/dialogue/setpiece files, new `conservatory` kit/setpiece modules, and imported prop entries; zero edits to `ep01`, `ep02`, or `src/world/level.ts` room-specific code).

## Impact

- **Lean Testing Alignment:** Unit tests guard only imported-prop record/credits integrity, circular dome & pathway clearance bounds, `conservatoryEncounter` state machine / 15 s mist masking / quiet-window alert / checkpoint restore / disposal; visuals, foliage look, ocean glass, mist clouds, fire VFX, and audio pacing are verified in the browser.
