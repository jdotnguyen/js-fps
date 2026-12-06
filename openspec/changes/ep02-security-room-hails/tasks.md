# Tasks

Groups 1–6 are the first version, built and tested on 2026-12-05. Groups 7–12 rework it after a first listen (design D1, D2 and D9–D13). The snap-cut's calls are already off (`midRoll.lines` is empty).

## 1. Lines and VO

- [x] 1.1 Add `src/data/episodes/ep02/dialogue/security_room.json` with `secroom_heins_01`–`04` (`chief`, `radio`, `story`, `audio` paths, directions per D1)
- [x] 1.2 Record the four lines on Heins's pinned 3.1 model (Kore); takes in `scripts/vo-takes.json`
- [x] 1.3 Run the dialogue and VO tests

## 2. Staging data

- [x] 2.1 Add `lines: [{ id, at }]` to `prelude` and `midRoll` in `securityRoomData.ts`, validated against the chapter
- [x] 2.2 Author the first cues and the `station_radio` dressing beside the hand
- [x] 2.3 Data tests: bad cues rejected; with the real MP3 lengths, lines end before their cuts

## 3. The station radio prop

- [x] 3.1 Add a `station_radio` dressing kit built from `makeStationRadio()`, lying display-up
- [x] 3.2 Test that it rests on its base height and builds in the Security Room stage

## 4. Voices and captions in the scene

- [x] 4.1 `SecurityRoomOptions` gains `voice` and `subtitles`, wired from `shell.ts` and `securityRoomBrowser.ts`
- [x] 4.2 The scene creates, loads and disposes a `WebAudioVoicePlayer` on the menu voice bus
- [x] 4.3 `shoot()` fires each cue once (late or unrecorded cues skipped) and stops voices and the caption on `stop()`
- [x] 4.4 The `credits-scene-subtitles` element and its styles
- [x] 4.5 Scene tests: cue order and clock, missing recording, subtitles off, Escape mid-call, dispose

## 5. Tune and verify (first version)

- [x] 5.1 In `/sandbox/security-room.html`, frame the radio in the hold shot
- [x] 5.1b First listen: voice level 0.7 → 0.5; the snap-cut held 7 s and fitted to a downbeat (`fitMidRoll`, D8); the snap-cut calls switched off. Superseded by groups 7–12
- [x] 5.3 `npm run typecheck`; run the touched test files

## 6. Docs (first version)

- [x] 6.1 `docs/episode-roadmap.md`: the first calls
- [x] 6.2 `docs/voice-casting-standard.md` and `docs/PLAYTEST.md`

## 7. The cab call and Car B's departure (D1, D12)

- [x] 7.1 Add `wing_heins_cab_01` ("Novak, it's Heins. Pick up.", `chief`, `local`, `story`, audio `assets/vo/secroom_heins_01.mp3`) to `ep02/dialogue/wing_jay_pass.json`; if a dialogue or audio test forbids a shared file, copy the take to `wing_heins_cab_01.mp3` and log it in `scripts/vo-takes.json`
- [x] 7.2 Add `heins_carb_cab` and `jay_carb_cab` anchors inside `r16a_train` in `R16a.json`, and a test that both stand on the car's floor clear of its walls
- [x] 7.3 Rewrite `wing_ep02_ending`: board, Jay follows, doors close, cabin lights, platform lights off, pull-out and shake, cab call, 1.0 s, `endEpisode { leadIn: 0.5 }`; keep `wing_ep02_ending_restore` playing it from Heins's turn
- [x] 7.4 Update `src/world/wingJayPass.test.ts` (or the ending's existing test) for the new steps and the order: line, boarding, doors, lights, call, end

## 8. No fade, on the beat (D13)

- [x] 8.1 Start the carried TAG FM 1 at `bar − leadIn` into the track so the cut lands on a bar line; test it in `securityRoom.test.ts`
- [x] 8.2 Drop the platform fade for the Security Room ending (the cut goes straight to the scene's black); check `creditsRun.test.ts` and the shell's test for the old fade and update them
- [x] 8.3 Set the card's `sub` to `UPPER DECK` in `security_room.json`, fit the card to two bars (4 s) and start the room's first shot on the next downbeat by the radio clock; update the card's timing tests

## 9. Desk and roll calls (D2–D5, D9)

- [x] 9.1 Cue `gain` (optional, default 1) and `keyUp` cues in `securityRoomData.ts`; a `roll: { lines }` section with times in seconds after the cut to black, within 0–20 s; validator and rejection tests
- [x] 9.2 `security_room.json`: prelude `secroom_heins_02` at 20.6 s with gain 0.7; roll `secroom_heins_04` at 3.0 s with gain 0.6; midRoll `{ keyUp: 0.6, at: 1.5 }`
- [x] 9.3 Per-line gain through `HailVoice.play`; `prepare()` loads only the lines cued
- [x] 9.4 The roll timer on the radio clock from the cut to black: fires roll cues, ends lines at their length, keeps the caption over the cards, stops on abort and dispose
- [x] 9.5 Data tests with the real MP3 lengths: the zoom call ends before the earliest cut to black; "...Danny?" starts at least 3 s after it; the key-up ends before Priya turns. Re-enable or replace the skipped snap-cut tests
- [x] 9.6 Scene tests: "...Danny?" plays and is captioned over the cards with the canvas hidden; Escape during it stops voice and caption; a missing recording leaves it silent

## 10. The key-up (D10)

- [x] 10.1 `WebAudioVoicePlayer.keyUp(seconds, gain)`: opening squelch, static for `seconds`, closing squelch, no voice; a test in `src/dialogue/voicePlayer.test.ts` (or its nearest test)
- [x] 10.2 `HailVoice.keyUp` and the scene playing `keyUp` cues with no caption; a scene test

## 11. The door before the snap-cut (D11)

- [x] 11.1 `CreditsMidRoll.lead: { seconds, cue() }` in `src/ui/credits.ts`, fired once when the roll's remaining distance at its scroll speed is within `seconds`; cancelled by a close; passed through `creditsRun.ts`; overlay tests
- [x] 11.2 The scene fetches the door sound in `prepare()`, plays it through a low-pass and a quiet gain on the menu sfx bus when the lead fires, frees it in `dispose()`, and stops it on abort; scene tests
- [x] 11.3 Check the snap-cut's first frame in the sandbox: Priya through the door, the door open; set the door open in `security_room.json` if needed

## 12. Docs, tune and verify

- [x] 12.1 `docs/episode-roadmap.md` (Episode 2 beats 1, 2 and 4; Episode 4's note), `docs/voice-casting-standard.md` (cab call, line 03 retired), `docs/PLAYTEST.md` (`jay_ending`)
- [x] 12.2 `npm run typecheck`; run the touched test files
- [x] 12.3 Browser check with `npm run playtest:serve` and `?slot=scratch` from the `jay_ending` jump: boarding and departure, cab call captioned, hard cut on the beat, card, zoom call, "...Danny?" over the first card, door before the snap-cut, the key-up, the cut back on the beat; Escape over the cards leaves nothing playing
- [x] 12.4 Tune by ear (the user): cue times and gains, the door's filter and level, whether the cab call needs a dry retake
