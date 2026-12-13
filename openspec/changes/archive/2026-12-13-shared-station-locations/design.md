# Design

## Context

`assembleLevel` already sits between the file readers and shell construction. Browser entries eagerly import their own JSON inside a lazy level module. Node tools use `readLevel` and `readLevelParts`. Both rely on level order, door edges, source-aware validation and the same assembled room data. This is the point to resolve shared content.

Sharing kit pieces alone leaves placement, finishes and fixture assignments in separate files. Arrival also uses separate builders in `ep01Transit.ts` and `ep02/arrivals-art/`. Episode 5 dresses some rooms again after construction in `fitSouthLine`. See [the proposal](proposal.md) for the scope.

## Goals / Non-Goals

Authors should be able to follow a room reference to the single file controlling its appearance. A level must build independently and keep its own scripts, progression, bindings and runtime objects. A change to one visit must be identifiable in review.

Keep the existing shell builder, 4 m grid, level ids and file-based authoring. Exclude a general scene editor, arbitrary inheritance, file generation, a unified world map and transferring mutable state between episodes.

## Decisions

### D1. Give a location one definition and each visit one local file

Keep `level.json`, `doors.json` and `rooms/<id>.json` in each level. A room file is either the existing standalone shape or a reference. A minimal visit looks like this.

```json
{
  "id": "R16b",
  "location": "thalassa/arrival-concourse"
}
```

Resolve this key to `src/data/locations/thalassa/arrival-concourse.json`. The location owns the common name, palette, height, floor, layout, atmosphere, water, fixture definitions, props, static dead NPCs, surface marks and reusable attachment points. Keep palette explicit where local map areas differ. Local files own level-facing names or areas where necessary, visibility links, live NPCs, spawns, triggers, walks, local anchors, bindings and story changes. Scripts retain control of timed events. Checkpoints, pickups and door connections stay in the existing level files.

Use `src/data/prefabs/<key>.json` for repeated assemblies of existing pieces, fixtures and sockets in object coordinates. Keep simple reusable kit pieces as kit pieces. Put shared geometry builders behind `src/world/kit/shared.ts`. A location or standalone room can place a prefab. Prefabs contain leaf pieces only and cannot reference rooms or other prefabs. Reject invalid reference kinds at the source. A copied room, a script that updates copies, or a direct import from an earlier episode would all leave either multiple authoring sites or an episode dependency.

### D2. Use stable member keys and narrow visit changes

Give each addressable member a stable key within its definition. Group a body with the decals that belong to it where they share a story change. Use separate placement keys for repeated objects. Keep order explicit in arrays. Bind a member's local key to the existing runtime id for any light, actor, prop or anchor addressed by a script. For repeated visits in one level, derive unique private ids from room and member keys unless an explicit binding preserves a public id. Check uniqueness after expansion.

Allow only these differences, each recorded with a story reason.

- A named boundary can connect to a local door, seam or adjoining window, or use its shared closed treatment.
- A named fixture, prop or group can start in an allowed state such as off, shut, missing or damaged. Use existing power, flag and scene controls for transitions and restore. A removed group also releases its collision, lights and dependent marks.
- A visit can add distinct story content, such as Josh's body, Mina, a document or damage caused by that visit. Keep script-spawned actors under their existing controller to avoid a second spawn.

Resolve named changes against the original members, then append local additions in declared order. Reject missing keys, overlapping group and member edits, duplicate additions, unbound required controls, unknown fields, full-array replacements and edits by array index. A generic deep merge would hide stale references and allow complete room copies to return as overrides.

### D3. Resolve once before generating shells

Pass a read-only catalogue to the same pure resolver from both readers. Use explicit shared JSON imports grouped by location and its prefab dependencies in the lazy browser level entries. The Node reader resolves the same keys from disk through the level reader. Validate keys against the catalogue, reject traversal and duplicate definitions, and check catalogue coverage in tests. Keep campaign discovery and the scoped level glob intact. Avoid an eager global room import, a network fetch per room or a script writing expanded JSON.

1. Check the level list and local room id as today. Validate reference and source shapes. Expand shared members into fresh data per visit, preserving provenance down to member and field for `inLevelFile`.
2. Use station grid coordinates for the original placement. A visit may translate the definition by integer grid cells. Apply the same offset in metres to positions, volumes, lights, water bounds, decal surfaces and sockets. Local story data uses level coordinates or named sockets. Place prefab parts with one rigid transform including yaw, rotating directions and colliders together. No scaling or arbitrary room rotation is needed.
3. Match each declared boundary to the level's door edges or adjoining seam. A missing connection selects the closed wall, backed glass or sealed door treatment. Reject unmatched connected edges, overlaps and open seams into empty space. Generate shell pieces once from the resolved layout and actual doors.
4. Preserve the level's ordering and pass the result through existing level, kit, reference and reachability checks. Keep private construction metadata typed through validation. Report both the use site and original authoring path for failed expansions. Leave standalone readers and test fixtures working without a catalogue.

Sharing mutable scene nodes would couple lighting, physics and disposal. Only immutable definitions and existing cacheable resources are shared. Each visit constructs its own room group and releases it through normal level disposal.

### D4. Separate visual identity from runtime identity

