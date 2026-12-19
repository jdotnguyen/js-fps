# Tasks

Use the [design](design.md) for performance drafts and the [specs](specs/) for acceptance. Run focused files with `npm test -- ep04 <file>` for Upper Deck code and the matching scope for other episodes. For browser checks use a private scratch build per `docs/PLAYTEST.md`, rebuild after changes and close each session. Use the documented private sandbox setup for motion review.

## 1. Make gameplay audio reliable

- [x] 1.1 Declare Upper Deck recordings by destination, active scene and interaction, including script-spawned enemies, all variants and remote effects. Extend `src/app/audioSamplePlan.test.ts` to cover cold starts, fastest entry, direct restores and exclusion of unrelated banks.
- [x] 1.2 Connect declarations to session streaming and explicit fallback without duplicating the episode registration. Test missing buffers, concurrent requests, restart and disposal. Confirm no played-before-load warnings on fresh `ud_start`, `ud_annex`, `ud_lock` and `ud_lift` visits.
- [x] 1.3 Route wake, alert, pursuit and attack cues through shared enemy voice scheduling. Extend `src/audio/zombieVoices.test.ts` and enemy tests for silent concealed actors, wake/alert deduplication, group scheduling, special voices and cancellation after death.
- [x] 1.4 Review positioning, occlusion, variation, windups and pause in `ud_quarters`, `ud_plant` and Episode 1 `r06`. Update `docs/audio-assets.md` with the scripted cue registration and fallback checks.

## 2. Distinguish bullet impacts

- [x] 2.1 Carry material and face information from collision through shot results. Separate pane and rail hits. Read `docs/physics.md` before body changes. Extend `src/actors/shots.test.ts` and collision coverage for boundary hits, blocking, penetration and bodies or water before a wall.
- [x] 2.2 Add bounded glass, metal, concrete and wood effects and registered sounds, preserving the existing glass story event once. Test effect cleanup and event counts. Review the four responses at `ud_rail`, `ud_lift`, `ud_lock`, `ud_quarters` and `r08_attack`.
- [x] 2.3 Document surface tagging and impact checks in `docs/surface-dressing-standard.md` and `docs/PLAYTEST.md`. Confirm the glass and frame checks work from both sides of the landing approach.

## 3. Departure, Muster and Danny

- [x] 3.1 Repair the shared Platform A sign and integrated white ceiling knees using the modular grid and dressing standards. Compare from train and platform at `r15a` and `ud_start`. Run `src/world/upperDeparture.test.ts` for boarding and reader clearance.
- [x] 3.2 Match Katie’s walk to her travel speed and retake local directions and the stair hail using the cast standard. Review `cast-motion.html` and `ud_start` while overtaking and waiting. Run `src/app/upperDeparture.test.ts` for reader sequencing and restart.
- [x] 3.3 Equip the watch and Novak with Jay’s uniform, distinct details and persistent wounds. Update model streaming and credits. Check identity and missing forearm at `ud_start` and `ud_security` and run the credits attribution tests.
- [x] 3.4 Align Katie’s kneel and hand to Ellis. Preserve pose, root and heading through each rise. Review floor contact in the cast motion sandbox and both opening jumps. Run `src/world/upperMusterAtrium.test.ts` and test one actor per identity after a delayed load.
- [x] 3.5 Produce and register varied bone, muffled vegetable crush, tissue, breath and breaker sounds. Synchronize Ellis’s convulsions, full lighting failure, emergency return and delayed score. Check `ud_start` on Low and High with and without flashlight and music. Test objective gating and teardown in `src/app/upperOpening.test.ts`.
- [x] 3.6 Stage Danny’s rear scare, snarl, sting, Katie’s hesitation and recovery. Exclude all companion damage to Danny and keep a viable low-ammo finish. Test assist exclusions, safe and locker gates, reload and one rifle grant in `upperOpening.test.ts`. Listen and fight at `ud_security`.
- [x] 3.7 Update the opening route and audio checks in `docs/ep04-map.md` and `docs/PLAYTEST.md`. Verify both jump descriptions match the new stair and office sequence.

## 4. Crew Quarters and separation

- [x] 4.1 Refit side lamps, nameplates and directional signs. Walk both ways at `ud_quarters` and inspect Bunk A, Bunk B, Washroom and K. Heins from oblique angles. Run `src/world/upperCourt.test.ts` for access.
- [x] 4.2 Record Katie’s failed transmission, casual mast and book exchanges and clear stair directions. Compare `ud_quarters` with the Episode 3 Conservatory hail and verify both key orders, optional comments and subtitles. Test one-time delivery and interruptions in `src/app/upperDeck.test.ts`.
- [x] 4.3 Stage Jay’s account of Priya with Katie in earshot. Check `ud_window` and `ud_quarters_return` for the silent booth, changed return, natural conversation and no attack. Test completed and interrupted sighting state.
- [x] 4.4 Trace the existing slam and speech queue through the controller handoff. Add the physical failure, pounding and local muffled exchange. Check walking, sprinting and backing out at `ud_release`. Test threshold clearance, farewell completion, restore and immediate weapon access in `upperDeck.test.ts`.
- [x] 4.5 Revise the residential and passage checks in `docs/PLAYTEST.md` and confirm a direct run with no optional conversations still establishes the Operations rendezvous.

## 5. One three-stage Laundry encounter

