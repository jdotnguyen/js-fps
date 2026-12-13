# 06 · Service corridor

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 7.1–7.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md)

## Approved references

![service corridor](../../../../public/assets/episodes/ep02/concept-art/service-corridor.png)

Keep the room short. Use asymmetric cable trays, a single maintenance tag and varied cabinet widths. Let the ruby beacon sweep diagonally across the cupboards. A cooler wedge of light and the worn line turning left lead to Sector Comms. Keep readable shadow away from the sweep.

## Ownership and connections

- Campaign interior after review — [W6.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W6.json). Use `readLevel` for tooling.
- Proposed study — `/sandbox/ep02-service.html`. Use a partial W7 and W0 as read-only neighbours in the study. Check the live W7 entrance and monitor spill before tuning the corridor.
- New private files, if needed — `src/sandbox/ep02/service/`, `src/data/episodes/ep02/studies/service/` and `src/world/kit/ep02/service/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [wing_death](../../../../src/data/episodes/ep02/sequences/wing_death.json), [wing_breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json). Report any cross-room edits to the hub.

Preserve D_W6_freight behind Josh, D_W0_W6 ahead and D_W6_W7 on the left. Consult 04 and 05 about either end. Leave W7, the rail call and W0 to their owners. Preserve the closed Freight return, Heins encounter sightline and the darkness ahead after the call.

## Review in two passes

1. **Study** — Build `/sandbox/ep02-service.html` with the left turn, live beacon sweep and adjoining doorways. Compare neutral and red frames from the same camera. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=josh_service`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Transfer W6 and coordinate both ends. Verify `wing_service` and `josh_service` show the intended turn, door states and legible lighting. Complete `josh_comms`, reload service and comms checkpoints and approach Freight from `jay_r16c`. Verify release and persistent lock behaviour.

**Shots to retain.** `wing_service` in normal light, `josh_service` at the first red sweep, `josh_comms` returning after the call, `jay_r16c` walking back to the freight door.

**Interaction checks.** Play from the vestibule through the relay call. Confirm the freight lock, locked route ahead until release, readable turn into Comms and the route back to R16c. Reload the service and comms checkpoints and check Jay cannot restart Freight.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/wingDeath.test.ts src/world/researchWing.test.ts src/world/freightVestibule.test.ts
```

Save captures under `previews/ep02-overhaul/06-service/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/06-service.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
