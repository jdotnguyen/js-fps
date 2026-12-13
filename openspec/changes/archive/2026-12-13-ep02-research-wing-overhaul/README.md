# Episode 02 · Research Wing overhaul

**[Copy a room prompt](prompts.md)** · [Proposal](proposal.md) · [Design and openings](design.md) · [Master tasks](tasks.md) · [Handoff template](handoff-template.md)

The paintings in the six briefs are approved. Each room gets a playable study and a matched review against the current campaign before transfer. The endpoint is the connected `research_wing` level.

## Wave 1 integration

The user approved Wave 1 and delegated the remaining creative decisions on 12 December. Keep moving through implementation and connected verification. See the [integration record](handoffs/joins.md) for progress.

[Shared opening measurements and performance baseline](handoffs/joins.md) · [Spine handoff](handoffs/01-spine.md) · [Office handoff](handoffs/02-offices.md) · [Lab handoff](handoffs/03-synthesis.md)

Each room now has a dedicated viewer. Use the links below as paths on the private sandbox server. Keep the original research-wing viewer for comparison. Only the integration lead reconciles completed tasks.

The [ten adjoining room concepts](../../../docs/concepts/ep02/next/index.html) and [dispatch and freight connectors](../../../docs/concepts/ep02/connectors.png) guide the remaining production work. Keep the terminal, doors, tracks and hands-on equipment fully functional. Where a room needs to change size, verify both sides of the join, including practical lights and saved landings.

## Companion changes

| Assignment | Campaign coverage |
| --- | --- |
| [Berth and security](../ep02-arrival-art/proposal.md) | W8 and W1 |
| [Vaults and cold feed](../ep02-containment-art/proposal.md) | W5a, W5b, W5c, W10 and W11 |
| [Comms and south track](../ep02-rail-art/proposal.md) | W7, W7a, W12 and W13 |
| [Arrival station](../ep02-arrivals-art/proposal.md) | Episode 02 R16a, R16b and R16c |
| [Descent and security room](../ep02-cinematic-art/proposal.md) | Opening, credits prelude and mid-roll environments |
| [Menu through credits](../ep02-menu-to-credits/proposal.md) | Fresh profile, selection, both acts, finale and return |

## Assignments

| Wave | Brief | Campaign interiors | Tasks | Starting point |
| --- | --- | --- | --- | --- |
| 1 | [01 · Research Spine and vault posts](briefs/01-spine.md) | `W2` | 2.1–2.4 | [Study](../../../sandbox/ep02-spine.html) · `/sandbox/ep02-spine.html` |
| 1 | [02 · Research Offices](briefs/02-offices.md) | `W4` | 3.1–3.4 | [Study](../../../sandbox/ep02-offices.html) · `/sandbox/ep02-offices.html` |
| 1 | [03 · Synthesis Lab](briefs/03-synthesis.md) | `W3` | 4.1–4.4 | [Study](../../../sandbox/ep02-synthesis.html) · `/sandbox/ep02-synthesis.html` |
| 2 | [04 · Dock and dispatch decontamination](briefs/04-decon.md) | `W9`, `W0` | 5.1–5.4 | [Study](../../../sandbox/ep02-decon.html) · `/sandbox/ep02-decon.html` |
| 2 | [05 · Freight Storage and connectors](briefs/05-freight.md) | `freight_entry_hall`, `freight_hall`, `freight_exit_vestibule` | 6.1–6.4 | [Study](../../../sandbox/ep02-freight.html) · `/sandbox/ep02-freight.html` |
| 2 | [06 · Service corridor](briefs/06-service.md) | `W6` | 7.1–7.4 | [Study](../../../sandbox/ep02-service.html) · `/sandbox/ep02-service.html` |

Use the shared checkout and the existing Episode 02 capture lock. Run memory-heavy browser captures and builds one at a time. Keep each session short so other teams can verify their work.

## Who edits what

- **Room owner** — Own the study and separate files named in the brief. Run .1 and .2 first. Document your own task IDs in `handoffs/<brief-name>.md`. After a visual review and coordinated transfer, run .3 and .4 on your named room interiors. Preserve unrelated work in the checkout.
- **Hub** — Own sections 1 and 8, [tasks.md](tasks.md), [shared openings](handoffs/joins.md) and cross-room edits. Reconcile evidence from owners. Groups can build separate interiors in parallel. Integrate each shared seam once.
- **Shared files** — Hub owns `doors.json`, `level.json`, shared cutouts and visibility agreements, shared sequences and registration, level-wide setpieces, shared kit, rendering, materials, cast, sandbox viewer and dependencies. A room owner implements the agreed room side only. Put requests for common changes in the handoff with the proposed interface, consumers and acceptance check. The hub registers Episode 02 pieces and scenes once in [ep02.ts](../../../src/world/episodes/ep02.ts), verifies them and records availability. Keep episode imports out of shared kit files, `registry.ts` and `level.ts`.
- **Reference material** — Use the paintings linked in each brief. The seven room images already live in [Episode 02 concept art](../../../public/assets/episodes/ep02/concept-art/). For the original hall see the earlier spine change, or search its archive for `research-spine.png` if moved. Keep artwork out of room surfaces. Use the current models and existing interactions. Avoid additional copies of the art.

## Shared review procedure

1. Read repository [guidelines](../../../AGENTS.md), [grid](../../../docs/modular-grid-standard.md), [surface dressing](../../../docs/surface-dressing-standard.md), [playtesting](../../../docs/PLAYTEST.md), [study controls](../../../docs/research-wing-sandbox.md), [design](design.md) and the relevant [wing](specs/research-wing/spec.md) or [freight](specs/freight-storage/spec.md) delta. Consult current specs under `openspec/specs/`, including research-wing, freight-storage, room-visibility, surface-textures, level-kit and chem-synthesizer where relevant. Read [physics](../../../docs/physics.md) before work involving physical bodies.
2. Capture an Episode 02 baseline using `npm.cmd run playtest:serve -- ep02`. Append `&jump=<jump>` to the scratch URL it prints. Use the unscoped `npm.cmd run playtest:serve` for the Episode 1 control and cross-episode checks. Use the brief's actual jump names. Rebuild the frozen copy after edits. Plain wing jumps can open doors and skip scenes. Verify real story transitions separately.
3. For sandbox pages only use `npx.cmd vite --mode playtest --port 5200` on its printed port, with Vite WebSocket suppression. Use an isolated headless context, stub pointer lock before navigating and observe the shared-machine rules in AGENTS.md. Stop your own sessions when finished, including `npm.cmd run playtest:serve -- stop <port>` for the campaign. Never use shared ports 5173 or 4300.
4. Save a 16:9 player-height hero view, a reverse view and a state comparison. Record the camera, FOV and lighting. Match baseline and final campaign settings. Walk obliquely, look through the openings in motion and check metre scale with `&checker`. Compare adjacent bays for patterns, incorrect UV scale and repeated wear. Keep the painting, study and campaign captures labelled separately.
5. Compare warmed `&perf` samples at the same size, quality and view for at least the overlay's rolling interval. Log frame time, 1% low and draw calls. Repeat noisy results with other captures closed. Investigate reproducible regressions, especially extra lights, reflections, physics and multi-room visibility. Sandbox performance alone cannot establish campaign cost.
6. Compare study and campaign against the painting and record differences, join decisions, interactions and restores in the [handoff](handoff-template.md). Review and revise until the playable picture matches the intended composition. Run focused tests and typecheck. Report blocked or unmeasured checks accurately.
