# Tasks

Use a private playtest copy with `/?level=upper_deck&debug&slot=scratch&jump=<name>`. Start from the room shells and review paths in `ep04-upper-deck-art`. Follow the grid, surface, physics, voice and audio guides for the relevant work.

## 1. Connect the residential wing

- [x] 1.1 Add `ud_quarters` with Jay and Katie arriving from U04. Test that only one scene owns the cast and that the arm prototype and art starts remain independent across restarts.
- [x] 1.2 Complete U08 and the residential side of U09, add Katie’s cabin and the lounge, and connect U06 through U11 to Laundry. Update `docs/ep04-map.md`. Use `readLevel` to check clearances, door references, isolation of the service route and reachable companion marks.
- [x] 1.3 Add the stair objective and Katie’s search, regroup and door approach. Document `ud_quarters` in `docs/PLAYTEST.md` and try both the door-first and stair-first routes without searching a room. Verify neither waits for an item or timer.

## 2. Make exploration optional and useful

- [x] 2.1 Build the curtain, lamp, TV and storage interactions from design D3. Test blocked contents, one-time supplies and individual fixture restore. At `ud_quarters` check moving parts, light spill, static and silence with keyboard and controller.
- [x] 2.2 Dress the four personal spaces in D2. Register examinable photos, notes, Jay’s belongings and the Halcyon model. Verify unique references and test handling, rotation, backs and interruption in `ud_quarters`.
- [x] 2.3 Author Katie’s nearby comments and independent search marks. Test once-only delivery and stale comment cancellation. At `ud_quarters` inspect the book and ship, then walk away during a search to verify natural regrouping.
- [x] 2.4 Stage Giles’s existing hail, the exposed corridor, concealed infected and Washroom movement. Test duplicate reveals and lounge exclusion. At `ud_quarters` enter and leave the lounge under pursuit and check that the room stays safe and the exit stays clear.
- [x] 2.5 Add the optional inspection route and audio checks to `docs/PLAYTEST.md`. Follow the route from `ud_quarters` through Priya’s bunk to the silent window and check the voice and asset manifests for any new recordings.

## 3. Change the return walk

- [x] 3.1 Record eligible states before the window dip. Test the no-search, already-closed, previously opened and already-looted cases, including restore before and after the dip.
- [x] 3.2 Add `ud_quarters_return` with a previously opened curtain and lit lamp. Document the comparison in `docs/PLAYTEST.md`. Check both this jump and a direct walk from `ud_quarters` for readable changes outside Jay’s sight without markers.
- [x] 3.3 Stage the one-off arm encounter and withdrawal in U06. Test phase order, interruption while examining, cleanup and no early voice. At `ud_quarters_return` check that Priya has a clear physical approach and exit and Katie can reach the release afterward.

## 4. Work the door and separate

- [x] 4.1 Build the two manual controls at U06–U11. Test either arrival order, letting go, blocked positions, interrupted attempts, simultaneous engagement, a single latch and cancellation on restore.
- [x] 4.2 Add `ud_release` to the game and `docs/PLAYTEST.md`. Verify reach, hand contact, visible mechanism travel, controller parity and retry while deliberately standing where Katie wants to work.
- [x] 4.3 Stage the separate closure at U11–U12 and Katie’s return toward Muster. Test threshold clearance, backing up, saved side of the door and suppression of regroup after separation. At `ud_release` let the full exchange finish and check for silence afterward.
- [x] 4.4 Update the Episode 4 timeline in `docs/episode-roadmap.md` and the Laundry intercom reference in `docs/ep04-map.md`. Compare `ud_quarters` and `ud_release` against the Episode 3 hail and flood beats. Verify no premature Okafor contact or scripted mid-sentence cutoff.

## 5. Check both play styles

- [x] 5.1 Play `ud_quarters` straight through and again with every optional stop. Record pacing, idle waits, route clarity and any missed return cues. Check death restart and title load on both sides of the separation.
- [x] 5.2 Recheck `ud_bunks`, `ud_window`, `ud_laundry`, `ud_operations` and the original no-jump arm fight for cross-scene leaks. Run the touched tests, typecheck and build. The separate campaign release now publishes Upper Deck.

## Verification notes

The direct route and the optional stops were exercised in short private browser runs, using debug positioning between checks. All seven keepsakes opened. The supplies restored health once. Jay could enter the lounge with the hall pursuer active, stay at full health and walk back out. Both stair approaches worked without searching. The hail and the passage exchange each reached their natural ends. The release worked on keyboard and an emulated standard controller. Manual snapshot reloads and checkpoint restart preserved the separation.

The emulated controller operated the lamp, TV, drawer and curtains. A hit interrupted inspection. A second pass allowed all [seven objects](../2026-12-13-ep04-upper-deck-art/review/keepsakes.webp) to be turned over safely. A separate keyboard pass checked both TV audio gates before and after a saved-state reload. Only the lounge loop switched off. All new Jay and Katie lines now have recordings.

On the continuous menu run the guided look ended by 45 seconds of simulated play and the release latched by 59 seconds. The closure followed at 66 seconds and the intercom section began around 76 seconds. The exchange accounted for the pause. These timings use debug positioning and accelerated combat. A fast return can miss the changed lamp, but the hall encounter and objective still guide Jay. The optional room checks used a separate visit and a deliberate mid-hail restore. Death and title Continue were both checked at the release and in Laundry. See the [room comparisons](../2026-12-13-ep04-upper-deck-art/review/README.md).
