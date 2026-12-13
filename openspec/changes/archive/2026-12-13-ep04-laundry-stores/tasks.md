# Tasks

## 1. Connect the Laundry crossing

- [x] 1.1 Extend U12 west on deck 1, add the `ud_linen_view` mark and shape the crossing through the existing ranks. Run `npm test -- ep04 src/world/upperDeck.test.ts` to check the assembled level and checkpoint paths.
- [x] 1.2 Add `src/world/upperLaundryStores.test.ts` to check 1.2 m clearance through the furnishings with player-only blockers included, the connected store and wash approaches, and passage through the opened service threshold. Run `npm test -- ep04 src/world/upperLaundryStores.test.ts`.

## 2. Stage the approved views

The first integrated captures showed the wash aisle and service frame at F1, and the two openings, draped jacket and sewing station at F2. The near uniforms fell into shadow and the B4 plate washed out. The revised lighting still needs a Low and High comparison and a moving check.

- [x] 2.1 Refine the conveyor, hanging workwear, portholes, runoff and amber exit in U12 and its kit. Have the coordinator compare `ud_laundry` against F1 at normal field of view on Low and High, sweep the flashlight under the cuffs and strafe to check concealment and clearance.
- [x] 2.2 Build and place the loaded wire cages, misleading cloth silhouette, lit repair bench and internal frame in U12. Have the coordinator walk west from `ud_laundry`, compare the view from `ud_linen_view` with F2 on Low and High and circle the cages both ways to check the silhouette, lighting and exit sightline.
- [x] 2.3 Fit static bounds and light slots to the finished set. Run `npm test -- ep04 src/world/upperLaundryStores.test.ts src/world/upperDeck.test.ts` to verify the final crossing, review positions and checkpoint route.

## 3. Verify the campaign handoff

- [x] 3.1 Have the coordinator walk `ud_release` into Laundry on the private Episode 04 copy, wait through the split and intercom, check the service lock and lamp change, restart the Laundry checkpoint and cross past the linen and rails into U13. Confirm the original encounter clears and the service checkpoint still works.
