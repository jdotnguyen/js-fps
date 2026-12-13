# 01 · Research Spine and vault posts

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 2.1–2.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md)

## Approved references

[Original Research Spine painting](../../ep02-research-spine-refinement/research-spine.png) · [Earlier placement notes](../../ep02-research-spine-refinement/placement.md)

![vault checkpoint](../../../../public/assets/episodes/ep02/concept-art/vault-checkpoint.png)

Frame the approach from the south under the TAG fascia. Let the ceiling bundles turn down into the two vault headers. Keep the worn lines readable in reflection. Under individual pendants, relaxed Pruitt guards A-09 on the west and attentive Kerrigan guards B-47 on the east. Preserve their current Jay models and live paired displays. No guard desk or window into a vault.

## Ownership and connections

- Campaign interior after review — [W2.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W2.json). Use `readLevel` for tooling.
- Existing study — `/sandbox/research-wing.html`. Existing `src/data/episodes/ep02/researchStudy.ts` for the spine only. Leave its shared exports and old office mode compatible. Use a separate study page for experiments with the checkpoint if the common viewer needs changes.
- New private files, if needed — `src/sandbox/ep02/spine/`, `src/data/episodes/ep02/studies/spine/` and `src/world/kit/ep02/spine/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [wing_vaults](../../../../src/data/episodes/ep02/sequences/wing_vaults.json), [wing_breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json), [wing_jay_pass](../../../../src/data/episodes/ep02/sequences/wing_jay_pass.json). Report any cross-room edits to the hub.

Measure the 4 m study against the production 8 × 36 m hall. Keep 3 m clear down the middle. Preserve cart landing space and the room-specific reveal depths from the previous placement notes. Share outgoing openings with 02, 03, 04 and 05. Leave W1, W5a/b/c and W10 interiors alone.

## Review in two passes

1. **Study** — Frame the W2 approach, service runs and two distinct posts in `/sandbox/research-wing.html` at views 1 and 4. Compare both paintings and record all dependent openings. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=josh_spine`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Fit approved W2 details to the shared boundaries. Walk `josh_spine` and `josh_vaults` to confirm signs, live screens, clear aisle and moving intercept. Check the throw at `josh_breach`, both trails at `josh_trails` and the pass return at `jay_vaults` after reload.

**Shots to retain.** `josh_spine` north under the sign, `wing_vaults` from between the posts, `josh_vaults` during the intercept, `josh_trails` facing back to Freight, `jay_vaults` after the breach.

**Interaction checks.** Walk the intercept and guard exits. Check both trails, the lobby fire, the Keeper entrance, forced door, pass return and empty posts after reload. Inspect each pane from both sides. Confirm power loss changes the lighting.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/kit/corridor.test.ts src/world/roomJoin.test.ts src/world/wingVaults.test.ts src/world/wingBreach.test.ts
```

Save captures under `previews/ep02-overhaul/01-spine/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/01-spine.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
