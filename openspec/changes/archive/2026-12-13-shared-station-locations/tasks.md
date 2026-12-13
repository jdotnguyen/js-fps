# Tasks

## 1. Define shared authoring and validation

- [x] 1.1 Record a migration table for the visits in design D5 using `readLevel` and `readLevelParts`. Include old bounds, doors, public ids, fixture owners, sequence targets and story differences. Verify each affected visit has a baseline and restore destination before changing data.
- [x] 1.2 Add typed location, prefab, placement and visit validators alongside the data types. Test standalone rooms, mixed shapes, invalid keys, duplicate identities, invalid offsets, forbidden nesting and cycles with synthetic inputs.
- [x] 1.3 Implement D2's keyed state changes, grouped removals, additions and id bindings. Test stale targets, conflicting edits, missing story reasons, forbidden collection replacement and collision of expanded ids.
- [x] 1.4 Update `AGENTS.md`, `docs/modular-grid-standard.md` and `docs/surface-dressing-standard.md` with ownership, promotion, coordinate and fixture rules. Verify the documented minimal visit and prefab examples resolve against test definitions.

## 2. Resolve visits through both readers

- [x] 2.1 Expand definitions into fresh room data in `assembleLevel` before shell construction. Test one synthetic shared edit reaching multiple levels and two visits in one level, including unchanged source data, order and standalone behavior in `assembleLevel.test.ts`.
- [x] 2.2 Implement grid translation, prefab transforms and named boundary treatments. Test positions, directions, sockets, bounds, collision, floor offsets and the closed and connected cases. Reject overlaps, invalid door edges and dangling seams.
- [x] 2.3 Preserve member and field origins across expansion and validation. Extend `levelErrors.test.ts` to check shared file paths, use sites and local errors after removals and additions.
- [x] 2.4 Connect Node discovery and lazy browser level entries to the resolver. Update `readLevel.test.ts` to check discovery against the actual level inventory including South Line, order and equivalence across readers. Run `npm test -- src/data/levels/assembleLevel.test.ts src/data/levels/levelErrors.test.ts src/data/levels/readLevel.test.ts`.
- [x] 2.5 Verify scoped dependency selection in `scripts/episodeScope.test.ts` with a shared definition referenced from two episodes. Check that selecting one includes its dependencies and excludes the other's level, scenes and exclusive kit.

## 3. Preserve appearance and independent state

- [x] 3.1 Carry stable source identities through validation into immediate and incremental world builds. Test deterministic streams under changes to level seed, room order, local ids, unrelated additions and offsets, including the unchanged legacy path.
- [x] 3.2 Resolve shared fixtures by source and emitter and preserve public light ids. Test missing, wrong-kind and multiply claimed slots, moving lights, independent blackout and restoration, and flicker seeds with reordered fixtures.
- [x] 3.3 Give shared dead NPCs stable model and stain identities independent of runtime id. Test delayed body loading, independent actor ids and reduced-gore handling. Verify decal placement on relief and body appearance in the paired Arrival review in 5.4.
- [x] 3.4 Keep controls, collision, mutable materials and disposal scoped to each visit. Test two instances, switching and disposing one while the other remains usable, using `src/world/level.test.ts` and focused kit tests.
- [x] 3.5 Add the one-time saved-position conversion in D6 with fixtures for translated, blocked, ambiguous boundary and unaffected positions. Run `npm test -- src/game/save.test.ts` and verify repeated loads preserve progression and apply the conversion once.

## 4. Share rolling stock and station builders

- [x] 4.1 Extract the common train assembly around `transit_train_shell` and `trainCarTrim`, with named mounts for motion, lights, boarding and controls. Verify both boarding sides, clearance, light ownership and collision with the transit kit tests.
- [x] 4.2 Convert the three Episode 1 ride stages and the Episode 2 and 4 cars. Preserve the existing movable ids and sequence targets. Review `transit_ride`, `r16`, `jay_r16a` and `ud_start` for cabin continuity, motion and boarding.
- [x] 4.3 Promote the common station builders to the shared kit and remove duplicate registrations as each consumer switches. Verify registry uniqueness, valid kit ids and independent episode builds with the scope tests and `npm run typecheck`.