- [x] 5.1 Prepare arm, chest and head forms in the campaign while keeping the prototype isolated. Review each form in `priya-turned.html` and run `src/world/setpieces/priyaArmFight.test.ts` plus the `ud_armfight` browser check.
- [x] 5.2 Replace instant fatal headshots with stage progression scoped to this encounter. Aggregate pellet outcomes by discharge. Replace the obsolete first-shot expectation in `src/app/upperHunt.test.ts` and cover early decapitation, mixed hits, two maximum Story blasts, limb-loss bypass and the required final skull hit.
- [x] 5.3 Carry pose, injuries and hit volumes across changes. Cancel severed blade attacks and implement an alternative attack. Test pending damage cancellation and one target throughout. Review `ud_laundry` from both aisles, including reduced gore and a missing claw.
- [x] 5.4 Stage one interruptible coffee memory with room echo, Jay’s remorse, twisted music, escalating physical sounds, final roar and Okafor’s reaction. Check waiting, rushing and firing early at `ud_laundry` and after a sprint from `ud_release`.
- [x] 5.5 Tune accessible ammunition and weak-point feedback. Verify a Story clear in `ud_laundry` with a carried shotgun, with stock pistol and rifle, and after a low-ammo approach. Confirm the final hit remains possible without a shotgun.
- [x] 5.6 Restore stable stages, damage and severed parts. Preserve old saves and one reachable card. Test mid-change saves, death, disposal, rack-edge drops, pickup and progression through Service in `upperHunt.test.ts` and save tests.
- [x] 5.7 Update `docs/episode-roadmap.md`, `docs/ep04-map.md` and `docs/PLAYTEST.md` to replace the instant kill with the three-form route. Confirm the prototype instructions remain separate.

## 6. Drive Hall, Pump Gallery and Operations

- [x] 6.1 Make machinery audible before use and synchronize pump start, water, gates, steady load and shutdown. Review both routes at `ud_annex` and reflood from `ud_lock`. Run `src/app/upperAnnex.test.ts` and `src/world/upperAnnex.test.ts` for shortcut and return safety.
- [x] 6.2 Give each motor jog, failed start, alignment and running state distinct feedback. Test guide, persisted index and quiet restore in `src/game/upperMotor.test.ts` and controller tests. Check the wheel and shaft at `ud_annex`.
- [x] 6.3 Remove the false white barrier and correct Operations signs, labels and display sightlines. Inspect Cable Return in both directions from `ud_annex` and both offices from `ud_operations`. Run lock and theatre reachability tests.
- [x] 6.4 Connect lever motion, trips, hum, indicators, board, overload dialogue and final swipe to actual power state. Test reversible loads, override recovery, restore and one commitment in `src/game/upperPower.test.ts` and `src/app/upperHunt.test.ts`.
- [x] 6.5 Verify `ud_services`, `ud_plant`, `ud_ring` and `ud_lock` with markers off. Listen for Mina’s timed threat and try both load cuts and the workshop return. Document the audible states and alternate routes in the map and playtest guide.

## 7. Reunion, railway and score

- [x] 7.1 Stage Katie’s entrance through Muster after the swipe and record the local reunion. Verify the approach from `ud_lock` and test one companion on normal and restored entry in `src/app/upperEnding.test.ts`.
- [x] 7.2 Record the seat conversation and repair exchange, then size the continuous walk with the finished recordings. Remove the crossing fade, relocation and obsolete distance plates. Check walking, sprinting, pausing and turning back at `ud_rail`.
- [x] 7.3 Replace the amber reverse view with consistent depth, remove repeated far-platform diagonals and correct floor markings. Inspect from `ud_rail` and `ud_lift` with normal and emergency lighting on Low and High. Test the continuous route and landing access in `src/world/upperDeck.test.ts`.
- [x] 7.4 Score the recollection with sparse felt piano and cello entering on Katie’s memory. Listen from `ud_rail` for a quiet opening, the unresolved decay and silence before the PA. Verify music volume, pause and restart and compare the preserved `ud_laundry` distortion.
- [x] 7.5 Replace travel-cut tests with continuity, early call, return to panel, interrupted exchange, legacy positions and landing restore coverage in `upperEnding.test.ts`. Remove obsolete travel-cut and full-reprise directions from the map, roadmap and playtest guide.

## 8. Lift 01 and the surface

- [x] 8.1 Record and stage the passenger check, greetings, relay explanation, channel handoff, evacuation request, TAG refusal and stunned responses. Check local, PA and radio placement and the count from 09 to 02 at `ud_lift`. Test delayed, cancelled and missing lines and single completion in `upperEnding.test.ts`.
- [x] 8.2 Replace packet replay with Nick’s short post-roll receiver and phone scene. Test absence of call fetches, skip, teardown and one handoff in credits scene and run tests. Watch from `ud_lift` through UNDELIVERED with ordinary and reduced motion.
- [x] 8.3 Update episode credits, VO manifests and `CREDITS.md` for all changed assets per the audio and casting guides. Run the cast, asset and credits tests and check that shared Episode 1 and 3 takes still resolve.
- [x] 8.4 Update the ending and surface thread in the roadmap and playtest guide. Confirm the new description accounts for all seven packets, preserves the unanswered Josh message and leaves the lower-bay explanation for Episode 5.

## 9. Integrated acceptance

- [x] 9.1 Run `npm run typecheck`, the touched test files in their proper scopes and strict OpenSpec validation. Record results and distinguish unrelated failures.
- [x] 9.2 Run a private Episode 4 Story playthrough from Car B to the end of credits with a fresh stock loadout. Verify no missed cues, broken joins, unwanted fades, softlocks or missing audio warnings. Record timing, performance and remaining defects.
- [x] 9.3 In an unscoped scratch campaign, repeat with a carried shotgun, alternative power route and restored checkpoints. Verify Episode 1 Departure and glass, Episode 3 Signals, Episode 4 completion and a single valid Episode 5 continuation with inventory intact. Close browsers and stop private servers.
