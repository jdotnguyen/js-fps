# Proposal

## Why

Every visit to the same station should inherit a single edit to the architecture, furnishings, lights or aftermath. The current room-copy rule has already produced two versions of Arrival Concourse with different architecture, 14 versus 8 fallen crew and 168 versus 171 blood decal placements.

## What Changes

- Author a recurring physical location once. Each level keeps a small room file that places it and owns the events of that visit. Keep self-contained files for unique rooms.
- Share recurring objects and assemblies, including Car B, across rooms and episodes. Give procedural detail a stable identity across visits.
- Require explicit, validated story differences such as an unpowered fixture, a sealed passage or a later death. Keep the baseline shell, finishes, lighting, collision, bodies and decals identical everywhere else.
- Reconcile Arrival and Dispatch in Episodes 1 and 2, Departure, Upper Deck Access and Commons in Episodes 1 and 4, and the returning station and train scenes in Episode 5. Preserve episode routes, scene controls, save compatibility and isolated builds.
- Replace copy instructions in the authoring guide. Resolve references when assembling a level, without scripts that synchronize or rewrite room files.

## Capabilities

### New Capabilities

- `station-locations` defines shared locations and reusable objects, placement, visit-specific changes, deterministic construction, validation and continuity across the campaign.

### Modified Capabilities

- `content-layout` separates episode ownership of a level and its room instances from ownership of recurring physical content.
- `research-wing` replaces the requirements for copied Arrival rooms and an unchanged Dispatch footprint while retaining the dead end in Episode 1 and the two acts in Episode 2.

## Impact

The affected paths include level assembly and validation, browser and Node readers, scoped builds, shared kit registration, procedural generation, episode data, scene bindings, save restoration and playtest documentation. Existing level and room identifiers remain valid. The migration intentionally reconciles visible differences between visits.

Cross-episode persistence of player actions, combining levels, redesigning unrelated rooms and adding new story beats are out of scope. No new external service or asset pipeline is needed.
