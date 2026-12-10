# Tasks

Unit tests cover rules only; looks, sound and pacing are checked in the browser (`npm run playtest:serve`, the plain URL with
`?slot=scratch`, New game). Run only the test files touched.

## 1. Cold open data and captions

- [x] 1.1 Allow a negative `gapDays` (never 0), read "... EARLIER" in `cardGapDays`, and let only the last episode's call go forward (D3). Verify: `npm test -- src/data/types/coldOpen.test.ts` covers the EARLIER card, 0 rejected, and a forward call before the last episode failing by name.
- [x] 1.2 Add an optional `caller` to a cue and name each subtitle from its cue, falling back to the episode's caller (D4). Verify: `src/ui/coldOpen.dom.test.ts` covers a mixed call, the fallback, and captions and dropouts with no name.
- [x] 1.3 Add `caller` on fragments and the `--cues` mode to `scripts/cold-open-bake.ts` (D4), and use it for Episodes 2 and 3 ("Dive Control", "Diver", "TAG"). Verify: `git status` shows their two `.mp3` files unchanged, and the cue times in the JSON are unchanged.
- [x] 1.4 Change Episode 1's aftermath line (D1, D2) and update its line in `docs/PLAYTEST.md`. Verify: New game, Episode 1 shows the new line, then "THREE DAYS LATER", with no wrap at 1280x720.

## 2. Calls from the menu

- [x] 2.1 Add suspend and resume to `Menu`, keeping the stack (D7). Verify: a DOM test shows the same screen back after resume, and no key or gamepad input reaching it while suspended.
- [x] 2.2 Give the Coming soon screen its Replay / Play transmission button, and make choosing a Coming soon entry play its call first (D7). Verify: `src/ui/menus/episodeScreens.dom.test.ts` covers an episode with a call, one without, and the Continue path not playing by itself.
- [x] 2.3 Wire the call in `src/app/shell.ts` with no session: signal loss, call, Coming soon screen, backdrop and menu music restored, one at a time (D7). Verify in the browser with Episode 3: played through, skipped, replayed twice, and with its clip blocked in DevTools; then start Episode 1 and check its cold open still hands off to the intro.
- [x] 2.4 Describe playing a call from a Coming soon entry in `docs/PLAYTEST.md`, replacing the note that Episode 2 is Coming soon. Verify: the steps work as written.

## 3. Voices and bake tools

- [x] 3.1 Add `anvil_caller`, `kessler_survey` and `harbour_control` to `speakers.json`, `scripts/lib/voCast.ts` and `docs/voice-casting-standard.md` (D6). Verify: `npm test -- scripts/lib/voCast.test.ts`, and one auditioned line each that does not sound like the voice's other owner.
- [x] 3.2 Add `water`, `gainDb` and `sfx` pieces to `scripts/cold-open-bake.ts` (D5) and note them in `docs/voice-casting-standard.md` §5. Verify: re-running Episode 1's bake into a preview folder gives the same length and cues.
- [x] 3.3 Let `scripts/topside-voice-bake.ts` point Topside lines in any episode at their clips (D6). Verify: a run limited to Episode 5's two lines leaves Episode 1's clips and chapter unchanged.

## 4. The three calls

Each call: dialogue lines, recorded takes, a bake entry, `coldOpen.json`, the clip registered in `src/audio/sounds/coldOpen.ts`, and a `comingSoon` manifest. Scripts are in D1.

- [x] 4.1 Episode 4, Station Anvil. Verify: `scripts/vo-check.ts` passes its lines, `src/data/types/coldOpen.test.ts` passes, and by ear the whispers are clear on laptop speakers and TAG's last line is startlingly loud without clipping.
- [x] 4.2 Episode 5, Kessler Deep. Verify: as 4.1, and by ear the replay is plainly the same man from line 1, under water.
- [x] 4.3 Episode 6, the Halcyon. Record several slow takes of "Don't let us dock." Verify: as 4.1, the call is about 35 s (set by the user on 2026-12-10, see D9; it was 26 s or less before), there are exactly four knocks, and the captions follow D1's table.
- [x] 4.4 Check the cut in Episode 6 by ear on headphones. Verify: "Let us dock." has no trace of "Don't", no click, and is plainly the same recording. The user approves it before 4.3 counts as done.

## 5. Card art

- [x] 5.1 Set `artShot` for Episodes 4, 5 and 6 (D8) and capture them with `node scripts/capture-episode-art.mjs --only <episode>`. Verify: each shows its subject under static in the list, Episode 6's does not repeat Episode 1's, and each file is under 160 KB.
- [x] 5.2 Check the six-entry list at 1280x720 and 1920x1080 with mouse, keyboard and gamepad. Verify: focus scrolls every entry fully into view, also with Reduced motion on.

## 6. Story notes

- [x] 6.1 Add an amendment to `docs/characters.md`: the ladder with Anvil at two years and Episode 6's forward call, the log after Episode 1's call, the home port, and the dates in D2. Verify: it agrees with every card and no older table contradicts it unmarked.
- [x] 6.2 Update Episodes 4-6 in `docs/episode-roadmap.md`: titles, calls, the story commitments in `proposal.md`, that Okafor seals the hatch from outside, and that Episode 6's call must be locked behind finishing Episode 5 before a public release. Verify: `git diff` shows only those sections changed beside any edits already there.

## 7. Integration

- [x] 7.1 Play all six entries in a row in one `playtest:serve` session with subtitles on. Verify: each plays its own call and card, nothing is left playing afterwards, and the console is clean.
- [ ] 7.2 Run `npm run typecheck` and `npm test`. Verify: both pass.
