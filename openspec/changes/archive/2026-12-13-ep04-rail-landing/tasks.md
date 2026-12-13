# Tasks

## Central capture review, 13 December

The 13:29 player-height I1 capture shows the signal, continuous handrail, service stairs and lit rail line. The near distance plate ran out of frame. It now sits farther along the wall. The I2 capture shows the paired doors, deck number, first bench and panel, but the rail windows were blank and the 09 lamp flared. The revised landing owns its own instance of the shared track, with a lower sill, subdued indicator and additional seating and fittings. Recheck the revised views and the remaining angles in the integrated browser run.

## 1. Build the approach and landing

- [x] 1.1 Rework U17 and the existing rail pieces in `src/world/kit/upperEnding.ts` with the I1 window band, maintenance bridge, layered enclosed track, light pools and powered repeater. Compare the eye-height view from `ud_rail` on each side of the fade in the coordinated browser review.
- [x] 1.2 Widen U18 within the permitted grid, retain the doorway and checkpoint approach, and stage the I2 glazing, bench, paired doors, indicator and call assembly. Check `ud_lift` in the browser from the entrance and both jambs for legibility, depth, clear passage and visibility back to the rails.
- [x] 1.3 Align the panel, prompt, guide target, camera focus and actor marks. Exercise the real panel ray and named kit bindings in `src/app/upperEnding.test.ts`. Run `npm test -- ep04 src/app/upperEnding.test.ts src/world/upperDeck.test.ts` for interaction and navigation.

## 2. Stage the return to Nine

- [x] 2.1 Update `src/app/upperEnding.ts` to drive the return to 09, Katie's route, the travel cut and walking intercom using the existing recordings. In the coordinated `ud_lock` and `ud_rail` browser runs, verify the reunion, rising indicator, complete Commons conversation, subsequent contact repair, audible voices and free movement.
- [x] 2.2 Track finished exchanges and crossing state separately, defer the landing checkpoint until clearance and support legacy saves. Extend the ending tests with restores before and after the crossing, unfinished speech and a ready landing. Run `npm test -- ep04 src/app/upperEnding.test.ts` and verify a single companion and usable route in each case.

## 3. Shorten the hold and protect the handoff

- [x] 3.1 Accept a single early call while preserving movement, wait for clearance and landing presence, then overlap the passenger confirmation with the count. Check the sprint and return from `ud_rail` and the immediate call from `ud_lift` in the browser, including closed doors, indicators and TAG.
- [x] 3.2 Release pending speech, control, camera and scene effects on teardown. Extend `src/app/upperEnding.test.ts` for early calls, leaving and returning, long takes, cancellation, restart and one completion. Run `npm test -- ep04 src/app/upperEnding.test.ts` and verify no stale callback or lock survives.
- [x] 3.3 Confirm the integrated route in the centrally coordinated scratch browser from `ud_lock` through the credits handoff. Compare `ud_rail` and `ud_lift` with I1 and I2 on Low and High, check oblique and reverse angles with and without post-processing, and replay both checkpoints with subtitles and audio muted.
