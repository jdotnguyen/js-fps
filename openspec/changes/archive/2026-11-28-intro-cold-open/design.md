# Design

## Context

See proposal.md for why. Facts that shape the approach:

- New game commits on the difficulty screen (`src/ui/menus/screens.ts` `newGameScreen` -> `difficultyScreen` ->
  `game.newGame`). The shell (`src/app/shell.ts`) then shows `LoadingScreen` and builds the session.
- A New Game load is under 10 s. Its stages run on the main thread in yielding slices, but some still block for a while:
  navmesh generation (0.62), texture upload (0.84-0.92) and the synchronous pass of the shader compile (0.93). Anything
  animated per frame from JavaScript would hitch during them.
- No session exists while the cold open plays, so it cannot be a sequence: sequences, `TitleCard` and the session's
  audio buses all belong to a session. The splash's audio unlock has already happened by the time the menu shows.
- `intro_shift_change` starts at `fade` 1 and fades in over 2.5 s with `main_theme`. It emits `cutscene:caption`, which
  has no listener.
- The Commons pan is three `playerFrame` steps: ease to `intro_pan_left`, sweep to `intro_pan_right`, ease to `npc:cook`.
  `lookFramed` (`src/actors/player.ts`) always turns the shorter way. From Jay's path, the turn to Bram after the sweep is
  127-178° to the left, close enough to 180° near `kitchen_stand` that the shorter way can flip to the right while he walks.
  This is worked out from the anchors and not yet confirmed in a browser.
- The headline credits already exist as `HEADLINE_CREDITS` in `src/ui/credits.ts`. Hold-to-skip exists (`SkipHold`,
  `skipHoldSeconds`).

## Goals / Non-Goals

**Goals:** a cold open that cannot hitch while the session loads, a ready session that waits invisibly, one source for the
headline credits, and a turn to Bram whose direction is set by the data.

**Non-Goals:** a cold open on Continue or Load game; changing the load itself; deciding the bloom's origin; any change to
the end credits.

## Decisions

### D1. The cold open is a shell overlay, not a sequence
The cold open is a module in `src/ui/` that the shell creates at New Game, above the loading screen, and disposes at
handoff. It is DOM, CSS and Web Audio only, with no renderer, and it is loaded with the menu chunk, because it has to start
before the session chunk arrives.
- Alternative: steps at the head of `intro_shift_change`. Rejected: the sequence only exists once the session is ready, so
  the cold open would play after the load instead of over it.

### D2. Timing is fixed up front: the audio clock leads and CSS follows
At start the cold open builds its timeline once. The static bed and the call are scheduled with `AudioContext` start
times. Every text node is in the DOM from the start, and its fade is a CSS `opacity` animation whose `animation-delay`
matches its offset in the timeline. Both start in the same frame. After that, nothing on the main thread drives the
picture, so a long task can delay a frame but not a cue. JavaScript wakes only at the end, at the handoff, or on a skip.
- Alternative: `setTimeout` or `requestAnimationFrame` cues. Rejected: a 300 ms navmesh slice would push a line off its
  audio.

### D3. Static and flicker use only transform and opacity
The noise is a small pre-rendered tile on an oversized layer, moved by `transform` in a `steps()` keyframe, plus an opacity
flicker. These are compositor properties, so they keep running through main-thread stalls. There is no canvas redraw, no
`background-position` animation and no filter animation. With reduced flashing, the flicker is off and the noise moves
slowly. With reduced motion, the noise layer holds still.

### D4. The radio sound is baked into the files
The call is recorded with the new radio voice, then band-limited, broken with dropouts and given its cut-off squelch
offline, in the same ffmpeg chain style the VO docs use. It ships as one clip, with a separate looped static bed and a
squelch. No live filter graph runs during the load.
- Alternative: a live band-pass and dropout gate in Web Audio. Rejected: it costs little, but a baked file sounds the
  same everywhere and is reviewed once.