## 5. Reconcile Arrival and Dispatch

- [x] 5.1 Replace the Episode 1 and 2 dock and concourse copies with references. Reconcile the platform, arch, pier and booth treatments, fixtures, static bodies and decals once. Verify shared reference identity, clear routes, camera and light bindings in the focused transit and Arrival tests.
- [x] 5.2 Migrate both Dispatch visits to the two-cell office. Preserve the sealed Episode 1 boundary and Episode 2 decon door, update affected save bounds and remove obsolete copy assumptions. Run the research wing, wing death and save tests for non-overlap, valid restore points, door state and Josh's search.
- [x] 5.3 Remove superseded Episode 1 and 2 builders and check all references. Run `npm test -- src/world/slice01.test.ts src/world/researchWing.test.ts src/world/wingArrival.test.ts src/world/wingDeath.test.ts` and the changed kit tests, including the existing geometry budgets.
- [x] 5.4 Add paired checks to `docs/PLAYTEST.md` and capture matching views in `r16`, `r16b`, `r16_finale`, `josh_r16c`, `jay_r16c` and `jay_r16a`. Verify the shared finish, bodies and marks, reduced gore, surveillance sightlines, blackout, Dispatch handoff and reunion. Check restart in each act.

## 6. Reconcile Departure, Upper Deck Access and Commons

- [x] 6.1 Migrate `R15a` and `UR15a`, then `R15c` and `U01`. Keep the boarding states, sealed routes, reader and Katie's access local. Test reference identity, walkable paths, reader reach and restart with the slice and upper departure tests.
- [x] 6.2 Migrate `R02` and `U10C` to one Commons. Bind the window backing, pass, crowd, changed furnishings and reveal to their visits. Verify the window remains impassable and the reveal does not replay with `npm test -- src/world/upperCommonsReturn.test.ts src/world/upperDeparture.test.ts`.
- [x] 6.3 Remove superseded room fittings and update `docs/PLAYTEST.md` with paired views. Compare `r15a` with `ud_start` and `drop` with `ud_window` and `ud_quarters_return`. Check platform landmarks, booth, display, pendant, sightlines, Katie's route and the empty booth after the dip.

## 7. Fit the returning South Line scenes

- [x] 7.1 Place the dock at `SL03` and `SL05` and Dispatch at `SL06`. Refit neighbouring cells, door edges, thresholds and scene coordinates, suppressing duplicate habitat dressing. Check non-overlap, reachability, lift and control anchors, unique ids and shared reference identity in `src/world/southLine.test.ts`.
- [x] 7.2 Fit the shared car at `SL04`, `SL07` and `K01`, retire duplicate interior construction and retain Kessler's own platform. Verify the observation and control mounts, boarding gap and collision in the South Line world tests and browser jumps `SL04`, `SL07` and `K01`.
- [x] 7.3 Update affected save mappings, camera paths, actor positions and trigger bindings. Run `npm test -- src/game/save.test.ts src/game/southLine.test.ts src/app/southLine.test.ts src/world/southLine.test.ts`. Check both visits restore independently and each interaction advances exactly once.
- [x] 7.4 Document and run the `south_line` review from `SL01` through `K01`, then revisit `SL03`, `SL04`, `SL05`, `SL06` and `SL07` directly. Compare against `jay_r16a`, `jay_r16c` and `ud_start`. Verify the camera review, lift, Mina, optional conversations, Josh, Batch 47 and southbound view.

## 8. Verify campaign integration

- [x] 8.1 Run the changed test files, `npm run typecheck` and `npm run build`. Check lazy loading, shared asset registration, room budgets and absence of stale duplicate definitions across the full campaign.
- [x] 8.2 Compare private scoped builds for `ep01`, `ep02`, `ep04` and `ep05` with an unscoped campaign build using the paired jumps above. Follow `docs/PLAYTEST.md` with scratch saves. Verify loading, chapter transitions, checkpoint and pre-migration save restoration, and no state leakage when switching episodes. Record results and stop each private server.
