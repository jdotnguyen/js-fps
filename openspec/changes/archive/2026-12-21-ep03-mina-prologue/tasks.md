# Tasks

[Implementation review, recorded checks and outstanding work](verification.md)

Use the [script](script.md) for dialogue and playable actions and [D1–D6](design.md) for timing, boundaries and recovery. Use private scratch builds, the pointer-lock guard and one browser at a time. In each group run the focused tests for files changed. Judge staging, pacing and authored content at the named browser checks.

## 1. Establish the two visits

- [x] 1.1 Add the episode-owned `mina_morning` level entry and support additional levels in manifest validation and episode lookup. Initially keep the current start. Test unique ownership, missing levels, saved-level lookup and both Episode 3 developer URLs in the episode validator and loader tests.
- [x] 1.2 Make scoped level selection use the manifest and include both lazy entries. Update the scope checks and playtest instructions. Verify `npm run playtest:serve -- ep03` serves either requested visit without other episode levels.
- [x] 1.3 Register Mina’s act and session module in the Episode 3 world entry. Isolate all stairwell, relay and Signals hooks by visit. Test that exactly the intended hooks run, no act inherits the other’s gates and `src/app/sessionEpisodes.test.ts` passes.
- [x] 1.4 Implement the stage, checkpoint and jump table in D6 with scalar save progress and separate carried equipment. Test each legal resume point, partial progress, old stairwell saves, inventory and stale callbacks. List the new jump URLs in `docs/PLAYTEST.md` and exercise each as its section lands.

## 2. Share Admin and both approaches to Lift 01

- [x] 2.1 Follow the modular grid, surface dressing and physics standards. Promote the recurring R14 rooms, common desk assemblies and Commons view with stable keys, mounts and dependencies. Test shared references and isolated visit changes through `readLevel` and `npm test -- src/data/levels/locations.test.ts`. Compare Callback List and Close the Door in Episode 1 with `mina_card`.
- [x] 2.2 Build the shared staff stair from Admin to U06 and its two closed approaches. Test capsule clearance, rise, headroom, door edges and reachability in both directions. Check `mina_staff`, Episode 1 Admin and `ud_window` in the browser for inaccessible routes, hidden floors and the intact Commons view.
- [x] 2.3 Share the recurring parts of U06, U04, U05, U03, U16, U17 and U18 with working and damaged visits. Include dependencies in both lazy entries. Test gated paths and compare `mina_staff` to `mina_lift` against Episode 4 from `ud_start` through Operations and the landing.
- [x] 2.4 Add the shared R16b terminal exit, sign and protected approach aligned with S01. Test that sealed boundaries cannot expose missing spaces or grant access to Dispatch. Review the sightlines in `r16b`, `r16_finale`, `jay_r16c`, `jay_r16a` and the Deck 1 lobby.
- [x] 2.5 Share the car, bag, Deck 9 landing, garden, Signals, bridge and gallery threshold between visits. Preserve all existing Tomas bindings. Test named story changes, sealed branches and disposal. Compare `mina_garden`, `mina_phone` and `mina_bridge` with `conservatory`, `signals` and `skybridge`.
- [x] 2.6 Update the Upper Deck map and Surface Relay handoff with both lift routes and access states. Verify the documented room order against the assembled levels and the closed U10 sightline at `ud_window`.

## 3. Stage the working morning

- [x] 3.1 Author the Episode 3 objectives, cast, dialogue and examination copy from script scenes 1–5. Share reused lines and recordings with distinct local labels. Test globally unique ids, resolved actor and prop bindings and scoped dialogue availability. Check the named and Crew subtitles at `mina_desk` and Episode 1 reception.
- [x] 3.2 Implement the opening phone, two mugs, personal objects, card and folder. Test one-shot interactions and valid pass ownership. Review eye lines, hands, optional sip and interrupted conversations in the cast motion sandbox, `mina_desk` and `mina_card`.
- [x] 3.3 Stage Jay’s visit, Hale’s case, both manifest pages, lunch exchange, senior-staff PA and diary. Test ordering and cancellation, including skipped optional lines. Compare `mina_manifest` and `mina_staff` with Two Places after Admin first and last. Keep all six errand orders valid.
- [x] 3.4 Stage scene 6 with the occupied Upper Deck, Elias’s walk, lift call and floor selection, bag, alarm, descent and safe garden. Test early calls, blocked sills, companion recovery, lift restore and bag ownership. Review `mina_lift`, `mina_garden` and Tomas’s CAM 01 inspection including the fault path.
- [x] 3.5 Record the Admin and lift performances under the voice-casting and audio standards. Check take reuse, speaker assignments, subtitles and movement at `mina_desk` through `mina_garden`. Keep the VO manifest, credits and any new third-party attributions consistent with the source files.