### D5. Title preload decodes the cold open's audio
The three clips are small and need no GPU, so title preload fetches and decodes them. If they are not ready at New Game,
the cold open starts once they are, with the menu's signal loss (about 1.2 s) covering the wait. If they fail, the cold
open runs as text on silence.

### D6. The session loads silently and waits for a start signal
On New Game the shell starts the session load with the loading screen hidden. Progress is still tracked. When the session
reaches 100%, it does not start the render loop, ambience or the intro sequence. It waits for the shell's start call. The
shell calls it when the cold open hands off:
- **Cold open ends, session ready:** "THREE DAYS LATER" fades to black, then start. The intro's own fade from black
  follows, so the picture is never a hard cut.
- **Cold open ends or is skipped, session not ready:** the cold open fades out, and the loading screen appears at the
  current progress. On ready, it fades into the intro as it does today.
- **Load fails:** the cold open stops, and the existing load error shows.

The menu theme stays held from the signal loss until the intro's `main_theme`.

### D7. Signal loss is CSS on the menu root plus a low-pass on the menu music
On the difficulty pick, the menu root runs a keyframe of about 1.2 s: transform jitter, a few `clip-path` tear bands and an
opacity drop, while the cold open's static layer fades in on top. At the same time, the menu music runs through a
low-pass ramp (from about 8 kHz down to 300 Hz) and a fade. Reduced motion swaps the jitter and tears for a crossfade into
the static. Reduced flashing drops the flicker.

### D8. Opening credits are a sequence action reading the shared headline credits
A `credit` action shows `HEADLINE_CREDITS[index]` through a small overlay the session owns. The overlay fades it in, holds
it and fades it out, and only one card shows at a time. `HEADLINE_CREDITS` moves to a data module that both the overlay
and the end credits import, so the list is kept once. The logo card (index 0) shows centred over the dock shot. The
others show in the lower left, above the subtitle area. A skip clears the overlay. Cue points in `intro_shift_change`:

| Card | Beat |
|---|---|
| THALASSA logo | dock shot, after the station caption, while the sub approaches |
| Directed & created by | the airlock opens and Ruiz walks to the counter |
| Story, design & programming | the airlock cycles for the squad |
| Engine & rendering | Jay leaves the booth for the walk |
| Music & sound design | the Commons entrance pan |

The same overlay listens for `cutscene:caption` and shows the station caption in the upper left as the dock fades in.

### D9. `playerFrame` gets an explicit turn direction
`playerFrame` takes `turn: "left" | "right"`. While that framing eases, the yaw delta keeps that sign and is not wrapped
to the shorter way, until the view is within 10° of the target. The intro's ease to `npc:cook` uses `turn: "left"`.
- Alternative: an extra framing waypoint on the left between the pan and Bram. Rejected: the step from the waypoint to
  Bram is still decided by the shorter way, so it only moves the coin flip.
- The first task confirms the flip in a browser. If the cause turns out to be different, this decision is revisited
  before any code is written.

### D10. Skipping the cold open skips only the cold open
Hold-to-skip uses the existing `SkipHold` and the `skipHoldSeconds` setting, with the same prompt look as the intro's. A
skip goes to D6's handoff. The intro then plays, and it can be skipped on its own as before.

## Risks / Trade-offs

- [The GPU texture upload stalls the compositor too, not just the main thread] → The cold open draws almost nothing (text
  and one noise layer), and the upload lands during the text before the call. A performance trace of a New Game load with
  the cold open checks for dropped compositor frames.
- [A machine where the load takes longer than the cold open sees a loading screen after "THREE DAYS LATER"] → Accepted.
  The fallback is the same loading screen as today.
- [Subtitle timing drifts from the audio on a long stall] → Both are fixed against the same start time (D2), so a stall
  delays a frame, never one cue relative to the other.
- [The call over-explains the bloom before its origin is set] → The lines describe what the crew saw and heard, never
  where it came from or what it is.

## Open Questions

- The exact wording of the call and the cast voice. Drafted in the tasks, reviewed by ear. This changes no spec or task.
- Whether Continue and Load game later get a shorter signal loss. That can be a follow-up and does not affect this change.
