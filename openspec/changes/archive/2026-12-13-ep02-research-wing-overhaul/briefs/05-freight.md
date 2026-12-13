# 05 · Freight Storage and connectors

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 6.1–6.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md) · [Freight requirements](../specs/freight-storage/spec.md)

## Approved references

![freight storage](../../../../public/assets/episodes/ep02/concept-art/freight-storage.png)

Frame the skewed container against dark negative space, with the dispatch grille and lit mezzanine readable separately. Break up rack silhouettes using empty shelves, a tarp, cable drums and individual loads. Keep the station clean outside displaced cargo, contact marks and scene-driven damage. Let fan shadows move across the lit floor.

## Ownership and connections

- Campaign interior after review — [freight_entry_hall.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_entry_hall.json), [freight_hall.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_hall.json), [freight_exit_vestibule.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_exit_vestibule.json). Use `readLevel` for tooling.
- Proposed study — `/sandbox/ep02-freight.html`. Read `openspec/specs/freight-storage/spec.md`, `docs/physics.md`, `src/world/kit/freight.ts` and the relevant `src/world/setpieces/freight/` modules. Keep the actual rack, hoist and encounter machinery authoritative.
- New private files, if needed — `src/sandbox/ep02/freight/`, `src/data/episodes/ep02/studies/freight/` and `src/world/kit/ep02/freight/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [freight_storage](../../../../src/data/episodes/ep02/sequences/freight_storage.json), [wing_death](../../../../src/data/episodes/ep02/sequences/wing_death.json). Report any cross-room edits to the hub.

Keep the 32 × 24 m hall, four rack rows, five blocked lanes and the single stair. Authored compass labels are rotated 180° in station space. Preserve W2 signage, D_freight_entry, the shared dispatch passage and D_W6_freight with 06. The calm vestibule remains legible while looking back. Validate moving volumes as well as stationary clearance.

## Review in two passes

1. **Study** — Build `/sandbox/ep02-freight.html` at encounter scale. Compare the double-door, booth and dispatch views under normal, blackout and essential power. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=freight_entry`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Transfer the three freight rooms without displacing encounter volumes. Check all five closures at `freight_entry`, flashlight route at `freight_dark` and restore at `freight_booth`. Play the full sequence from `freight_entry` and revisit `freight_open` and `freight_cover`. Check rack events, chase, gate sightline, reload and the natural exit to service.

**Shots to retain.** `freight_entry` through the doors, `freight_dark` with flashlight, `freight_booth` for the control sightline, `freight_open` on descent and `freight_cover` on the return. Also enter naturally from `josh_trails` after the fire.

**Interaction checks.** Play denied exit through blackout, hopper, restored essential power, hoist, both rack falls, chase and grille escape. Preserve camera sightlines, walkable gaps, Stalker navigation, sound cues, throws, physics fallback and safe restore. Recheck `josh_service` on the other side. A static study cannot sign off the encounter.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/freightStorage.test.ts src/world/freightVestibule.test.ts src/world/kit/freightRack.test.ts src/world/setpieces/freight/freightStorage.test.ts
```

Save captures under `previews/ep02-overhaul/05-freight/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/05-freight.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
