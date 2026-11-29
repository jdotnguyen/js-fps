# Proposal

## Why

A new game goes from the title menu to a loading screen and then straight into the shift-change intro, so the first thing
the player sees is a progress bar and the first thing they feel is a pleasant morning. Nothing tells them this is a horror
game until much later, the intro credits no one, and the station caption the intro emits (`cutscene:caption`) has no
listener, so it never shows. A short cold open, with a distress call from the Halcyon three days before it docks, sets the
dread first, makes the docking ominous in hindsight, and takes the place of the loading screen at no cost to load time
(a New Game load is under 10 s).

## What Changes

- **New game leaves the menu by signal loss.** Choosing a difficulty under New game makes the title menu jitter, pick up
  static and tear into noise while the menu music is crushed under a low-pass filter. That static is the first frame of
  the cold open. Continue and Load game are unchanged.
- **A cold open plays while the session loads.** On black, over radio static: two short lines of text (where we are, an
  unscheduled contact on an open channel), then a distressed radio call from the Halcyon's crew, about 14 s, broken
  by static and cut off mid-word, a silence, at most one flat line of aftermath text (default "No further contact was
  made."), then "THREE DAYS LATER", and then the intro fades in on the dock. About 25-28 s in all. It is DOM, CSS and Web
  Audio only, timed up front on the audio clock and CSS delays so the load's main-thread stalls cannot hitch it. Its
  audio is decoded on the title screen. The call says what the crew saw, not what it is: the bloom's origin is not settled.
- **The session loads underneath and waits.** It draws nothing and plays nothing until the cold open hands off. If the
  player holds to skip, or the load is still running when the cold open ends, the loading screen shows until the session
  is ready, then the intro starts. The cold open plays only on New Game, once per new game.
- **Opening credits across the intro.** The headline credits (the THALASSA logo, then direction, story, engine, music) fade
  in and out one at a time in a lower corner, spaced across the dock shot, the arrivals and the walk, clear of the
  subtitles. The last one shows during the Commons entrance pan. Skipping the intro removes them.
- **The station caption shows.** "Thalassa Deep Research Station / Docking Ring - 06:40 - Shift change" now appears as the
  dock fades in, as the intro spec already requires.
- **The view turns back left to Bram.** After the Commons pan sweeps right across the crew, the view turns back left to
  Bram, never on round to the right in a full turn.
- One new radio voice (the Halcyon's crew) is cast per `docs/voice-casting-standard.md`.

## Capabilities

### New Capabilities

- `cold-open`: the New Game opening before the intro: the signal-loss menu exit, the text and distress call on black,
  the "three days later" card, how it runs while the session loads, skipping, the loading-screen fallback and the handoff
  into the intro.

### Modified Capabilities

- `intro-sequence`: the intro starts after the cold open on a new game; opening credits play across it, ending on the
  Commons pan; the entrance pan turns back left to Bram.
- `session-loading`: on New Game the cold open stands in for the loading screen, which shows only when the session is not
  ready when the cold open ends or is skipped; the handoff into the intro comes from the cold open.

## Impact

- Code: `src/app/shell.ts` (New Game flow, menu exit, menu music), `src/app/session.ts` (hold the ready session until
  handoff), `src/ui/loadingScreen.ts`, a new cold open UI module and stylesheet in `src/ui/`, `src/ui/credits.ts` (share
  the headline credits), the caption listener, `src/script/` if `playerFrame` gains a turn direction.
- Data: `src/data/sequences/intro_shift_change.json` (credit cues, Bram turn).
- Audio and VO: a radio static bed, the distress call lines and their radio processing; a new cast entry in
  `docs/voice-casting-standard.md`; `src/audio/sounds/` for the static and squelch.
- Title preload: decodes the cold open's audio.
