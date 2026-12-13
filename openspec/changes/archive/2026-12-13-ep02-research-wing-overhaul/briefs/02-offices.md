# 02 · Research Offices

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 3.1–3.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md)

## Approved references

![office shift](../../../../public/assets/episodes/ep02/concept-art/office-shift.png)

![office breach](../../../../public/assets/episodes/ep02/concept-art/office-breach.png)

Keep the two analysts legible across the desks from the glass. Revisit the same frame after the breach. Keep chart, fern, racks and desks still. Change vent, chairs, paper trace, tipped mug, task lighting and the surviving display. Carry the tactile depth of the painted fittings into the 3D version. Preserve Petrakis at the north wall and Hartley beside the desk.

## Ownership and connections

- Campaign interior after review — [W4.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W4.json). Use `readLevel` for tooling.
- Existing study — `/sandbox/research-wing.html?offices`. Existing `src/data/episodes/ep02/telemetryStudy.ts` and `src/world/kit/telemetryOffice.ts`. Use views 1–3 and B for paired comparisons. The common viewer and `researchStudy.ts` stay with their owners.
- New private files, if needed — `src/sandbox/ep02/offices/`, `src/data/episodes/ep02/studies/offices/` and `src/world/kit/ep02/offices/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [wing_office](../../../../src/data/episodes/ep02/sequences/wing_office.json), [wing_breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json), [wing_jay_pass](../../../../src/data/episodes/ep02/sequences/wing_jay_pass.json). Report any cross-room edits to the hub.

W4 owns the west pane, W2 frames it. The local slider is south of the pane, but D_W2_W4 is north of it in the campaign. Recompose for this order before porting. Prove the 8 × 8 m option with the third desk, north and east racks, south-wall Tokyo console, vent, shelf and all three readable files. Keep more depth if needed.

## Review in two passes

1. **Study** — Adapt `/sandbox/research-wing.html?offices` to campaign frontage and fit all interactions. Capture matched B states from views 1 and 2 and document the viable footprint. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=wing_offices`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Transfer W4 and bind the changed dressing to existing scene states. Walk `josh_spine` and `wing_offices` to check the greeting, lock, seat alignment and intact view. Check both alarm entry conditions, the unseen swap through `josh_breach`, the reveal at `josh_trails` and the files and console on a `jay_vaults` return and reload.

**Shots to retain.** `josh_spine` through the window and `wing_offices` inside. Match the original camera after the hidden change from `josh_trails`. Walk in as Jay from `jay_vaults`.

**Interaction checks.** Check the greeting, ongoing conversation, cover and door behaviour with Josh inside and outside at alarm. Preserve `wing_office_dead`, the fallen archive, console and search progress after load. Keep blood on jambs and threshold clear of the opening and glass. The B toggle only previews the endpoints.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/wingOffice.test.ts src/world/wingBreach.test.ts src/world/roomJoin.test.ts
```

Save captures under `previews/ep02-overhaul/02-offices/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/02-offices.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
