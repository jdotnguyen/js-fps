# Tasks

## 1. Connect the observation offices

- [x] 1.1 Build paired stairs, supported gallery decks, protective rails and open office doorways in `upperGallery.ts`. Verify continuous walkable surfaces and headroom using the generated solids on both sides.
- [x] 1.2 Add `src/world/upperOperationsTheatre.test.ts` to exercise standing traversal to each office and back, including collision at intact glazing and rails. Run `npm test -- ep04 src/world/upperOperationsTheatre.test.ts`.

## 2. Finish the two views

The 13:29 central captures show the H1 aisle and the H2 south office. H1 showed washed-out instrument banks and bright red grain. H2 showed the writing desk too far down the room and a flat sill. The follow-up pass tones down the desk lights and walnut, adds contact shadows, brings the south desk forward, lights the work surfaces and frames the recessed panels. The two stills cover the initial visual comparison only. For a fresh H2 capture, try feet at [64.35, 7.252, 4.58] with yaw −62° looking down 15°.

- [x] 2.1 Dress the galleries with glazed partitions, half-raised blinds, workstations, shaded lamps and personal details using `upperGallery.ts` and `upperWatch.ts`. Verify against H2 from the south office in the coordinated `ud_operations` browser review and walk both offices.
- [x] 2.2 Refine the stepped aisle, walnut and enamel consoles, instruments, desk lighting and habitat section in `upperOperations.ts`, `upperWatch.ts` and U16. Verify against H1 at `ud_operations` from the central aisle and inspect the northwest approach and reverse sides, with and without post processing.

## 3. Verify the integrated routes

- [x] 3.1 Run `npm test -- ep04 src/world/upperOperationsTheatre.test.ts src/world/upperDeck.test.ts src/app/upperHunt.test.ts`. Confirm the stair routes, floor aisle, reader approach and onward paths remain clear.
- [x] 3.2 In the coordinated `ud_lock` browser review, check Priya's eye framing, pursuit around the terraces, card recovery, lift reader, Muster and Rail exits. Record any remaining visual or traversal issues for correction.
- [x] 3.3 Validate the completed change with `openspec validate ep04-operations-theatre --strict`.
