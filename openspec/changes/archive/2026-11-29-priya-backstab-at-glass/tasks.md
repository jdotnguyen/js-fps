# Tasks

## 1. Start a sequence at a tag (design D11)

- [x] 1.1 Add the optional step field `tag` to the sequence types and `validateSequences`, rejecting a duplicate tag in one sequence with an error naming the sequence and tag; verify with a new case in `src/script/script.test.ts`
- [x] 1.2 Add `start(id, { at })` to the runtime: skip the steps before the tag on its path, start a parallel's other branches live before fast-forwarding the tagged branch, take the tagged `if` branch, run a tagged `loop`'s first pass from the tag, and warn once and not start on an unknown tag; verify with `src/script/skip.test.ts` cases for each `scene-jumps` scenario (end states applied, a sibling `waitFor` receives an event emitted during the fast-forward, unknown tag)
- [x] 1.3 Make `?debug&seq=<id>&at=<tag>` start that sequence at the tag; verify that `npm run typecheck` passes and document the URL in `docs/PLAYTEST.md`

## 2. The R08 jump (design D11)

- [x] 2.1 Tag the `sec_glass` parallel that holds `waitPlayerIn R07`, the surgery latch and the spawn as `r08_creature_in`; verify with `npm test -- src/script/medbayAttack.test.ts` that the tag exists once
- [x] 2.2 Add `{ seq, at }` to `DEBUG_JUMPS` entries and the `r08_attack` jump in `src/app/session.ts` (the `r07` flags plus `weapon:shotgun`, landing at `anchor:r07_glass_jay`), and list it in the jump row of `docs/PLAYTEST.md`; verify in the browser (`npm run playtest:serve`, `?level=slice01&debug&slot=scratch&jump=r08_attack`) that the latch plays within 3 s, with Priya in R08, Okafor and Giles in R07 and both doors sealed

## 3. Kill engine (design D2, D3, D5, D10)

