# Tasks

## 1. Service distribution junction

- [x] 1.1 Add the Episode 04 kit export in `src/world/kit/upperWorks.ts` and coordinate registration with integration. Check the scoped registry resolves the new U13 pieces.
- [x] 1.2 Rework U13 with a glazed fork, lane markings, pressure frames, lamp pools and a physical reader in `upperHunt.ts`. Confirm the reader uses the agreed access signal and the lift retains its own signal. Review both lanes and the open shortcut against G1 in the coordinated `ud_ring` browser check.
- [x] 1.3 Add `src/world/upperWorks.test.ts` using one validated `readLevel('upper_deck')` build. With the plant doors shut, check clearance at the exterior marks and navigation between them and the Washroom approach. Run `npm test -- ep04 src/world/upperWorks.test.ts`.

## 2. Machinery hall

- [x] 2.1 Build and place the U14 separators, grating crossovers, hoist and layered light sources while retaining the encounter lights and anchors. Check changing sightlines and headroom from the west and north doors in the coordinated `ud_plant` browser review against G2.
- [x] 2.2 Extend the scoped route test for each plant door in isolation, interior paths and checkpoint clearance. Run `npm test -- ep04 src/world/upperWorks.test.ts src/world/setpieces/priyaArmFight.test.ts` and check that Priya can return and leave via the Washroom in the coordinated `ud_armfight` browser run.

## 3. Operations Lock

- [x] 3.1 Replace the U15 interior placement with the close pressure surround, handset, rails, gauges and dome light. Check the actual U16 vista, clear threshold and side fittings from `ud_lock` in the coordinated browser review against G3.
- [x] 3.2 Verify supply access and the checkpoint route through the open lock with the focused test. Run `npm test -- ep04 src/world/upperWorks.test.ts src/world/upperDeck.test.ts`.

## 4. Integrated pursuit

- [x] 4.1 Review the central private playtest from `ud_plant` through `ud_ring` to `ud_lock` after controller integration. Verify that the green reader matches Priya’s shortcut, both lanes remain usable under pursuit and resuming at the lock gives a clear exit. Record any visual differences from G1–G3 for correction.

## Review notes

The first central captures used the 13:27 build. The focused three-room test passed with the new kit, including single-door routes, supplies, checkpoints and encounter anchors. A separate clearance sweep passed along both sides of each glazed fork and the lock threshold at 1.2 m width.

- **G1** The facing view hid the glazing behind its end post. Narrowed the post, moved the review point off axis, added a warm lane lamp and reduced glare on the gauge. The reader was amber in the art visit. A direct event check confirmed green on open and unlocked closure, amber on relock and reset. The lock slot now lines up with the swipe cue. Check `ud_junction_view` during `ud_ring` with access open.
- **G2** The west approach showed the crane, grates and exits but the near drum presented its blank side. Turned the inspection cover toward the crossing, reduced hot reflections and added the cloth on the near rail. Recheck `ud_machinery_view` and the north approach in `ud_plant`.
- **G3** The art visit still showed the previous bench and wall sign. The new curved surround, handset, dome and dials need an open-door capture from `ud_lock` or the slightly wider `ud_transfer_view` with the campaign active.
