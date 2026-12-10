# Proposal

## Why

The New Game list stops at Episode 3, and a Coming soon entry leads to a still screen. The series is planned as six
episodes, each opening on a radio call, so the list can already tell that story: six entries, each playing its call. The
calls for Episodes 4-6 are agreed (explored 2026-12-09), and the sixth pays off the first voice in the game.

## What Changes

- **Six entries.** Episodes 4 "Upper Deck", 5 "South Line" and 6 "Halcyon" join the New Game list as Coming soon, each
  with art captured from the game.
- **Coming soon entries play their call.** Choosing one tears the menu into static, plays that episode's call, then shows
  its Coming soon screen with **Replay transmission** and Back. Nothing loads and no game starts. Episode 3's recorded call
  works this way at once.
- **Three new calls**, written, recorded and baked: Station Anvil (Episode 4), Kessler Deep (Episode 5) and the Halcyon
  coming home (Episode 6). The scripts are in `design.md` D1.
- **Episode 6's call goes forward.** It happens after the episode, and its card reads "ONE DAY EARLIER". Every other card
  still says LATER and reaches further back.
- **Each line of a call is captioned with who says it.** Today one name covers a whole call, so TAG's reply in Episode 3
  shows as "Meridian".
- **Episode 1's aftermath line changes** from "No further contact was made." to "CONTACT RESUMED 03:19 · ALL WELL ·
  ARRIVAL RESCHEDULED". The old line contradicts the Halcyon docking three days later with Ruiz and Sung aboard. Text only.
- **Episode 4's card is "TWO YEARS LATER"**, not the "ONE YEAR LATER" in the notes: the custody ledger in Episode 2 moves
  Anvil's creature to Thalassa in YR 2, and it is now YR 4.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cold-open`: a call also plays from a Coming soon entry; per-line names; the calls of Episodes 4, 5 and 6; Episode 1's
  aftermath line; the last episode's call may go forward; a longer limit on a call's length.
- `episode-select`: the list shows all six episodes; choosing a Coming soon entry plays its call first, and its screen can
  replay it.

## Impact

- **Data:** new `src/data/episodes/ep04`, `ep05` and `ep06` (manifest, cold open text, baked cues, dialogue); Episode 1's
  `coldOpen.json`; names in Episodes 2 and 3's cues; speakers and cast entries for the new voices.
- **Code:** cold open types, timeline and overlay, the Coming soon screen, the menu stack and the shell's wiring.
- **Scripts:** `scripts/cold-open-bake.ts` (names, knocks, a replayed and an underwater fragment) and
  `scripts/topside-voice-bake.ts` (Topside lines outside Episode 1).
- **Assets:** about 13 Gemini TTS lines, three baked calls, three card images. No new third-party assets.
- **Docs:** `docs/characters.md`, `docs/episode-roadmap.md`, `docs/PLAYTEST.md`, `docs/voice-casting-standard.md`.
- **Story commitments:** Jay, Heins and Giles survive until the harbour; Okafor seals the Halcyon's hatch from the station
  side; whatever is in her hull survives Episode 6; Nick Cousineau meets her at the berth.
