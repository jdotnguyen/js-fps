# Tasks

Use a private `npm run playtest:serve -- ep01` copy with scratch saves for the Episode 1 browser checks. Start at `/?level=slice01&debug&slot=scratch&nosplash` for New Game, appending the named jump only where indicated. Use the [six targets](proposal.md#what-changes) and the matched capture settings in [PLAYTEST](../../../docs/PLAYTEST.md). Rebuild after edits and stop each private copy when finished.

## 1. Establish the two Commons views

- [x] 1.1 Record the current unskipped offer and `&jump=drop` kitchen view. Add One Cup and Two Places routes to `docs/PLAYTEST.md` with the standing position, bearing and real return paths. Verify the booth is reachable from all five approaches.
- [x] 1.2 Restore the counter hand-off in `intro_shift_change.json` and R02. Keep Jay at `kitchen_stand`, return `priya_offer` and `cp_intro` to the counter and remove the aisle route, unseen offer placement, scripted follow and booth framing. Keep the gallery walk-out and its unseen removal after Priya’s reply.
- [x] 1.3 Separate the booth’s loose dressing and add the Episode 1 lunch setting and local lighting change. Record the original matched views and check for doubled tableware or hidden seats.
- [x] 1.4 Restore Priya’s ordinary mug offer and release. Remove the intro motion override and unused gesture poses and references after checking other uses. Keep the recorded dialogue and timing. Review the grip, relaxed free arm and walk-out in the cast motion sandbox.
- [x] 1.5 Update the One Cup and Two Places checks in `docs/PLAYTEST.md`. Watch unskipped New Game from Okafor’s “That’s my line” through Priya’s exit, once taking coffee immediately and once waiting six seconds. Check continuity, a single transfer and a spoken reply without pointing. Skip mid-offer and reload `cp_intro` to check the counter position, mug, absent Priya and briefing. Run `npm test -- ep01 src/script/intro.test.ts` for skip parity.
- [x] 1.6 Compare the empty booth on foot after coffee with the two lunch settings from the same aisle on the final return and `&jump=drop`. Record the revised hand-off and walk in the playtest notes and run `openspec validate ep01-the-last-normal-morning --strict`.

## 2. Make the room follow Jay’s progress

- [x] 2.1 Resolve the four stages from existing progress at completion, restore and debug entry. Extend `src/script/quiet.test.ts` for all six orders, duplicate events, older flag combinations and the checkpoint before return cues. Run `npm test -- ep01 src/script/quiet.test.ts` and check one completion per errand.
- [x] 2.2 Release diners and activity reservations by stage, retire Bram and stage a single exit for the two officers. In the Two Places New Game browser walk, re-enter between errands, linger, turn back and hurry straight to R03. Check for visible removals, blocked routes, repeated crossings and interference with the researcher.
- [x] 2.3 Connect room occupancy to chatter, brewing and kitchen sounds. Cover interruption, reload and absent speakers in the affected tests and run `npm test -- ep01 src/ai/cookBrew.test.ts src/audio/commonsSounds.test.ts src/ai/overheard.test.ts`. Update the Commons talk and room sounds checks in PLAYTEST and listen on each New Game return with the radio on and muted.
- [x] 2.4 Load scratch saves before and after each errand and compare the third return with `&jump=drop`. Verify the settled room, objective on a real save, blinds, Voss, squad and gallery seal. Check that heading directly to the gallery still starts the drop once.

## 3. Stage the two field clues

- [x] 3.1 Give the Grow Hall sink its own use target and reversible screen motion. Cover prompt separation, cancellation and completion independence with focused tests. Run `npm test -- ep01 src/world/kit/hydroponics.test.ts src/script/quiet.test.ts` plus any new test files.
- [x] 3.2 Stage Wen’s work spot, sink-mounted mesh, droplets and retreating threads. Add The Catch Screen to PLAYTEST and capture it at `&jump=hydro`. Use the screen twice, walk away mid-tilt and sign directly. Check Wen resumes work, the fault still resets and the log stays reachable.
- [x] 3.3 Dress the recovered ROV and stage the technician’s inspection. Document and capture Three Grooves on the post-briefing New Game walk from R13a. Check the side view, rush the case during Sung’s speech and reload after stowing. Run `npm test -- ep01 src/world/kit/diveBay.test.ts src/world/slice01.test.ts` for clearance and route contracts.

## 4. Stage the two TAG encounters

- [x] 4.1 Transfer the badge exchange to the room scene, retaining its heard state and releasing the analyst back to R14b on exit. Test interruption, old saves, single ownership and delayed hall eligibility with `npm test -- ep01 src/ai/overheard.test.ts src/ai/npcsOverheard.test.ts src/script/quiet.test.ts` and the affected scene tests.
- [x] 4.2 Stage the badge, papers, coffee and glance with the existing cast. Document and capture The Callback List from the New Game reception approach. Stay through the directions, then try walking out during the refusal on a fresh run. Listen in R14b and revisit the counter and security booth to check speaker placement and missing or repeated lines.
- [x] 4.3 Seat Hale and animate the receiver and folder independently of the pickup. Cover early collection, exit and restore in the affected scene tests. Extend the Hale’s office check in PLAYTEST and capture Close the Door from the New Game desk approach. Verify the photograph, card, phone contact and idle on return. Review the new Admin motions in the cast motion sandbox.

## 5. Review the whole morning

- [x] 5.1 Play three slice01 New Game runs, finishing in a different wing each time. Linger on one run and take the shortest route on another. Record all six normal-FOV views and short motion clips alongside the targets in the change’s playtest notes. Check that the interactions show no first-person hands or forearms. Check off-axis visibility, transitions, audio overlap and any differences from the paintings.
- [x] 5.2 On a private unscoped playtest copy compare the Episode 1 drop jump with upper_deck `ud_window` and `ud_quarters_return`. Confirm booth construction, Episode 4 dressing and Priya’s sighting remain intact. Run `npm test -- ep04 src/world/upperCommonsReturn.test.ts`.
- [x] 5.3 Run `npm run typecheck`, rerun changed test files and run `openspec validate ep01-the-last-normal-morning --strict`. Record the results and any remaining issues with the captures.
