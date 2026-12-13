# Tasks

Follow the design decisions by number. Browser checks use `?level=stairwell&debug&slot=scratch&jump=<name>` on a private
copy (`npm run playtest:serve`, stopped when done). Sandbox checks need an own dev server (AGENTS.md, Shared Machine).

Start group 1 at any time. Start group 2 and later once `ep03-conservatory-overhaul` and `ep03-conservatory-blackout` are
archived, and group 8 once `ep03-relay-finale-polish` is archived.

## 1. The stitching prototype (Opus, high)

- [x] 1.1 Write the rules in `src/game/woundStitch.ts` (D5, D6): the step order, the breath window, redoing a stitch, and the one-time progress cues. Verify: unit tests for out-of-order input, a mistake keeping the earlier stitches, and each cue firing once and in order at any speed
- [x] 1.2 Make the painted layers (skin, wound, blood, and the clean version) and the screen in `src/ui/woundStitch.ts`, shown in `sandbox/wound-stitching.html`, and record any source in `CREDITS.md`. Verify: in the sandbox, the scene plays from start to finish, with reduced gore on and off
- [x] 1.3 Add keyboard and controller input. Verify: the sandbox scene finished with each of mouse, keyboard and controller alone
- [ ] 1.4 Show it to the user with screenshots and a clip, and wait for approval of the look and the feel. Verify: the answer is recorded in `design.md` under D5. Stop here if it is not approved

## 2. Rooms, doors and the way through (Opus, medium)

- [x] 2.1 Graybox the four rooms, `D_B01E_B01` and the wing's other doors, and lock `D_B01_H01` (D2). Verify: level tests that no existing room moved, that column 0 beside the bridge is empty, and that a 0.4 m walker reaches the board, the waiting room and the breakers; and the view from the board and from the bridge in `signals` and `skybridge`
- [x] 2.2 Add `signalsWing/steps.ts` and the set piece with its states, doors and `signals:step` (D1). Verify: unit tests for the order, each out-of-order action, and everything freed on dispose
- [x] 2.3 Add the checkpoints, jumps and restore, and replace `CLEARED_CHECKPOINTS` with a comparison of story order (D12). Verify: `stairwellCheckpoints` tests that every checkpoint restores its step and that none after the dome brings the Stalker back
- [x] 2.4 Add the objectives with their markers (D13). Verify: the data test that every target and event exists, and each marker in the browser
- [x] 2.5 List the new jumps and what each lands on in `docs/PLAYTEST.md`. Verify: each jump does what its row says

## 3. Okafor's pistol (Sonnet, high)

- [x] 3.1 Let an act name a `loadout`, set the carried one aside while it is in force, and save both (D7). Verify: unit tests for entering, leaving, saving and loading inside the act, the end-of-episode autosave, and an unknown weapon failing validation; the existing Episode 2 act tests still pass
- [x] 3.2 Add the acts `okafor_armed` and `okafor_disarmed`, the pistol by the dead guard, and putting it down. Verify: in `signals_breakers` the HUD shows one magazine and no reserve, and in `skybridge` no weapon

## 4. The Signals Exchange (Opus, medium)

- [x] 4.1 Build the patch board with its seven lines, its speaker and the rule for 07 (D3). Verify: unit tests for any order of 01-06, 07 last and a call cut off by the next; and in `signals` that calls sound from the board
- [x] 4.2 Check the callers of 02, 03, 05 and 06 against who dies on screen in Episode 1, then write and record the six calls and Okafor's line for 04. Add the missing rows to `ep03_hale_override_log`. Verify: the VO catalogue and document tests, and by ear in `signals`
- [x] 4.3 Add the operator and the rule for unseen changes (D4). Verify: unit tests that no change happens in view, none is spent before being seen, and there are at most four; then a first-time playthrough of `signals`
- [x] 4.4 Dress the hall, the Exchange and the front office, with the lift door (D11). Verify: `signals` on High and Low, and the lift's message before and after the breakers

## 5. Mina and Elias (Opus, high)

- [x] 5.1 Add the speakers `mina` and `elias`, cast to their Episode 1 voices and bodies, to `docs/voice-casting-standard.md` and `docs/characters.md` (D10). Verify: the voice and cast tests, and both standing next to their Episode 1 selves in the cast motion sandbox
- [x] 5.2 Pose Mina hurt in her chair and Elias in his, and stage finding them. Verify: `signals_patient`, from the door and close up
- [x] 5.3 Write and record the waiting room and stitching lines and make Elias's breathing sounds, with captions. Verify: the VO catalogue test, and by ear with the eyes shut that he is behind and to the left
- [x] 5.4 Put the stitching in the level, with its cues, its skip and its checkpoint (D5, D6). Verify: a test that a skip leaves the same state as finishing, and the scene played through in `signals_patient`
- [x] 5.5 Swap Elias for an infected with his body, with Giles finishing the fight if it stalls (D7). Verify: unit tests for the empty pistol and the 20 s limit, and the fight in `signals_friend`
- [x] 5.6 Make Mina follow, wait at her marks, tidy what she passes and never be a target. Verify: in `signals_breakers` and `skybridge` she keeps up, blocks no doorway and is never attacked

