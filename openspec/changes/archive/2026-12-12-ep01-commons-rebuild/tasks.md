# Tasks

Use the private URL printed by `npm run playtest:serve -- ep01`. Keep scratch saves, disable pointer lock and stop the owned server after each build. Run the named test files with `npm test -- ep01 <files>`. Codex owns the room JSON and registration throughout. Opus 5.5 handles geometry, staging and restore work in separate sessions, with results handed back before dependent edits.

## 1. Capture the baseline before moving walls

- [x] 1.1 Codex — Record the entrance pan, post-coffee walk and booth reverse from the spacing trial. Deliver a camera list, performance samples and the matching Window Seat reference for comparison.
- [x] 1.2 Opus 5.5 — Capture old-layout scratch save fixtures at a removed corner, the future serving return, an unaffected spot and a later visit. Verify that each restores on the original layout with its flags intact. Record room ownership, door edges, interactions and scene references using readLevel and the sequence files.

## 2. Prove the footprint

- [x] 2.1 Codex — Build the 16 × 12 m dining area and four supporting cells from the design. Rehome displaced props, crew, anchors, map station, triggers, wall treatments and fixtures. In the slice01 intro skip, verify continuous floors, five door surrounds, map use and the 3.2 m ceiling from both sides of each entrance.
- [x] 2.2 Opus 5.5, geometry — Check the generated shell, door adjacency, slot ownership, glass visibility, collision and 1.2 m routes. Deliver a clearance report and run slice01, glassVisibility, doorSign, mapModel and wayfinding tests. Add a bound or reachability test only for a missing invariant.
- [x] 2.3 Codex — Place temporary hatch, table and booth forms and walk The Window Seat route at the normal lens. Capture a frame with all three layers and a clear Dive Bay sign. Correct the layout before detailed art if it fails. Update the walk coordinates in docs/PLAYTEST.md.

## 3. Build and stage breakfast

- [x] 3.1 Codex — Finish the enclosed galley, serving return, public interactions and side passage. Register Episode 01 pieces in src/world/episodes/ep01.ts. Check the unskipped slice01 pan for a clear view of Bram, the squad and the mugs. Verify coffee, radio and notice prompts after control returns.
- [x] 3.2 Opus 5.5, staging — Trace the service walk and actor marks against the hatch. Supply anchor and timing corrections to Codex and own any required sequence adjustments. Run intro, skip, slice01Walks, slice01ScriptedWalks and npcsBrew tests. Check the arrival, coffee acceptance, six-second timeout and Priya’s exit in the unskipped opening.
- [x] 3.3 Codex — Build the round two- and four-seat groups with matching chair spots, the reserved booth and the furnished lounge. On The Window Seat walk inspect both sides of occupied chairs, the lounge corner and the public route past the serving return.
- [x] 3.4 Opus 5.5, staging — Verify unique bookings, crew movement, doorway clearance, overheard pairs and sound locations. Run spots, ambientLife, npcsOverheard, commonsSounds and bodyModelRange tests. Follow Commons talk and Commons room sounds in the browser and record any misplaced groups.
- [x] 3.5 Codex — Tune pendants, blinds, skylines, warm sunlight and baffles. Verify slatted light on both booth cushions and the floor, readable faces and signs, and no ceiling clipping during the pan and the walk back to the galley. Update the visual checks in docs/PLAYTEST.md.

## 4. Protect return visits and saves

- [x] 4.1 Opus 5.5, restore — Replay the old scratch fixtures and the new checkpoint. If required, implement narrowly scoped safe placement and regression coverage for invalid positions. Verify valid positions and progression remain intact with save, quiet and scenePresence tests plus scratch reloads. Document the restore checks in docs/PLAYTEST.md.
- [x] 4.2 Opus 5.5, geometry — Repeat the clearance audit with finished props. Check the first-round TV, cook and researcher walk, all five approaches and the Gallery seal through the slice01 drop jump. Deliver observed results and any remaining conflicts to Codex.

## 5. Review the complete room

- [x] 5.1 Codex — Run typecheck, affected Episode 01 tests and strict OpenSpec validation. On the final private build repeat the unskipped opening, skip, checkpoint and drop routes. Compare frame times, draw calls, triangles and stalls to the baseline at identical settings.
- [x] 5.2 Codex — Deliver the painting, spacing trial and finished room in a comparison with movement footage. Distinguish matched cameras from restaged views. Record remaining visual differences and whether to keep the smaller footprint against the design criteria.
