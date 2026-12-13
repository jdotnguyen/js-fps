# Tasks

## 1. Establish the listening reference

- [x] 1.1 Use a private `npm run playtest:serve -- ep02` scratch build and the browser guards in AGENTS.md. Record the baseline at `freight_entry`, `freight_booth`, `freight_open` and `freight_cover` using D6. Save listener positions, settings, timestamps and unnormalized output clips for comparison.
- [x] 1.2 Run the existing `scripts/playtest-ep02.mjs` freight route. Record both quick and delayed descents, hearing, contact, rack outcome and escape time. Keep the old sprint as a diagnostic separate from the eventual success route.

## 2. Prepare the warehouse acoustics and performances

- [x] 2.1 Add the opt-in `freight_hall` reverb, assign it to the warehouse and document the preset. Run `npm test -- src/audio/reverb.test.ts` for resolution, fallback and impulse bounds. Check the corridor transition at `freight_entry` and the exit at `freight_cover`.
- [x] 2.2 Give Freight machinery independent distance settings, reuse one take across reflected copies and limit echoes to suitable cues. Cover variant consistency and clean step routing in focused audio tests. Listen from both sides of dispatch at `freight_booth` and `freight_cover` before further tuning.
- [x] 2.3 Audition current creature sources, then generate the missing original ElevenLabs performance and movement variations from D4 using the creature manifest. Keep a take list with duration, loudness, peak, bass and listening notes. Verify the breath has a distinct intake, two sniffs, exhale and pause before integration.
- [x] 2.4 Produce the selected industrial and structural effects from D4 using the ambience manifest and docs/audio-assets.md. Audition lift, descent, bolts and collision individually. Record source and generation details, third-party attribution and matching episode credits where applicable.
- [x] 2.5 Prepare Josh and Neil’s revised lines and human reactions following docs/voice-casting-standard.md. Check locked voices against adjacent lab and radio lines, captions, trims and VO references. Remove the retired second-console instruction from playback and generated listings.
- [x] 2.6 Register accepted cues in the area sound files and scoped sample plan. Verify availability before first use, unchanged startup scope and complete references with `npm run audio:audit` and `npm test -- ep02 src/app/audioSamplePlan.test.ts src/audio/stalkerAudio.test.ts`.

## 3. Entry, Neil and the dark crossing

- [x] 3.1 Wire the one-shot clatter, unanswered call, denial completion and bounded fallback into Freight entry and the grille trigger. Cover immediate use, interruption, missing completion, reset and duplicate starts in the encounter tests. Check lingering and rushing at `freight_entry`.
- [x] 3.2 Stage recognition, plea, shadow and yank using Neil’s existing actor and kill marks. At `freight_entry` confirm speech and captions do not overlap the PA, the creature stays hidden and the body clears the rack without clipping.
- [x] 3.3 Sequence shutdown, drag, delayed PA, backup lamps and the restore objective. Dress the trail with Neil’s radio, stair silhouette, booth landmark, overhead shift and Josh’s breathing. At `freight_entry` and `freight_dark` follow the trail without relying on the marker. Verify no flashlight, safe exploration and a clean dark reload in focused encounter tests.
- [x] 3.4 Update the Freight route notes in docs/PLAYTEST.md for Josh’s equipment, darkness and isolated jumps. Confirm the steps match both `freight_dark` and a connected `josh_trails` run.

## 4. Cabin reveal and interlock

- [x] 4.1 Drive the four-second performance in D2 from one clock. Coordinate shutters, flinch, breath, creature motion, condensation and listening pause. Suppress competing loops and random plant sounds. At `freight_booth` compare repeat starts, free look, reduced motion and muted playback.
- [x] 4.2 Separate gearbox onset, head turn, answering roar, vault and landing. Retain Josh’s realization and crouch hint. At `freight_booth` confirm the motor can be located before the roar, movement returns on departure and the plant stays on essential power.
- [x] 4.3 Move ready indication, flag and objective to physical parking. Test early use, reveal completion before parking, pause, load during travel and already parked saves in `src/world/setpieces/freight/freightStorage.test.ts`. Confirm both panels agree with the objective at `freight_booth`.

## 5. Escape by sound

- [x] 5.1 Route the opening response through rack A toward dispatch. Retire the scripted rack B collapse, update obsolete two-rack tests and retain actual-contact, missed-impact, spill, reset and clearance coverage. Check quick and delayed release at `freight_booth` with physical interaction on and off.
- [x] 5.2 Replace the forced stair sequence with the lamp fall, reachable investigation and listening pause in D3. Limit protection to safe staging. Test live hearing and catch eligibility on the floor, obstruction, one descent trigger and recovery from missed staging. Check `freight_open` for glowing wreckage, silence and truthful Josh reactions.
- [x] 5.3 Handle competing sounds, deferred impacts, bounce deduplication, target expiry and return to dispatch. Cover throws before and during descent, chute rearm, crouching, sprint pursuit and inaccessible targets in `freightHunter.test.ts`, `freightThrows.test.ts` and encounter tests. At `freight_cover` miss the first chute window and escape on the second.
- [x] 5.4 Integrate the audible hunting states, Josh’s restrained panic, shelf tremors, dust, fitting motion and settling cargo. At `freight_open` listen behind a rack and compare visible contact, receding steps and search direction in both physics modes and reduced motion. Preserve the catch roar.
- [x] 5.5 Allow any live crossing to complete the escape objective. Update the campaign driver and route documentation with a real distraction and a patient quiet route. Demonstrate throw, chute and crouch successes at `freight_open` without teleporting, forcing flags or injecting stimuli. Repeat the old sprint to show a real pursuit and a possible catch without forcing death.

## 6. Gate, recovery and persistence

- [x] 6.1 Coordinate distinct motor descent, locking bolts, physical body strike, vibration and retreat. Remove the clearance toast. At `freight_cover` watch from both crossing directions, verify a single collision against closed bars and check the creature never vanishes in view.
- [x] 6.2 Stage Josh’s recovery and Batch 47 concern while preserving Service locks and checkpoint timing. Run `src/world/wingDeath.test.ts` with Episode 02 scope. Compare a pause and a sprint into Service from `josh_trails`, then check `josh_service` and Jay’s return at `jay_r16c` for late sounds or replay.
- [x] 6.3 Cancel pending stimuli, audio handles, transient visuals, physical debris and subscriptions on reset and disposal. Cover repeated catch/retry, open-checkpoint restoration, escaped saves and load during a lure in focused tests. Verify at `freight_open` that a retry needs no repeated reveal and has one active hunter.

## 7. Integrated acceptance

- [x] 7.1 Rebuild privately and repeat D6 at matched positions. Deliver before/after clips and a cue log with direction, masking, contact timing, levels, bass, dynamics and listening results. Check headphones, small-speaker translation, an audio-only hunt and muted visual play. Retune and recapture weak beats. Identify any conditions unavailable for review.
- [x] 7.2 Run the connected route from `josh_trails` through the fire, both crossings and W7 with normal movement. Confirm the immediate and patient routes, one-shot events, service checkpoint and subsequent dialogue. Record first-player pacing separately if available. Close the browser and stop the private server.
- [x] 7.3 Run all touched test files with the appropriate episode scope, `npm run typecheck` and `openspec validate ep02-freight-sound-and-escape --strict`. Record results and outstanding issues with the playtest evidence.