- [x] 3.1 Add `follow` to `touch` (`{ blade, at }` or `{ attacker: joint }`), with the target recomputed each frame before IK; verify with an `npcKills.test.ts` case that a hand following a moving blade point stays within 8 cm of it
- [x] 3.2 Add an optional `mark` to `toGlass` (stand at the mark, yaw from the glass), `forward` to `kick`, and `side: 'back'` to `closeIn`; verify with `npcKills.test.ts` cases for each
- [x] 3.3 Add `noticed.until`, counting `at` from the kill's start; verify that the stare tests still pass, plus a case where the stare lands in the second beat
- [x] 3.4 Add the `drag` glass print (stretched along the hand's travel for up to 0.4 s, or overlapping prints as the fallback); verify with a test that a released palm on the glass leaves a print longer than it is wide

## 4. Staging (design D1, D3, D4, D9)

- [x] 4.1 Add the `priya_recoil`, `priya_pound`, `r08_behind` and `cartEdge` anchors to `src/data/levels/slice01/rooms/R08.json`; verify with the level tests (`npm test -- src/world/slice01.test.ts`) that they are inside R08 and on the navmesh, and that `priya_pound` is within 0.7 m of the west pane
- [x] 4.2 Rewrite the `mauled` beats in `src/data/kills.json` as `plead`, `beg`, `windup`, `impale` and so on, with her lines in `beg`, the grip on `spine`, the forward kick, the gore toward the glass, the hand touches for the glass, blade, wrist and cart, and slam 2 at t = 1.5; verify that the `medbay-attack` scenarios for her back-off, glass, glance, wind-up, blade, letting go, slams and no-turn pass as cases in `src/ai/npcKills.test.ts`, with "In reach first" now asserting behind her
- [x] 4.3 Update `sec_glass`: remove its own `sec_priya_05` and `sec_priya_04`, run Okafor to `r07_glass_beds` on `kill:beg` and back to the strip's west end on `kill:carry`, and move the bang-prompt removal to `kill:windup`; verify with `src/script/medbayAttack.test.ts` ("Face to face through the glass", "Prompt goes with the impale", "Her name once")
- [x] 4.4 Check that skip and restore still land on the same end state; verify that the existing `medbay-attack` skip and restore tests pass unchanged

## 5. The wind-up pose (design D6)

- [x] 5.1 Try `attack_windup` for the `windup` beat in the cast motion sandbox (`docs/cast-motion-sandbox.md`). If it reads as a slash, author `maul_stab_windup` in `src/data/creatures/blade/`; verify with a test that the right hand moves back at least 0.25 m during the wind-up, and by looking at it in the sandbox

## 6. Her voice (design D7)

- [x] 6.1 Cut `react_priya_scream_slam_01.mp3` from `Downloads/female_screams/4.ogg` and `react_priya_scream_slam_02.mp3` from `3.ogg` (trim, 60 ms fade-out, loudness-matched to `react_priya_scream_01`), add lines `sec_priya_21` and `sec_priya_22` to `slice01_action.json`, and register both in `LINE_POOLS` and `CREDITED_REACTION_CLIPS`; verify with `npm run vo:check` (or `scripts/vo-check.ts`) and by listening
- [x] 6.2 Set the slam `lines` to `["", "sec_priya_21", "sec_priya_22", ""]`, make `sec_priya_06` play only `react_priya_scream_01.mp3`, delete `react_priya_scream_slam.mp3` and its `CREDITS.md` row, and remove `sec_priya_02`, `sec_priya_03` and `sec_priya_07` where nothing else references them; verify with `npm test -- src/ai/npcKills.test.ts` ("Two screams in the gaps", "Silent on the hits", "Same scream every time") and with a grep that finds no reference to removed lines or files
- [x] 6.3 Update the `CREDITS.md` row for OmeroIvey's "Female screams" to name the two new clips and their CC0 originals (pushkin for 4.ogg, tcrocker68 for 3.ogg, per the pack's `license.txt`); verify by reading the row

## 7. The stab's sound (design D8)

- [x] 7.1 Add `impale_backstab` to `scripts/gore-generate.ts`, generate it (`npm run gore:generate -- --id impale_backstab`), level it to a -1 dB peak, register it in `src/audio/sounds/kills.ts`, and make it the impale's only impact sound with a gain above 1. Remove `impale_blade`, `impale_stab` and `kill_tear` from the impale, and delete their files if nothing else uses them. Add the `CREDITS.md` row (ElevenLabs); verify with "The loudest hit" as a test on the sounds' peaks, and by listening
- [x] 7.2 Let a score stinger be a recorded `{ file, gain }`, loaded with the score and playing nothing if missing; verify with `src/audio/scorePlayer.test.ts` cases (it plays on cue, and a missing clip leaves the cue's layers working)
- [x] 7.3 Prepare `public/assets/audio/music/stinger-orchestra-stab.mp3` from the Pixabay download (trim the leading silence, stereo, -1 dB peak), add the medbay stinger `impale`, fire it from the `impale` beat, and add the `CREDITS.md` row with https://pixabay.com/sound-effects/musical-orchestra-suspended-accent-stab-1-311359/ and the Pixabay Content License; verify with `src/audio/medbayScore.test.ts` ("On the stab", "Skipped scene")

## 8. Check

- [x] 8.1 Run `npm run typecheck` and the touched test files, then the full `npm test`; verify that all pass
- [x] 8.2 Play `jump=r08_attack` in your own `playtest:serve` copy: the back-off, the stepping turn, the banging and both lines, the glance, Okafor across the pane, the wind-up, the blade out of her belly with blood on the glass, the smear, her hands through the carry and the slams, the screams only in the gaps, and the loud stab with the orchestral hit. Then compare one full `jump=r07` run up to the attack, record the result in `docs/PLAYTEST.md`, and get the author's sign-off