## 4. Run the front office

- [x] 4.1 Implement scene 7’s incoming call, directory, keypad, active lines, correction, exit, director action and optional Medbay callback. Test call order, retries, interrupted input, progress restoration and isolation from the distress queue. Check pointer, keyboard, controller, captions and muted play at `mina_phone`.
- [x] 4.2 Author the six arrivals and one shared roster behind the progressive clipboard and completed sheet. Test repeat interviews, arbitrary order, partial saves, absent family and the distinct-person count. Compare `mina_list` and `signals_patient` including Duval’s optional reply.
- [x] 4.3 Stage Abara’s arrival, inspection glass, hold and assisted close. Test interrupted holds, repeated releases, mid-rescue restore, collision and the final-entry gate. Check the normal and reduced-effects versions at `mina_door` with and without the Medbay attempt.
- [x] 4.4 Stage signing, Hale’s arrival, the nine-person crossing, lunch callback and acknowledgement. Test the final gate and safe follower recovery. In `mina_bridge` check both slow and fast walks, the return of control and the cut before any impact.
- [x] 4.5 Complete the recordings, line directions, captions, phone treatment and ambient cues for scenes 7–10. Verify asset and speaker references, update the VO catalogue and relevant credits, and review the rescue and walk in the motion sandbox and `mina_phone` through `mina_bridge` with sound on and off.

## 5. Change perspective and align the clocks

- [x] 5.1 Implement the same-episode level transition and deferred film using the existing scene lifecycle. Test release of Mina’s assets, controls and audio, cancellation, retry, cold-open skip, film skip and failure. Compare `sandbox/main-stairwell.html` with `mina_bridge` through the desk.
- [x] 5.2 Switch the manifest start, act, description and film timing together. Retain the existing art shot and sole title trigger. Test New Game, both Continue paths, old and new saves, jump bypass, title replay, loadout and end-of-episode progression. Check the scratch New Game route and Episode 2 credits Continue in the browser.
- [x] 5.3 Reconcile the Episode 2 Petrakis duration, office and vault chronology and the later relay audit per D4. Update the affected recording and any call-specific clocks. Test cross-file packet agreement, aliases and event ordering. Review the Research Offices from `josh_spine`, the live call at `relay_door` and the completed log at `relay_climax`.
- [x] 5.4 Update `docs/characters.md`, the roadmap, Surface Relay handoff and playtest routes with the approved timing, cast, handoff, save cases and spoiler boundaries. Check links and walk the documented jump sequence from the title through `relay_post_flood`.

## 6. Campaign verification

- [x] 6.1 Run `npm run typecheck`, all touched tests, scoped Episode 1–4 build checks and a full campaign build. Confirm no missing room, recording, shared kit, level import or save reference.
- [x] 6.2 Time an uninterrupted scratch playthrough from Meridian to the desk, including an exploratory pass and a brisk pass. Check the 12–15 minute target without forced waits, the proposed Tokyo time against the full story run and reduced-motion, reduced-flashing and caption support. Record the review in the change.
- [x] 6.3 Follow the Episode 2 end save through Mina, the stairwell, `signals_patient`, `relay_door` and `relay_post_flood` into Episode 4. Check the private lift and evidence reveal in the Episode 5 opening. Confirm single completion and unchanged episode handoffs.
- [x] 6.4 Compare scoped and unscoped scratch runs with `memprobe` across the transition and a reload. Verify only one active world, no retained calls or actors and no live slot writes. Close browsers, stop the private servers and verify temporary outputs were removed.
