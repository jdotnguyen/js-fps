# 03 · Synthesis Lab

[Conversation guide](../README.md) · [Design](../design.md) · [Tasks 4.1–4.4](../tasks.md) · [Wing requirements](../specs/research-wing/spec.md)

## Approved references

![synthesis lab](../../../../public/assets/episodes/ep02/concept-art/synthesis-lab.png)

Frame Neil at the island on the left and the lit BS-03 alcove to the right. Establish depth with a window to the warm spine, cool bench tops, green drawers, one marked freezer and a locally lit hood. Group the radio and chipped mug by the machine. Use live cylinder capacities, target marks, liquids and switches for each variant.

## Ownership and connections

- Campaign interior after review — [W3.json](../../../../src/data/episodes/ep02/levels/research_wing/rooms/W3.json). Use `readLevel` for tooling.
- Proposed study — `/sandbox/ep02-synthesis.html`. Study the existing `src/world/kit/chemSynth.ts` and `/sandbox/chem-puzzle.html`. That sandbox covers the machine. The new room study needs the actual instrument with enough space to stand and operate it.
- New private files, if needed — `src/sandbox/ep02/synthesis/`, `src/data/episodes/ep02/studies/synthesis/` and `src/world/kit/ep02/synthesis/`. Keep new registration local to the study until coordinated.
- Read the affected sequences — [wing_lab](../../../../src/data/episodes/ep02/sequences/wing_lab.json), [wing_breach](../../../../src/data/episodes/ep02/sequences/wing_breach.json). Report any cross-room edits to the hub.

W3 owns its west pane immediately south of D_W2_W3. Coordinate the steel reveal with 01. Keep the corridor action visible from hiding and avoid occluding the lab door. Preserve Neil’s greeting and return paths, player approach and puzzle camera. Keep the BS-03 id `bs03` and the existing close-up.

## Review in two passes

1. **Study** — Build `/sandbox/ep02-synthesis.html` with Neil, island, glass and the live BS-03. Check entry, reverse and close-up, then compare variants in `/sandbox/chem-puzzle.html`. For the baseline, run `npm.cmd run playtest:serve -- ep02` and extend the printed scratch URL with `&jump=josh_lab`. Use the [review procedure](../README.md) for matching settings, texture sweeps and handoff. Stop for visual review.
2. **Campaign** — Transfer W3 and preserve bench routes and equipment access. Play `josh_lab` through calibration and check the exit at `josh_batch47`. At `josh_breach` watch the exterior action and radio unlock. Recheck the close-up and exit after a reload.

**Shots to retain.** `josh_spine` into W3, `josh_lab` at entry and during interaction, `josh_batch47` leaving, `josh_breach` looking out toward the disturbance.

**Interaction checks.** Check all variants in the machine sandbox. Play an actual calibration, leave and re-enter, recover progress, check the Batch 47 handoff and watch Neil’s exit, the cart disturbance, radio override and unlock in story order. The Stalker remains unseen at the door.

Run affected tests and any new rule checks. The starting set for this transfer is

```powershell
npm.cmd test -- ep02 src/world/wingLab.test.ts src/game/chemStation.test.ts src/game/chemPuzzle.test.ts src/world/wingBreach.test.ts
```

Save captures under `previews/ep02-overhaul/03-synthesis/`. Record baseline, study and subsequent campaign findings in `openspec/changes/ep02-research-wing-overhaul/handoffs/03-synthesis.md` using [the template](../handoff-template.md). Include the jump, measured camera, comparison, deviations, boundary requests and task IDs. Only the hub edits the shared checklist.
