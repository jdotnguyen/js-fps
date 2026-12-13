# 04 · Dock and dispatch decontamination

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 5.1–5.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md)

## Approved references

![dock decontamination](../../../../public/assets/episodes/ep02/concept-art/dock-decontamination.png)

Use the painting for the W9 rinse, with isolated water trails on the dock pane and warm light beyond. Use brushed steel, coved epoxy edges, recessed drains, spray bars and a clipped squeegee to define the work. Give smaller W0 its own sparse arrangement and emergency lighting. Avoid copying the dock view or its wet-glass pattern.

## Ownership and connections

- Campaign interior after review — [W9.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W9.json), [W0.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W0.json). Use `readLevel` for tooling.
- Proposed study — `/sandbox/ep02-decon.html`. Review `src/world/kit/deconSpray.ts`. Use the existing spray and sound events. Provide distinct W9 and W0 views in the same study.
- New private files, if needed — `src/sandbox/ep02/decon/`, `src/data/episodes/ep02/studies/decon/` and `src/world/kit/ep02/decon/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [wing_arrival](../../../../src/data/episodes/ep02/sequences/wing_arrival.json), [wing_breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json), [wing_death](../../../../src/data/episodes/ep02/sequences/wing_death.json). Report any cross-room edits to the hub.

Preserve W9 split doors between W2 and W8, the paired window bays and north one-way glazing, dark from inside and clear from the spine. Keep W8’s existing vehicle and dock. W0 is one cell with three routes to R16c, W1 and W6. Agree D_W0_W6 with 06. Keep controls, speakers and thresholds clear.

## Review in two passes

1. **Study** — Build `/sandbox/ep02-decon.html` with both distinct chamber layouts. Compare W9 rinse and idle views and W0 emergency clearance. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=josh_dock`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Transfer W9 and W0. Check `wing_dock_decon`, `wing_decon` and the full `josh_dock` arrival for spray timing, release and one-way glazing. Walk from `josh_service` after the call, then `jay_r16c` and `jay_dock`. Confirm story exceptions and silent emergency passage after restore.

**Shots to retain.** `wing_dock_decon` looking both ways, `josh_dock` during and after the rinse, `wing_decon` in W0, `josh_service` approaching the lock, `jay_r16c` and `jay_dock` in the emergency.

**Interaction checks.** Play Hale and Josh through the arrival and repeat dock entry. Check reverse travel, lock timing, drying and release. After the breach preserve silent passage except the story locks on the fire and Comms routes. Verify the absence of repeated cycling or PA after reload.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/wingArrival.test.ts src/world/researchWing.test.ts src/world/wingDeath.test.ts
```

Save captures under `previews/ep02-overhaul/04-decon/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/04-decon.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
