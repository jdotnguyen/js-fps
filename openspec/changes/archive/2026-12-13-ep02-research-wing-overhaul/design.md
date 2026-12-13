# Design

## Context

See [the proposal](proposal.md). The earlier `ep02-research-spine-refinement` is complete in this checkout. Its placement notes document real clearances for the thrown cart. Keep that work and its archive intact. [The working sandbox](../../../docs/research-wing-sandbox.md) uses a one-cell-wide hall and an optional two-by-two office. Production W2 is two cells wide by nine long, W4 three by two. The study toggles two endpoints and uses its own lights, reflection and collision. Campaign movement, state and cost still need verification.

## Goals / Non-Goals

**Goals.** Six independently reviewable walkable studies, then a single connected campaign route with matching views at playable height. Allow interior reshaping and reuse authored components. Keep player control, loaded positions, actor routes, visibility, acoustics and story state valid at every step.

**Non-goals.** No new story beats, game-wide renderer or material replacement, save migration, new gallery, extra playable vaults or unrelated room overhaul. The concept paintings define composition and atmosphere. Runtime cast, measurements, puzzle values, signs, controls, specimen outlines and live telemetry stay authoritative.

## Decisions

### D1. Review locally, then integrate one boundary at a time

Each owner compares the reference to the campaign at player height, using a walkable study where available. The user delegated visual decisions for the whole episode on 12 December 2026. Refine the playable view against the art, including changing the footprint where necessary. Match staging, material, light, wear and silhouette with real geometry and working interactions. Capture matched views in the campaign. A missing reference calls for a new painting before final review.

Use the [room guide](README.md) to allocate files. Independent interiors can proceed together. Coordinate one change to a shared boundary at a time with the hub, including any associated staging coordinates and saved landing checks. The hub owns registration and connected checks. No script writes level files.

### D2. Fit the view to real geometry

Read `research_wing` through [readLevel](../../../src/data/levels/readLevel.ts) for tooling. Work in metres, +X east, −Z north, 4 m cells. Record each opening as kind, facing, bottom centre, width and height. A [joinOffset](../../../src/world/roomJoin.ts) translates a guest to an opposed socket. Check every other opening under the same transform. Re-author orientation and secondary openings before transfer if they disagree. A door pivot at a cell centre differs from its wall opening.

| Shared boundary | Current campaign reference | Responsibility |
| --- | --- | --- |
| W2 ↔ W4 | D_W2_W4 at 22,17 east. Pane 23,18 west | Offices own the pane. Spine leaves 22,18 east open and frames the approach. |
| W2 ↔ W3 | D_W2_W3 at 22,19 east. Pane 23,20 west | Lab owns the pane. Spine leaves 22,20 east open. |
| W2 ↔ W9 ↔ W8 | D_W2_W9 and D_W9_W8 in column 21. Glazing in column 22 | Preserve paired glazing, one-way north pane and clear dock view. |
| W2 ↔ vaults | D_W2_W5a west, D_W2_W5b and D_W2_W5c east | Opposing posts are staggered. Keep observation separate and the vault walls opaque. |
| W2 ↔ Freight ↔ W6 | D_W2_freight, D_freight_entry, dispatch passage, D_W6_freight | Preserve the dispatch opening at 17,16 east and 18,16 west and the scripted grille. |
| W6 ↔ W0 and W7 | D_W0_W6 at 18,12 south. D_W6_W7 at 18,13 west | Service frames the left turn. Decon keeps the R16c and lobby routes. |

Campaign W4 has the door north of the pane. The study reverses them. Keep the campaign order by default and restage the interior, including the north-wall slump. Never flip the entire room blindly. Try the 8 × 8 m office with all campaign interactions before deciding depth. Leave space for the console, south desk, fallen shelf and accessible files. W9's dock pane and split door occupy adjacent bays on the same wall despite the painting's corner composition.

The current research-wing spec fixes W2 at 8 × 36 m. Use deeper reveals, service bays and the existing clear central 3 m lane to get a tighter composition first. Local studies can narrow further. If the accepted design requires a different fixed footprint, update the affected requirement and reconcile the earlier spine change before changing that footprint in production. Preserve freight's 32 × 24 m encounter envelope. Move associated anchors, spawns, triggers, checkpoint landings, walks, visibility links, light volumes and scene coordinates together when a boundary changes. Test both pre-existing and new checkpoint positions for safe clearance.

### D3. Reuse construction, vary what the player notices

Use the existing corridor and research bay pieces, local finishes and real material scale. Give lane runs stable, different wear patterns. Continue projecting structural surfaces across joints. Preserve authored UVs for type, glass displays, paper and equipment. Look sideways over at least two adjoining bays for the same stain, scratch, label cluster or crate load. Replace visible copies with distinct silhouettes, finish changes, negative space and contact wear. A repeating structural pitch is intentional. Uniform dirt, random rotation of every prop and baking a lit painting onto a wall defeat this goal.

Use supported practical lights and room visibility before considering additional render passes. Treat the sandbox's deck reflection and surface variation as options to measure. Compare ordinary and emergency states under campaign exposure. Avoid shared material mutation, embedded light leaks through closed doors and always-on lights during outages. Keep interactive, moving and state-swapped objects out of the permanent shell. Bind each to existing flags, animations and lighting events.

### D4. Evidence and recovery

A matched still can conceal bad collision or a disappearing adjacent room. Walk the joins in both directions, approach obliquely, use the metre checker and revisit the scene across a state change and reload. Use the [shared review procedure](README.md) for camera records and performance comparisons. Test new rules in code and named visual scenarios in the browser.

## Risks / Trade-offs

- **Cross-room dependencies** → Keep a single owner for the shell cutout, glass, acoustic treatment, frame and collider of each opening. Retain intentional paired panes. Verify the far side from moving and stationary cameras.
- **Pose or encounter drift** → Exercise normal play as well as jumps. Keep the guard intercept, crouch, hidden office swap, lab sightline, carts, freight navigation and alarm sequencing intact.
- **Memory and rendering cost** → Stage heavyweight runs separately. Profile the worst through-glass view and freight blackout. Reduce unseen detail or lights before accepting a repeatable regression.
- **Concurrent edits** → Inspect existing work first. Give every owner a distinct study and evidence path. Request shared changes in the handoff. Never revert someone else's work to clean a diff.

## Migration Plan

Keep the campaign playable after each accepted room. Establish W2 boundaries first, connect offices and lab, then decon, freight and service. Test each neighbour before moving on. If a transfer breaks play, isolate and revert only that transfer's authored edits and coordinated seam changes, retain its study, and recheck the previous working route. No change to saved identifiers or save format.
