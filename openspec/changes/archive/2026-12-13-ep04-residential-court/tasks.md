# Tasks

## 1. Connect the court and lounge

- [x] 1.1 Expand U06 and relocate U19 per D1. Preserve the existing U06 marks, add reciprocal window visibility and verify with `readLevel('upper_deck')` that both sides of each shared edge agree and no room footprints overlap.
- [x] 1.2 Export `UPPER_COURT_PIECES` in `upperCourt.ts` and coordinate the Episode 4 registration and D1 door move with the integrator. Verify the assembled room and connected search marks with `npm test -- ep04 src/world/upperDeck.test.ts`.
- [x] 1.3 Coordinate the two controller threshold changes and their regression coverage with the integrator. Check that approach, exit, old threshold and gallery positions have the correct shelter and retreat behaviour in scoped controller tests.

## 2. Walk and recognise the residential court

- [x] 2.1 Build the recessed floor, steps, banquettes and table groups. Add direct clearance and walkability checks in `src/world/upperCourt.test.ts`. Run `npm test -- ep04 src/world/upperCourt.test.ts` and verify an unbroken north route and a return path out of the pit.
- [x] 2.2 Build the gallery deck, stair, guarded corners and upper walls. Extend the same focused checks for reachable landings, headroom, edge collision and a route back down. Share one level build across read-only cases.
- [x] 2.3 Dress the cabin fronts, checker floor, seating, stair, diffusers and practical lights. Use the integrator’s `ud_quarters` browser review to compare C1 and C3 from the east approach and the gallery, checking for clipped ceilings, duplicated numbers, blocked views and gaps at both heights.

## 3. Rebuild the recreation lounge

- [x] 3.1 Frame both windows and arrange the kitchenette, pool table, seating, personal belongings and CRT in U19. Verify C2 and the reverse view at `ud_quarters` in the coordinated browser review, including a pan along the windows from both sides.
- [x] 3.2 Connect the TV programme and lamp to their existing switches, move the photo and lounge marks and preserve fixture IDs. Check reachable interactions and Katie’s route with the scoped Upper Deck tests. At `ud_quarters` inspect the photo, cycle each switch and check the screen, light and sound after restore.

## 4. Check the integrated route

- [x] 4.1 Run `npm test -- ep04 src/world/upperCourt.test.ts src/world/upperDeck.test.ts src/app/upperDeck.test.ts` against the registered pieces, relocated door and controller. Resolve any Area C regressions.
- [x] 4.2 Review the integrator’s `ud_quarters`, `ud_quarters_return` and `ud_release` runs for safe lounge entry and exit, Katie’s regrouping, unobstructed passage without exploration, the changed locker, return encounter and joint release. Check C1–C3 again after visual fixes.