## 6. The breakers (Sonnet, high)

- [x] 6.1 Add the three breakers, the waves each wakes with the operator first, and the power coming back (D8). Verify: unit tests for any order, kept progress and finishing without a kill; then `signals_breakers` played with a full and an empty pistol
- [x] 6.2 Give Giles his post and his choice of target. Verify: a unit test that the one at Mina's door comes first, and one play on each difficulty
- [x] 6.3 Tune the numbers and the fright of it. Verify: in `signals_breakers` a player who keeps moving survives on Story and Standard, with notes in `playtest-notes.md` (superseded by 10.5, whose notes answer it)

## 7. Outside Hale's door (Opus, medium)

- [x] 7.1 Write and record the conversation (D9): the welder, Mina on Hale, Giles on Mara. Verify: the VO catalogue test, and that no earlier line in the game mentions the welder
- [x] 7.2 Add `hale_door_talk` and `hale_door_open` with Giles at the panel. Verify: tests that the door opens when the talk is skipped, cancelled or runs past 150 s, and that loading `cp_relay_door` starts no talk
- [x] 7.3 Make the dragging overhead, its dust and the scorched vent. Verify: in `skybridge` with headphones, it passes from behind to ahead; and the vent is there after a skip

## 8. Mina at the relay (Opus, medium)

- [x] 8.1 Add her to Hale's scene and record her lines (D10). Verify: in `relay_climax` Hale sees her, and her answer is heard in full before the flood
- [x] 8.2 Add her to the ending with Okafor's notebook. Verify: `relay_post_flood` played into the credits

## 9. The whole episode (Opus, medium)

- [ ] 9.1 Play Episode 3 from the start to the credits, then the wing again on Story and on Survival. Verify: the play time, any point where the next task was unclear, and any dead stretch, in `playtest-notes.md`
- [x] 9.2 Check memory and frame rate in the wing and on the bridge with `?memprobe`. Verify: the numbers in `playtest-notes.md`, within the `runtime-memory` budget
- [x] 9.3 Bring `CREDITS.md` and Episode 3's `credits.json` up to date. Verify: the test that compares them
- [x] 9.4 Run `npm run typecheck`, `npm test` and `npm run build`. Verify: nothing fails that did not fail before the change

## 10. After the first playtest (2026-12-11)

The user's playtest asked for these. 10.4 and 10.5 replace the breakers of group 6 (D8 revised); group 6 stays ticked as
the earlier build. The pistol and more ammunition wait (D17) and have no task yet.

- [x] 10.1 Rewrite the wing's objectives (D13 revised): the board in two, "Stop Elias", and each breaker required, the Exchange and office ones starting after the hall's. Verify: the objectives data test, a unit test that nothing the story needs is optional, and each marker in `signals` and `signals_breakers` (Sonnet, medium)
- [x] 10.2 Keep the dome's rock shelf and its boulders out from under every room of the level (D14). Verify: a level test that the shelf and every boulder stay below each room cell's floor, failing on today's tree; then `signals` on High looking round the front office's north wall (Opus, medium)
- [x] 10.3 Plan all four rooms (D15) and list what the kit lacks, with checked Sketchfab or Poly Haven links. Verify: the plan and the list shown to the user, and their answer recorded in `design.md` under D15. Stop here until they answer (Opus, medium)
- [x] 10.4 Build the dark: the hall breaker first, every lamp off through `lightState`, a stutter the flashlight can be told to do, the flashlight scene with its three new sounds and Okafor's "There it is.", and Giles going to the hall with his light on (D8 revised). Verify: unit tests for the breaker order and the restore before and after the hall breaker; the sounds per `docs/audio-assets.md` with `CREDITS.md`; the VO catalogue test; and `signals_breakers` played through (Opus, high)
- [x] 10.5 Make the risen in the dark Exchange stand still until lit, near or kept waiting, then come with a shriek. Verify: unit tests for each of the three starts and that a lit one moves while the unlit stay; then `signals_breakers` on Story and Survival, and on Low, with notes in `playtest-notes.md` (Opus, high)
- [x] 10.6 Dress the four rooms by the approved plan (D15), after 10.3. Verify: `signals` on High and Low, and that the walker test of 2.1 still reaches every task (Opus, medium)
- [x] 10.7 Make blood decals follow reduced gore, then add about 500 stamps round the bodies (D15). Verify: a unit test that a decal builds nothing with reduced gore on; `signals` with reduced gore on and off; `?memprobe` on High in `signals` and `signals_breakers` within 1 ms of the earlier frame times (Sonnet, medium)
- [x] 10.8 Add the stitching's panel, bigger marks and success cues (D16). Verify: the sandbox played with mouse, keyboard and controller, reduced gore on and off; screenshots and a clip to the user (Sonnet, high)

## Workflow follow-up

- Archive `ep03-conservatory-overhaul`, `ep03-conservatory-blackout` and `ep03-relay-finale-polish` before this change.
- At archive, check that the `skybridge-relay` spec still reads as one: three changes add to it.
