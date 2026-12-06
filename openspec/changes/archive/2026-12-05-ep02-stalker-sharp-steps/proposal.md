# Proposal

## Why

In play, the freight Stalker's steps read as a dull bass thump. The user auditioned alternatives (2026-12-05, scratch
renders through the hall's own reverb) and chose these outcomes:

- New contact-led and gritty step prompts were rejected.
- The shipped prowl set was rejected. Its first clip starts with high-pitched hiss (about 18 dB more energy above 1.5 kHz
  in its first 40 ms than the other clips), and that hiss spoils the walk.
- The shipped bound clips are liked, but they should sound sharper.
- The reveal hit stays as it is.
- Nothing of the Stalker should be muffled while Josh is in the same room as it.

## What Changes

- **Run (bound) steps:** the four shipped bound clips, each in three sharper treatments, make a pool of 12. The
  treatments are punch (the attack comes through before the body), tight (less 130 Hz boom, more 1.6 kHz bite, over by
  0.4 s), and both together. The plain originals are no longer played.
- **Walk (prowl) steps:** the same bound clips, about 6% slower and 3 dB softer, plain and with punch-tight. That makes a
  pool of 8, so the whole creature has one family of steps. The shipped prowl set is retired.
- **In the hall:** Stalker steps play with the room reverb and no echo copies, because the copies are low-passed, delayed
  and detuned and smear each thud. Outside the hall, the occlusion from `ep02-breach-hide-polish` group 5 is unchanged.
- The derivations become a reproducible step in the creature audio generator. The four bound originals are kept as
  source files outside the shipped assets.
- Unchanged: the reveal hit (`freightRevealHit`), the hand slams, the roar, the shriek, the swings and the idle layers.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `freight-storage`: the Stalker audio requirement. Its steps become one sharp-attack family with no onset hiss, and
  steps heard in the same room are never muffled or echo-smeared.

## Impact

- `public/assets/audio/creatures/stalker-step-{prowl,bound}-concrete-*.mp3`: the 8 shipped files are replaced by 20
  derived files.
- `src/audio/sounds/creatures.ts` (file lists), `scripts/creatures-generate.ts` (the derive step), and
  `src/audio/creatureLoudness.json` (regenerated).
- `src/world/setpieces/freight/freightCue.ts` (no echo copies for steps), with its test.
- `src/audio/stalkerAudio.test.ts` (loudness range), and `CREDITS.md` (the steps row).
- This change modifies the requirement that `ep02-breach-hide-polish` also modifies. That change must be archived first,
  and this delta is written against its version.
