# Tasks

## 1. Commons Stair

- [x] 1.1 Dress U10 and the existing stair kit around the secure gate, failed lower stairs, window and clear landing. Verify climbable steps and a closed well with `npm test -- ep04 src/world/upperCommonsReturn.test.ts`.
- [x] 1.2 Review E1 centrally at `ud_window` from the last treads. Check the blocked flight, warm reveal and unobstructed return against the painting.

## 2. The Window Seat

- [x] 2.1 Rebuild U10C by hand against the current R02 footprint, shared booth, café floor finish and screen runs. Compare the footprint through column 8, screen edges and booth against `readLevel('slice01')`.
- [x] 2.2 Align the seated actor, opposite seat, focus, controllable lights, clipped daylight and intervening furnishings. Add a clearance regression for sightlines through the shared window to both seat marks. Run `npm test -- ep04 src/world/upperCommonsReturn.test.ts`.
- [x] 2.3 Review E2 centrally at `ud_window` and `ud_quarters_return`. Check Priya's profile, the opposite cushion and the city behind blinds, then the silent dip, empty return and uninterrupted views across the landing.

## 3. Bulkhead Passage

- [x] 3.1 Dress U11 and the passage section of `upperIndustry.ts` around the two existing doorways. Verify door and passage clearance with `npm test -- ep04 src/world/upperCommonsReturn.test.ts`.
- [x] 3.2 Review E3 centrally at `ud_release`. Check both lever approaches, spring return, shared latch, steel passage and blue Laundry view. Back away from the threshold, cross fully and verify only the far door drops.

## 4. Central integration

- [x] 4.1 Verify scoped kit resolution, the route to the window, isolation of the Commons, the staged reveal, both handle approaches and the crossing in the coordinated run of `npm test -- ep04 src/world/upperDeck.test.ts src/app/upperDeck.test.ts src/game/upperDeck.test.ts`.

## First integrated capture review

The 13:27 build supplied three stills. The changes below need a fresh capture and the movement checks above remain open.

- E1 showed a dark landing and reversed bronze digits. Corrected the number and added fallback light on the gate and window. Include the gate on the left by looking diagonally across from the upper flight before the turn.
- E2 showed the illuminated city and vacant cushion. The bench corner hid part of Priya’s shoulder. Moved her towards the aisle, aimed the existing controlled pool in front of the seat and reduced the haze. The focused test now checks the near shoulder against the actual booth mesh.
- E3 showed a lit sign and bulb against a dark passage. The custom light cones could only illuminate surfaces while assigned a shadow spot. Enabled fill lighting on the cages, warmed the approach and increased ambient light. Capture the open passage from the crew side as well as from mid-passage.
