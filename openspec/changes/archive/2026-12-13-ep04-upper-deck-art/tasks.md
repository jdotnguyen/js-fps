# Tasks

For each named browser check below, start a private playtest build with `/?level=upper_deck&debug&slot=scratch&jump=<name>`. Match the corresponding [gallery original](proposal.md) from ordinary standing height, then inspect the view off axis. Follow the [grid](../../../../docs/modular-grid-standard.md) and [surface](../../../../docs/surface-dressing-standard.md) standards.

## 1. Separate room review from the fight

- [x] 1.1 Route the four debug starts through an Upper Deck module before the first encounter update. Test that missing, unrelated and non-debug jumps cannot activate review mode.
- [x] 1.2 Isolate staged actors and cues from the prototype. Extend the arm fight tests to cover an idle review past the first voice deadline, disposal, restart and a subsequent normal start. Run `npm test -- src/world/setpieces/priyaArmFight.test.ts` and the new routing tests.
- [x] 1.3 Record the no-jump baseline in the existing grey test section of `docs/PLAYTEST.md`. Open `?level=upper_deck&debug&slot=scratch&rifle` and verify the original spawn, supplies, three doors and restart.

## 2. Off Duty

- [x] 2.1 Build U06 and U07 with a safe `ud_bunks` start. Use `readLevel` in a colocated test to check that review anchors resolve and their paths through open doors clear the player capsule. Run it as each room lands.
- [x] 2.2 Dress the berth, curtain folds, adjacent lockers and far wall. At `ud_bunks` compare the light on the photos, book and bedding against the static reflected on the floor, then inspect the reverse angle.
- [x] 2.3 Add the `ud_bunks` route to `docs/PLAYTEST.md` and follow it from the hall to the berth and back. Capture the doorway with and without post-processing.

## 3. Don’t Be Late

- [x] 3.1 Reconcile the booth and high pane with the Episode 1 art pass. Update the sofa reference in `docs/ep04-map.md`. Check the Episode 1 Commons talk playtest for the empty booth, clock, sign and breakfast routes.
- [x] 3.2 Build U10, its half flight, sealed lower flight and a separate view-only Commons. Check collision, reciprocal glass visibility and inaccessible areas with the level tests. Inspect the entire pane from both ends of the landing at `ud_window`.
- [x] 3.3 Compose the skyline, shadows from the blinds, pendant and seated profile. Compare `ud_window` with both Commons paintings at the default player FOV before adding small props.
- [x] 3.4 Stage the silent light dip and disappearance. Test one-shot state, release of movement on interruption and cleanup on restart. Document and run `ud_window` in `docs/PLAYTEST.md`, capturing both the occupied and empty booth on successive approaches.

## 4. One of Those Isn’t a Uniform

- [x] 4.1 Build U11 and U12 with overhead rails, clear walking lanes, drains and a bank of dryers. Run the clearance tests and walk from the `ud_laundry` entrance to the service exit without entering the prototype.
- [x] 4.2 Model open cuffs and sleeves, vary the rows and stage Priya behind them. Sweep the flashlight at `ud_laundry` from two angles to confirm the shoes rest on the deck and the hanging garments clear it.
- [x] 4.3 Add the flashlight sweep to `docs/PLAYTEST.md`. Compare captures at `ud_laundry` on Low and High, adjusting the blue spill and wet reflections until the feet can be discovered without a marker or spoken prompt.

## 5. Station Operations

- [x] 5.1 Build U15 and U16, the perimeter landing, low floor and two curved tiers. Test the step transitions and routes to both exit sockets. Check the view from the lock and the turn onto the aisle at `ud_operations`.
- [x] 5.2 Finish the consoles, overhead structure and habitat diagram. Stage Priya behind the desk. At `ud_operations` check that her face reads against the diagram, the desk masks the reveal on approach and the consoles hold up from behind.
- [x] 5.3 Document the `ud_operations` circuit in `docs/PLAYTEST.md`. Walk it on both sides and record the doorway, centre aisle and view back toward the lock.

## 6. Review the four rooms together

- [x] 6.1 Compare the four matched captures with the gallery originals side by side. Record remaining differences and corrected captures for `ud_bunks`, `ud_window`, `ud_laundry` and `ud_operations`. Include at least one off-axis view per room.
- [x] 6.2 Measure High 1% lows in the heaviest views of all four jumps. Confirm the 30 fps floor, inspect Low for lost silhouettes and rerun the no-jump fight after the new rooms are connected.
- [x] 6.3 Run `npm run typecheck`, the relevant level, staging and routing tests and `npm run build`. Keep the four gallery paintings. The separate campaign release now publishes Upper Deck from New Game.

See the [visual review](review/README.md) for the paired captures, off-axis views, frame sample method and remaining differences from the paintings. The Laundry service door and both Operations exits were reached with movement input. Follow the curved aisle between the consoles to Rail Walkway and the short stair between the rails to Muster Hall.
