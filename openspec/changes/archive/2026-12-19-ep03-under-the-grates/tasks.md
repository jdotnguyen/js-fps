# Tasks

These checks cover the historical prototype. See the [final scope](proposal.md#final-scope) for what carried forward.

## 1. Prove the first grate before extending the passage

- [x] 1.1 Review the modular grid, dressing and audio standards and the existing Rootworks jumps. Use a private `npm run playtest:serve -- ep03` scratch build to record the current `rootworks` approach in this change's playtest notes. Rebuild after edits and close each private session.
- [x] 1.2 Isolate one lower bay from the old hunter. Fit the pipe shelter, fixed low frame, joint, light and rigid grate in the Rootworks kit per D1. Verify crouch clearance and standing obstruction in `src/world/kit/rootworks.test.ts` and inspect from both sides at `rootworks`.
- [x] 1.3 Stage the burst, two blows, loaded panel lift, falling water and remaining hole with existing spatial cues. Add an interruption and single-trigger test in `conservatoryEncounter.test.ts`. Document the approach in `docs/PLAYTEST.md` and run the affected tests with `npm test -- ep03` followed by their paths.
- [x] 1.4 Review a short first-person recording from `rootworks` alongside the D1 reference, including muted play and a flashlight inspection. Save the evidence and verdict in the change. Rework this bay until the cause, weight and torn opening read from normal crouch before building more.

## 2. Shorten the garden and retire the open hunt

- [x] 2.1 Fit the walk, lift, shutter and released stair to C01 while protecting the lock and reunion. Update path and clearance coverage in the forest and stairwell tests. Walk `stairwell_top` to the bench with Giles and verify the sea, bench and route on High and Low.
- [x] 2.2 Preserve the bench completion, lift count, bird cutoff and both shared hails. Replace the walk-past and grow switch with the blackout, shutter signal and radio insert. Test completion, missing speech, skip and reset in encounter and wiring tests. Watch `conservatory_lift` with and without subtitles.
- [x] 2.3 Replace the grow objective and update checkpoint handling, marker targets and jump descriptions for D5's restore table. Remove obsolete hunt, purr, contact and camera hooks from this encounter and retire only unreferenced helpers and tests. Run the Conservatory objectives, wiring and stairwell checkpoint tests. Check `conservatory_stealth` and `conservatory_dark` with markers off. Update the garden route in the playtest guide and episode roadmap.

## 3. Finish the low crossing

- [x] 3.1 Connect R01's standing pads and low bays, close bypasses and retain the oxygen and reunion connections. Verify clearance, checkpoint headroom and lack of shortcuts in Rootworks tests using `readLevel`. Walk from `conservatory_dark` without jumping.
- [x] 3.2 Stage the pump rundown, overhead load, single clink, occlusion and brief fingers per D3. Test progress ordering, fast movement, reversals and cancellation. Record a cautious and fast `rootworks` traversal with free look. Check that waiting stays safe, only fingers show and no creature voice plays.
- [x] 3.3 Add the standing retry recess, latch, advancing panel failures, safe crossing and door dent per D4. Test pause, tied arrival, one catch, retry, load and stale callbacks. Try waiting and then escaping from `rootworks_filter` on each difficulty with reduced effects and sound muted. Document the updated jumps, captions and failure check in the playtest guide.

## 4. Resolve the oxygen room and reunion

- [x] 4.1 Fit the frosted partition and use valve, impact, persistent ready state and breaker in place of the live attack. Update step and encounter tests for early use, delayed use, repeated use, reset and one blast. Inspect `conservatory_tank` with physics on and off for the concealed fall, lamp and clear escape.
- [x] 4.2 Restore the oxygen, clear and reunited states without a body or stale objective. Test old flags, unsafe saved positions and event cleanup in the checkpoint and wiring suites. Walk `conservatory_clear` through three knocks into Signals. Update the valve, restore and reunion checks in the playtest guide.

## 5. Verify the complete route

- [x] 5.1 Run `npm run typecheck` and all touched test files with Episode 3 scope. Verify unchanged Episode 4 hail references and record commands and results.
- [x] 5.2 Walk continuously from `stairwell_top` to Signals on the private build. Try title Continue, jumps and death against the restore table. Record elapsed solo time, any dead waits, muted and reduced-effects observations and first-person captures in the playtest notes. Close the browser and stop the private server.

## Workflow follow-up

- [x] Retain the recordings shared with Episode 4. Preserve the old deltas as prototype documentation and defer the route and checkpoint rules to the [Rootworks retirement](../2026-12-19-ep03-retire-rootworks/proposal.md).
