# Tasks

## 1. Departure bay and route

- [x] 1.1 Implement `UPPER_DEPARTURE_PIECES` in `src/world/kit/upperDeparture.ts` using shared transit mechanics and Episode 4 fittings. Confirm that the scoped Episode 4 registry resolves each new piece after central registration.
- [x] 1.2 Author `UR15a.json` and only the departure portions of `level.json` and `doors.json`. Verify through `readLevel('upper_deck')` and the level validator that the starts, anchors and working slide resolve with unique ids.
- [x] 1.3 Add `src/world/upperDeparture.test.ts` for clearance and reachability from the raised coach to the reader and through the open slide after U01 integration. Run `npm test -- ep04 src/world/upperDeparture.test.ts` and check that the closed slide blocks traversal.

## 2. Katie and the opening handoff

- [x] 2.1 Implement `wireUpperDeparture` in `src/app/upperDeparture.ts` per design D3. Test delayed actor availability, coach release, an early player and authorization only on Katie's arrival in `src/app/upperDeparture.test.ts`.
- [x] 2.2 Commit progress on Jay's entry, make completion stable and release departure control on disposal. Cover waiting, interrupted movement, restart, repeated ticks and disposal with `npm test -- ep04 src/app/upperDeparture.test.ts`.

## 3. Coordinated integration review

- [x] 3.1 Check the integrator's registered kit, Katie spawn and checkpoint dispatch with `npm test -- ep04 src/app/upperOpening.test.ts src/world/upperDeck.test.ts`. Confirm that the departure route and later opening share one actor.
- [x] 3.2 In the centrally coordinated private Episode 4 scratch playtest at `jump=ud_start`, compare the cabin release and north crossing with R1 and R2. Check the descending steps, Katie's appearance and reader gesture, lighting, orientation, door clearance and continuous movement through U01.
- [x] 3.3 In that playtest, restart before and after the crossing, then try `jump=ud_security`. Verify checkpoint placement, one Katie, no repeated arrival beyond Departure and a clean handoff to the stairs.
