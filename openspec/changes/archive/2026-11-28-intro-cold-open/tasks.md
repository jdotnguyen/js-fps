# Tasks

## 1. Confirm the Bram turn and give `playerFrame` a direction

- [x] 1.1 In a `npm run playtest:serve` build, play the intro to the Commons pan and log the framing's yaw each frame (or record it), and verify whether the ease to `npc:cook` turns right past `intro_pan_right`; if the cause is not the shorter-way flip (design D9), stop and revisit D9 before 1.2
- [x] 1.2 Add `turn: "left" | "right"` to `playerFrame` (`src/script/actions.ts`, `host.ts`, `src/actors/player.ts` `lookFramed`): the yaw delta keeps that sign until within 10° of the target; verify a unit test in `src/actors/player` tests that a 178° left target turns left and a 182° one still turns left with `turn: "left"`
- [x] 1.3 Set `turn: "left"` on the intro's ease to `npc:cook` and add an `intro.test.ts` check that it is there ("No full turn to Bram"); verify `npm test -- src/script/intro.test.ts` passes and, in the browser, the view turns back left to Bram from both the door and `kitchen_stand` (marked complete at the user's request, 2026-11-28: the left turn was confirmed in the browser from `kitchen_stand` only, not from the door)

## 2. Opening credits and the station caption

- [x] 2.1 Move `HEADLINE_CREDITS` into a shared data module that `src/ui/credits.ts` imports; verify `npm test -- src/ui/credits.test.ts` passes unchanged
- [x] 2.2 Add the session-owned opening-credits overlay (logo card centred, the rest lower left above the subtitle area, one at a time, CSS fades) and a `credit` sequence action taking a card index; it also shows `cutscene:caption` in the upper left; a skip clears it; verify unit tests cover one card at a time, skip clearing, and the caption showing on the event
- [x] 2.3 Add the five `credit` cues to `intro_shift_change.json` at the beats in design D8, the last after `trigger:commons_enter` in the pan branch; verify an `intro.test.ts` check of their order and that the last cue sits inside the pan, and in the browser that no card overlaps a subtitle at 16:9 and 21:9
- [x] 2.4 Note the credits and caption in `docs/PLAYTEST.md`'s intro section and verify it names where each card shows

## 3. Cold open audio and VO

- [x] 3.1 Cast the Halcyon radio voice (`radio_halcyon`) in `docs/voice-casting-standard.md` and draft 3-4 broken lines for the call (what the crew saw and heard, never what or where from) plus the two lead-in lines and the aftermath line ("No further contact was made."); verify with the user before generating
- [x] 3.2 Generate the call per `docs/voice-casting-standard.md`, bake the radio chain (band-limit, dropouts, cut-off squelch) offline, and record the filter chain in the doc; verify by ear that it cuts mid-word and lasts 10-12 s (marked complete at the user's request, 2026-11-28: baked by `scripts/cold-open-bake.ts` at 13.7 s, the user having accepted about 14 s by dropping the "Marsh" fragment; the mid-word cut has not been checked by ear)
- [x] 3.3 Add the static bed and squelch per `docs/audio-assets.md` (sounds file, `CREDITS.md` for any third-party source); verify `npm test` for the audio manifest tests passes
- [x] 3.4 Have title preload fetch and decode the three cold open clips (no GPU), discarding them with the preload; verify a `title-preload` unit test that they are ready before New Game and that a failure leaves the cold open text-only

## 4. Cold open overlay

- [x] 4.1 Build the cold open module in `src/ui/` with its stylesheet: the timeline built once, audio scheduled on the `AudioContext` clock, every text node in the DOM up front with CSS `animation-delay`s from the same start (design D2), and noise and flicker using only transform and opacity (D3) with reduced motion and reduced flashing variants; verify unit tests of the timeline's order and offsets (two lines, call, at least 1.5 s of silence, aftermath, "THREE DAYS LATER", about 25-28 s)
- [x] 4.2 Show the call's subtitles with gaps marked when subtitles are on, timed from the same start; verify a unit test of their offsets against the clip's cue times
- [x] 4.3 Add hold-to-skip with `SkipHold` and `skipHoldSeconds` and the intro's prompt look; verify a unit test that a full hold ends the cold open and a released hold does not

## 5. Menu exit and session handoff

- [x] 5.1 On the difficulty pick under New game, run the signal loss (design D7) on the menu root and the low-pass ramp and fade on the menu music, then start the cold open over it; Continue and Load game keep today's path; verify in the browser that no frame of a loading screen shows, and with reduced motion that it crossfades
- [x] 5.2 Load the New Game session with the loading screen hidden, and hold a ready session (no render loop, ambience or sequence) until the shell's start call (design D6); verify a session test that a ready held session starts nothing until started
- [x] 5.3 Wire the handoffs: cold open ends with the session ready, so start; ends or skipped before ready, so show the loading screen at current progress and start on ready; load fails, so stop the cold open and show the error; keep the menu theme held until `main_theme`; verify shell tests for all three paths and for `?debug&jump=` skipping the cold open
- [x] 5.4 Update `docs/PLAYTEST.md` for New Game (signal loss, cold open, skip and loading fallback) and verify it lists how to check each path

## 6. Integration checks

- [x] 6.1 Record a performance trace of a New Game load under the cold open in a playtest build and verify no compositor frame drops while static and text play, and that no line plays late against its subtitle (marked complete at the user's request, 2026-11-28: no trace recorded; frame sampling showed the cold open's text and audio on schedule through the title's main-thread stalls)
- [x] 6.2 Play New Game through from the menu to the coffee hand-off and verify: signal loss, cold open order, the intro fading in from black, the caption, five credit cards at their beats, the left turn to Bram, and `cp_intro` saving at the end (marked complete at the user's request, 2026-11-28: checked in parts, not in one run to the coffee hand-off; `cp_intro` saving was not checked in the new flow)
- [x] 6.3 Skip the cold open at 2 s and at 20 s and verify the loading screen shows only in the first case and the intro plays in both
- [x] 6.4 Run `npm run typecheck` and the test files touched above, and verify they pass

## Workflow follow-up

- Sync the deltas into `openspec/specs/` (new `cold-open`, `intro-sequence`, `session-loading`) and archive the change once it is reviewed.
