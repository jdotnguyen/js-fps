# Tasks

## 1. Record the starting point

- [x] 1.1 Read the grid and surface dressing standards, then use `readLevel('research_wing')` to mark clear bays, occupied wall faces, fixture slots and cart paths on a placement sketch. Check it against the door sockets, W3/W4 panes and both vault posts.
- [x] 1.2 Use `npm.cmd run playtest:serve` and the private browser procedure in `docs/PLAYTEST.md` with pointer lock stubbed and `?level=research_wing&debug&slot=scratch&jump=...`. Save player-height baseline captures, camera settings, frame times and draw calls for `josh_spine`, `josh_vaults`, `josh_trails` and `jay_vaults`. Confirm all four captures are labelled and stop the private server.

## 2. Build reusable kit pieces

- [x] 2.1 Implement and register the configurable rib, panel trim and vented window surround described in design D1. Run colocated kit tests with two different spans, heights and rotations to verify bounds and clearance without episode state.
- [x] 2.2 Provide the suspended enamel fascia using existing lettering. Test independent labels and finishes in both creation orders, run `npm.cmd test -- src/world/signLettering.test.ts` and verify the label fits without stretching.
- [x] 2.3 Provide lane paint and optional service and lighting details using existing kit pieces where possible. Check that decorative overlays add no collider or prompt and omitted options leave existing light slots and surface contracts unchanged.
- [x] 2.4 Include projecting relief in wall clearance checks. Exercise an overlapping and a clear fixture and run `npm.cmd test -- src/world/wallClearance.test.ts`.
- [x] 2.5 Document dimensions, pivot, facing, clearances and one alternate placement in `docs/surface-dressing-standard.md`. Verify the example against the registered parameters and run the new kit tests.

## 3. Dress the Research Spine

- [x] 3.1 Author the ribs, panel edges, trim, window surrounds and overhead services in W2. On a fresh private build at `josh_spine`, verify the central aisle, doors, sightlines to Neil and the analysts, sound through sealed panes and the one-way view at dock decon.
- [x] 3.2 Place the TAG fascia, marine research display, maintenance plates and lane lines. Walk from `josh_spine` to Freight and back with and without `?checker`. Check lettering, texture scale, floor seams, footsteps and clearance around the existing loaded cart.
- [x] 3.3 Tune warm fluorescent housings, caged lamps, black pendant shades and local surface highlights. Compare `josh_spine` with [the approved painting](research-spine.png) and check both screen pairs, dormant beacons and guard faces at `josh_vaults`.
- [x] 3.4 Run `npm.cmd test -- src/world/researchWing.test.ts src/world/wallClearance.test.ts src/world/kit/labWing.test.ts src/world/spineThrow.test.ts`. Resolve any clearance or throw regressions without changing the authored route.

## 4. Stage the two guards

- [x] 4.1 Give Kerrigan an attentive idle and Pruitt a supported lean using their existing helmeted models. Review weight shifts, glances, boots and shoulder contact in the cast motion sandbox and at `josh_spine`. Talk to each twice before synthesis and verify their individual rests resume.
- [x] 4.2 Give scripted gaze and movement priority over the rest poses. At `josh_vaults` verify the moving intercept, return, telemetry inspection and both exits. Reload the vault checkpoint and confirm no stuck pose or duplicated prompt. Run `npm.cmd test -- src/world/wingVaults.test.ts src/world/wingBreach.test.ts` and cover any new state transition rule beside its owner.

## 5. Verify both acts together

- [x] 5.1 Watch the cart throw through the lab door from `josh_breach` with physics enabled and disabled. Follow both trails from `josh_trails` through the lobby fire and Freight diversion. Verify light failure, unobscured debris, visible trails and correct checkpoint restore.
- [x] 5.2 From `jay_vaults`, cross the spine to the dock, collect the pass and return. Check the forced doorway, encounter and saved aftermath for obstructions, duplicate equipment or standing guards.
- [x] 5.3 Repeat the four baseline captures at matching settings on the final build. Record before and after images, frame times and draw calls, investigate repeatable regressions and compare the north view with the painting. Confirm an untouched corridor at the Episode 1 `r16b` jump retains its original finishes.
- [x] 5.4 Run `npm.cmd run typecheck` and all touched test files. Close the isolated browser, stop the private copy with `npm.cmd run playtest:serve -- stop <port>` and verify the final diff is limited to the planned work.
