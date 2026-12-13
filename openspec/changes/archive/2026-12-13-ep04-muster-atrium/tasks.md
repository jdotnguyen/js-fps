# Tasks

## 1. Access and climb

- [x] 1.1 Remove U01’s false south door and dress the open north seam with the A1 pressure frame, blue machinery, gauges and crew belongings. Verify with `readLevel('upper_deck')` that the shell uses the arrival door when supplied, and with the coordinated `ud_start` view from the south.
- [x] 1.2 Fit A2’s stair finish, wired glass, landing, lamps and railings inside U02. Check that tread heights match their solids, the upper turn stays clear and Katie can climb on `ud_start`.
- [x] 1.3 Add `src/world/upperMusterAtrium.test.ts` using the assembled level and one shared build for route checks. Run `npm test -- ep04 src/world/upperMusterAtrium.test.ts` to verify the arrival approach, stair continuity and Katie’s landing clearance.

## 2. Muster Hall

- [x] 2.1 Raise U03 and build the watch corridor, suspended roster, clock and structural lighting in the local kit. Check the upper shell, glass depth, board supports and light change against A3 from the `ud_start` landing.
- [x] 2.2 Replace the assembly ring and canister banks with the lifejacket issue counter, benches, luggage and leftward floor marking. Check the view from the stair on `ud_start` and reverse faces from `ud_security`. Preserve the vault and the existing episode export.
- [x] 2.3 Extend the area test to check clear scripted standing and rise positions, reachable aisles and the width bound to door approaches. Run `npm test -- ep04 src/world/upperMusterAtrium.test.ts src/app/upperOpening.test.ts` and verify that the existing lock and restore tests pass.

## 3. Integrated review

- [x] 3.1 With the integration owner, compare private scratch captures at player height against A1–A3 on `ud_start`, including reverse views, checker textures and post effects off. Record any remaining visual differences and correct area defects.
- [x] 3.2 Confirm the coordinated `ud_start` traversal from arrival through the reveal to the unlocked Security route and `ud_security` after restore. Use the `ud_lock` story jump to reach the Operations reunion and check the open Muster approach before the rail departure. Verify the integrated route with `npm test -- ep04 src/world/upperDeck.test.ts` and confirm central typecheck results.
