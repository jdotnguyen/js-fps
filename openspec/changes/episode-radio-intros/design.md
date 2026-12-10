# Design

## Context

See `proposal.md` for why. What shapes the approach:

- A cold open is data: `coldOpen.json` (text) and `coldOpenCall.json` (cues written by `scripts/cold-open-bake.ts`), played
  by `src/ui/coldOpen.ts` and started by `src/app/coldOpenRun.ts`. Neither needs a session; only `coordinator.ts` ties it
  to a load.
- The list is built from the manifests alone (`src/app/episodes.ts`). A Coming soon episode may already carry `coldOpen`.
- `Menu.hide()` empties the screen stack, so the menu cannot come back where it was.
- The calls' names come from one `caller` per episode, put in front of every subtitle by CSS.
- `gapDays` must be at least 1, `cardGapDays` reads only "... LATER", and a test requires each gap to exceed the last.

## Goals / Non-Goals

**Goals:**
- Adding an episode's call stays data plus a bake entry, with no menu code.
- Episode 6's trick is made from one recording, so the two lines are the same voice and the same take.

**Non-Goals:**
- Levels, sequences or gameplay for Episodes 4-6.
- Locking Episode 6's call behind finishing Episode 5. It gives away Okafor's fate, so it must be locked before a public
  release. It stays open while the episodes are being built; the roadmap records this (task 6.2).
- Jay's recorded "Two stations before this one." (`wing_jay_archives`), which should say three. Separate fix.

## Decisions

### D1. The scripts

Agreed with the user on 2026-12-09. Each call teaches one fact: it answers (1), it is warm (2), TAG comes for it and not
you (3), it listens (4), it talks (5), it talks as someone you love (6). None says what it is (writing rule 5).

**Episode 4, "Upper Deck".** Lead: `TAG STATION ANVIL · CREW QUARTERS` / `EMERGENCY CHANNEL · SIGNAL LEVEL: VERY LOW`

| Caption | Line | Delivery |
|---|---|---|
| Anvil | This is Anvil. Keep your voice down. It can't see us. It listens. | whispered |
| TAG | Anvil, your signal is faint. A louder transmission is requested. | calm, procedural |
| Anvil | Turn your radio down. There's nineteen of us in here. Nobody's made a sound in two days. | whispered, urgent |
| Anvil | ...It stopped walking. | barely voiced, after a silence |
| TAG | Anvil. A louder transmission is— | far too loud, cut dead |

Aftermath: `SITE ANVIL: CLOSED · LIVE RECOVERY: 1 · CREW: NOT RECOVERED`. Card: `TWO YEARS LATER` (730 days).

**Episode 5, "South Line".** Lead: `TAG STATION KESSLER DEEP · SEABED SURVEY` / `HYDROPHONE CHANNEL · ROUTINE REPORT`

| Caption | Line | Delivery |
|---|---|---|
| Kessler | Topside, Kessler. That knocking under the floor? We knocked back. Three times. | cheerful, curious |
| Topside | And? | quiet, interested |
| Kessler | It knocked four. | pleased, a little thrown |
| Kessler | Now it's on the hydrophone. It's... that's my voice. | the smile going |
| *caption* | [ his own voice, from deep water ] | "We knocked back. Three times.", replayed from line 1 |
| Topside | Keep it talking. | quiet, pleased |
| Kessler | It just said my na— | cut mid-word |

Aftermath: `SITE KESSLER DEEP: SEALED · REPLACEMENT SITE: APPROVED`. Card: `SIX YEARS LATER` (2190 days).

