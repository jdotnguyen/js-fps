# Design

## Context

Each step sound fires on the gait's touchdown at the planted foot (`hybridGait.ts` → `render/fx/stalker.ts`
`onFootfall` → `freightHunter.ts` `onStep` → `freightStorage.ts`), so steps are already in sync with the model. Today's
clips (`scripts/creatures-generate.ts` groups 5–6) are ElevenLabs takes boosted 7–8 dB in the bass and low-passed at
1.8–2 kHz. Almost all of their energy is below 200 Hz.

In the hall, `freightCuePlays` (`freightCue.ts`) plays each Stalker cue dry, without occlusion, with a 0.86 reverb send,
followed by two echo copies. Those copies are low-passed at 2.4 kHz and 1.65 kHz, delayed 0.115 s and 0.235 s, and
pitched 1.5% and 3% down. Outside the hall, the cue is occluded and has no copies (`ep02-breach-hide-polish` D6).

The audition, 2026-12-05, was rendered offline through this chain using the game's own reverb impulse and Web Audio's
convolver normalisation. The renders were kept in the scratchpad `stalker-audition/`, with the scripts `sharpen.mjs`
and `chain.mjs`. The user approved every `listen3` render except the original run and the prowl set without its clip 1.
All `listen3` renders had no echo copies.

## Goals / Non-Goals

**Goals:** the sounds the user approved ship exactly as auditioned, they can be rebuilt by a script, and steps in the
hall are heard clean.

**Non-Goals:** No new generation, and no change to the reveal hit, the hand slams, the vocal sounds, the swings or the
idle layers. No change to the gait, the step timing, or the rule outside the hall.

## Decisions

### D1. Derive the shipped steps from the four bound originals

Move the four current `stalker-step-bound-concrete-{1..4}.mp3` into `scripts/creature-src/` as sources. They stop being
shipped, served or loaded. Then add a derive pass to `creatures-generate.ts` (`--derive`, with no API calls) that writes
the following files. The filter chains are the audition's, verbatim:

| Pool | Files | Chain |
|---|---|---|
| bound | `stalker-step-bound-punch-{1..4}` | `acompressor=threshold=-26dB:ratio=5:attack=16:release=90:makeup=5` |
| bound | `stalker-step-bound-tight-{1..4}` | `highpass=f=38,equalizer=f=130:t=q:w=1:g=-4,equalizer=f=1600:t=q:w=1.2:g=5,afade=t=out:st=0.26:d=0.14` |
| bound | `stalker-step-bound-sharp-{1..4}` | tight, then punch |
| prowl | `stalker-step-prowl-{1..4}` | plain, `asetrate=41454,aresample=44100` (×0.94), `volume=-3dB` |
| prowl | `stalker-step-prowl-sharp-{1..4}` | tight, then punch, then the same ×0.94 and −3 dB |

Each ends with `alimiter=limit=0.891`, as the audition's did, and is mono 44.1 kHz at 128 kbps. The pitch and level of a
walking step are baked into its file, not set per play, so a play needs no `rate` and the loudness manifest measures
what is heard. `stalkerStepProwlConcrete` and `stalkerStepBoundConcrete` keep their names and get the new lists, so the
picker and the gain table are untouched. The engine already picks a random variant for each play.

Alternative: apply the treatments at play time with Web Audio nodes. That was rejected, because it adds per-play nodes
and the test could no longer read the result from files.

### D2. The old prowl set is retired

The four `stalker-step-prowl-concrete-*` files are deleted, and so is their generator group (group 5). The bound group
(6) stays as the record of how the sources were made, but it is pointed at `scripts/creature-src/`, so a rerun never
overwrites shipped files.

### D3. Steps get no echo copies in the hall

`freightCuePlays` returns only the direct play for a Stalker step (`stalkerStep*`), with no echo copies, wherever the
listener is. Steps outside the hall already have none. This is the in-hall chain the user approved. The reverb send of
0.86 stays.

### D4. Levels

Run `creatures-generate.ts --loudness` after deriving. The `stalkerAudio.test.ts` range check (every sound within a set
range below the roar, and steps above the idle bed) must hold. If a pool falls out of range, adjust `STALKER_STEP_GAIN`,
not the files, so the files stay as auditioned.

### D5. A guard against onset hiss

Add a test that every shipped step file's energy above 1.5 kHz in its first 40 ms stays below a fixed ceiling. The
retired prowl clip 1 measured −24 dB, and the bound sources measure −32 to −43 dB. A ceiling of −28 dB, measured with
the same ffmpeg recipe, works only if the test can run ffmpeg. If the test runner has no ffmpeg, record the measurement
in the derive pass and fail the derive pass instead.

## Risks / Trade-offs

- [Proposed] The roar, shriek, swings and impacts keep their low-passed echo copies in the hall. The user asked for no
  muffling in the same room but auditioned only steps. Option: drop the copies' `cutoff` and detune for every cue in the
  hall. Ask before applying it.
- [Proposed] The hall's `atmosphere.reverb` is `large_hall`, which is not a preset. It falls back to `metal_corridor`
  (RT60 1.6 s), and the audition used that fallback. Switching to `metal_hall` would change every sound in the hall and
  needs its own listening pass. Out of scope here.
- Bound clip 3 has a mild onset (−31.7 dB above 1.5 kHz in its first 40 ms). It was in the approved renders, and the D5
  ceiling admits it.