`Rng.fork` advances its parent. The current level seed, room id, position and iteration order can all change the result. Derive independent streams for shared members from the location or prefab key and the member key, using local cell and face for generated tiles. Preserve the legacy stream for unrelated rooms, including its advancement when shared members are built. Apply stable identity in both synchronous and incremental construction. Use the same principle for fixture flicker, body model choice and `stainBody`, which currently uses actor id. Preserve authored decal parameters, wall relief lookup, explicit materials and reduced-gore filtering.

Resolve shared lights to a named source and emitter within that source, including ceiling cells and moving train fixtures. Track emitted slots by source while building. Validate kind, ownership and single claim before attaching controls. Keep legacy numeric slots for standalone data. Array indices alone can silently move a beacon control onto a different fixture. Common lighting means identical fixtures and baseline settings at equivalent power and time. Camera exposure, quality settings and story blackouts still apply.

### D5. Reconcile the physical spaces before retiring copies

Use the following starting choices for migration. Compare common views and reconcile compatible details once in the shared file. Do not concatenate two prop lists or keep parallel art sets selectable by episode.

| Location | Shared baseline and visit boundaries |
| --- | --- |
| Arrival dock and concourse | Retain the Episode 1 platform, arch, pillar sightlines, massacre staging including `r16_pillar_body`, and ride clearances. Incorporate compatible Episode 2 enamel, brass, signage and service fittings into the same construction. Align every body and mark with the final surfaces. Keep maintenance access, Josh's blackout and Heins's route local. |
| Dispatch | Use the Episode 2 two-cell office at `[16,12]` and `[17,12]`. Its east neighbour `[18,12]` belongs to `W0`. Seal that boundary in Episode 1. Preserve the north door, dispatch console, route diagram and instruments. Keep documents, Josh's fate and search interactions in their story visits. Retaining the three-cell office would displace Decontamination. |
| Departure and access | Share `R15a` with `UR15a` and `R15c` with `U01`. Resolve the docked car, boarding side, rail movement, closed routes and Katie's reader through local bindings. Keep the common platform and stair access clear in both directions. |
| Commons | Share `R02` with `U10C`. Use the breakfast layout, counter, dining area, booth and fixtures. Bind the backed window or actual landing to the same opening. Keep the closed pass, tipped chair, afternoon lighting state and Priya's reveal local to the return. |
| Rolling stock | Build on `transit_train_shell` and `trainCarTrim`. Reuse the 9 m by 3 m by 2.9 m car, fittings, light sources and collision through ride stages and revisits. Bind car identity, boarding side, motion and controls separately. Fit the common cabin into Episode 5's 12 m staging envelopes with transition space outside the cabin. Retire the alternative interior in `kessler/carInterior.ts` once the observation view and end connections work. |
| South Line | Place the common dock twice for `SL03` and `SL05`, the common office for `SL06` and the car for `SL04`, `SL07` and its appearance at `K01`. Keep Kessler's platform distinct. Refit the local connecting cells and thresholds to the full rooms. Replace generic habitat dressing on shared visits. Preserve the private lift, camera review, scene order, southbound view and interactions. |

The current South Line platforms are each three by two cells, the dock is three by three and the local office is two by two. Translation alone cannot fit these. Reposition the connected visits, their doors, view and control anchors, staged actors and camera paths together. Use the same physical boundaries with local route bindings. Check for other hard-coded world positions in the South Line scene and app. Keep the earlier levels' coordinates stable.

### D6. Preserve saved positions as well as names

Saved games carry absolute coordinates. Retain all public level, room, checkpoint, jump and sequence ids. Introduce a one-time save migration via `src/game/save.ts` for affected old coordinates, keyed by old level and unambiguous old bounds with checkpoint or act information at boundaries. Translate valid relative positions. If the old point falls outside the new floor or intersects a solid, use the corresponding safe visit anchor. Preserve view, items, flags, map knowledge and progression. Leave unaffected positions alone and verify repeat loads never apply an offset twice. Reusing room ids alone would leave some players inside walls.

## Risks / Trade-offs

- Extra detail can exceed the budget of the lighter visit. Measure per-room draws, triangles, shadow slots and body residency on both paths. Optimize the shared construction and retain visibility culling.
- An addition may move a script target or invalidate a camera sightline. Check binding and clearance contracts and compare paired views at the same eye height, settings and light state.
- A missing scoped import may pass in a full build. Exercise each affected scoped build and compare with the campaign. Check that unrelated episode modules stay excluded.
- A new location may be copied accidentally. Document promotion on second use and keep a contract check for known visit-to-location identities. Similar display names alone cannot identify a physical place.

## Migration Plan

Introduce compatible readers and synthetic tests first. Extract the common car and fittings, then migrate paired visits together, starting at Arrival. Complete Departure and Commons before fitting South Line. Remove each obsolete builder and registration after all consumers switch. Record paired playtest evidence and exercise old saves before shipping.

Keep each migration reversible as a unit with its references and bindings. Before release, revert the affected pair and its coordinate migration together if needed. Keep the dual reader until all groups pass. After saves have shipped, retain the version reader and use a forward repair for changed coordinates. Never rewrite authored level files or player saves in bulk.