**Episode 6, "Halcyon".** Lead: `HALCYON HOME PORT · HARBOUR CONTROL, NIGHT WATCH` /
`03:12 — UNSCHEDULED CONTACT · OPEN CHANNEL · HALCYON` (the second line is Episode 1's, word for word)

| Caption | Line | Delivery |
|---|---|---|
| Halcyon | Harbour Control, this is Halcyon. Dr. Tomas Okafor. Requesting permission to dock. | Okafor's voice, warm, calm |
| Harbour | Copy, Halcyon. How many aboard? | friendly, half awake |
| Halcyon | Four. All healthy. | Okafor's voice, the same warmth |
| Heins | Three. There's three of us. Tomas closed the hatch behind us. From the outside. | whispered, close |
| *caption* | [ four knocks on the hull ] | |
| Harbour | Halcyon, you're breaking up. Say again? | |
| Heins | Don't let us dock. | slow, clear, pleading |
| *dropout* | | |
| Halcyon | Let us dock. | the same take with "Don't" cut off |
| Harbour | Copy, Halcyon. Berth two. Welcome home. | kind |

Aftermath: `HALCYON: DOCKED 03:41 · MET BY: N. COUSINEAU · ABOARD: 4`. Card: `ONE DAY EARLIER`.

- Everything the creature says is captioned "Halcyon", the name of Episode 1's caller. That is the tell for a player
  reading subtitles, so it must never be captioned as Okafor or Heins.
- Three aboard and it says four, as Kessler knocked three times and it knocked four.
- The harbour is a public port on the mainland, the Halcyon's home port, in a city that is never named. It is not Tokyo,
  which is TAG's headquarters. The operator knows nothing.
- Nick is named only in the log. A detective who suspects TAG would question the call.

### D2. Dates
Day 0 is 14 March. Episode 1's call is 11 March 03:12; contact "resumes" at 03:19, she surfaces, and comes down on the new
date with Ruiz and Sung. Episode 6's call is 16 March 03:12 and the episode starts early on the 15th. The date is not shown:
the player should assume an older call until the card. Anvil at two years falls in the ledger's YR 2; one year would be YR 3.

### D3. A forward call is a negative gap
`gapDays` may be negative, never 0. `cardGapDays` also reads "... EARLIER" and returns a negative number, so the existing
check that card and gap agree covers it. The ladder rule becomes: every gap exceeds the one before, except that the last
episode's may be negative. *Alternative:* a separate `forward` flag, rejected because it could disagree with the card.

### D4. Names belong to cues
A bake fragment may name a `caller`; the bake writes it into the cue; a cue without one uses `coldOpen.json`'s `caller`. The
overlay sets the CSS name on each subtitle instead of on the container. Episode 1 is unchanged. Episode 2's first line
becomes "Dive Control" and its others "Diver"; Episode 3's second becomes "TAG".

Episodes 2 and 3 must not be re-encoded for this. The bake gets `--cues`, which measures the pieces and rewrites the JSON
but leaves the shipped clip alone, and fails if the new length differs from the clip's by more than 20 ms.

### D5. What the bake needs
- **A replay** is a fragment with the same `take`. Episode 6's "Let us dock." is `cold_home_heins_02` from just after
  "Don't"; Episode 5's is the end of `cold_kessler_01`. A test is not useful here; the ear check is (task 4.4).
- **`water`** on a fragment: a low-pass and a short echo before the radio chain.
- **`gainDb`** on a fragment, for TAG's blast in Episode 4 and the whispers. The final loudness pass evens out the whole
  call, so the contrast is set here and checked by ear.
- **`sfx`**: files at set times over a fixed length, with a caption, and none of `breach`'s stutter. The knocks are the
  existing `oneshot-metal-knock-1/2.mp3`: four, evenly spaced.

Episode 6 ends on a finished, kind line. The cut stays hard, with the squelch, as in the others.

### D6. Voices
New, all `gemini-3.8-flash-tts`, as the other radio extras: `anvil_caller` (Autonoe, a woman, 40s), `kessler_survey` (Puck, a
man, 20s), `harbour_control` (Schedar, a man, 50s). Every Gemini voice is already used once, so these share with small
parts; swap one if an audition sounds like its other owner.

Existing speakers keep their pinned voice and model: Okafor `medic`, Heins `chief`, Topside `topside`. TAG's operator at
Anvil is `meridian_recovery`, the same woman as Episode 3's, two years earlier.

Topside's line is masked by `scripts/topside-voice-bake.ts`, which today points only Episode 1's chapter at its clips. It
must point each line's own file.

Takes are ordinary dialogue lines in each episode's `dialogue/cold_open.json`: `cold_anvil_01-05`, `cold_kessler_01-04` and
`cold_kessler_topside_01-02`, `cold_home_*`. The two replays have no line of their own.

### D7. Playing a call from the menu
`Menu` gains a suspend and resume: suspend hides the panel and keeps the stack; resume draws it again. While suspended it is
not `visible`, so keys and gamepad do not reach it.

```
list --choose--> signal loss --> call --> card --> [list, Coming soon screen]
                     ^                                   |        |
                     +------------- Replay --------------+        +-- Back --> list
```

The shell starts `runColdOpen` as New Game does, with the menu's suspend in place of its hide, and with no coordinator and
no session. When it ends or is skipped: stop the run (which lets the menu music back in), restart the backdrop, put the
Coming soon screen on the stack if it is not already there, resume. One call at a time; a second request is ignored.

The Coming soon screen gets a `playCall` only when the episode has a cold open; without one it shows as now. Reached from
Continue or Load on an end-of-episode save, it does not play by itself: the button then reads **Play transmission**.

The clip is fetched when asked for. A clip that fails leaves the text on silence, as on New Game.

*Alternative:* a button on the Coming soon screen only. Rejected: the user asked for the entries to lead to the calls.

### D8. Card art
`artShot`s in levels that exist: Episode 4, the shut Upper Deck door `D_R15a_R15c` (`slice01`, R15a); Episode 5, the south
track tunnel (`research_wing`, W12); Episode 6, the Halcyon at her berth through `dock_window` (`slice01`, R01), framed
differently from Episode 1's card, which is also the dock. If the sub is not there after the intro, use the docking clamps
and the empty window. All three show under static while Coming soon.

Six cards are taller than the panel, which already scrolls; moving focus must bring the focused card into view.

## Risks / Trade-offs

- [The "t" of "Don't" runs into "let", so the cut leaves a click or a "t"] → Record several slow takes, choose by ear, and
  add a 5-10 ms fade at the cut. If none works, ask for "Don't... let us dock" with a pause and tighten it in the bake.
- [A whisper is lost under the radio chain] → Set its gain before the chain and check each call on laptop speakers.
- [Gemini's daily quota ends mid-way] → One episode per task; unrecorded lines can wait.
- [The bake rewrites Episodes 2 and 3's clips] → `--cues` (D4).
- [The docs are being edited in another session] → `docs/episode-roadmap.md` and `docs/PLAYTEST.md` had uncommitted changes
  on 2026-12-09. Edit only the sections named in the tasks and commit only those hunks.
- [Later episodes contradict the calls] → The commitments go into `docs/characters.md` and the roadmap (task 6.2).

### D9. Pacing and the build budget (2026-12-10, after the user listened)
The calls were slowed and their silences lengthened by ear, so D1's lengths no longer hold:
- **Episode 4** is unchanged (20.9 s, `linear` final gain so the blast stays about +8 LU over the whispers).
- **Episode 5** runs at 80% speed (`stretch: 0.8`, the whole joined call, as Episode 2's) and Topside is slow to answer: 1.25 s of
  silence before "And?" and 2.5 s before "Keep it talking." It is 21 s.
- **Episode 6** runs at 80% speed too, with about a second of silence between callers (before each reply, and after the cut
  "Let us dock."). It is 35.3 s, so the 26 s ceiling is dropped from the spec and task 4.3.
- A slicing slip in Episode 6's last line left "Berth two" out of the clip (one slice was silence, another began inside "two");
  the slices now follow the take's word edges. The word positions come from a silence scan of the take, since the clips carry no
  timings.
- Every manifest, `artShot` included, is bundled into the entry chunk, which is held to 250 kB (startup-bundle). The three new
  shots tipped it over, so the production build strips `artShot` from the manifests (`stripArtShotPlugin` in
  `vite.config.ts`); only `scripts/capture-episode-art.mjs` reads it, from disk. `artShot` also takes an optional
  `settle` (seconds), for a subject that arrives late (the Halcyon docking).
