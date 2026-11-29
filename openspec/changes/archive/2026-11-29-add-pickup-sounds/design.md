# Design

## Context

See proposal.md - Why. `Supplies.collect()` (`src/game/supplies.ts`) already emits `pickup:taken { id, kind, amount, dropped }` only when a supply is really taken; a refused pickup returns before it, and restoring taken supplies from save flags removes them without emitting. `kind` is `ammo_pistol`, `ammo_shotgun`, `medkit` or `weapon_shotgun`. The event's listeners today are the toast, the low-ammo bark reset (`src/game/guidance.ts`) and the HUD wake.

Two engine facts constrain playback: `AudioEngine.play` throws for a name with no decoded buffer, and recorded samples outside the priority set (`isPrioritySample` in `src/audio/engine.ts`) decode in the background after the session starts.

## Goals / Non-Goals

**Goals:** a sound per supply kind, wired through the existing event, with no change to pickup logic.

**Non-Goals:**
- Sounds for the shotgun weapon pickup or key items (`item:given`).
- Procedural fallbacks (spec `audio-assets`: Procedural sound is fallback-only).
- A positional or looping sound that marks supplies lying in the world.
- Changing the toast or HUD feedback.

## Decisions

### D1: A listener module, not a call inside `Supplies`
New `src/audio/pickupSounds.ts` exports the kind-to-sound table and a function that subscribes it to `pickup:taken`; `session.ts` calls it once beside the weapon sound listeners. The table is typed `Record<SupplyKind, SoundName | null>`, so a new supply kind fails `npm run typecheck` until someone decides its sound; `weapon_shotgun` is `null`. The listener checks `audio.hasSound(name)` before playing, which covers the loading and missing-file cases.

Rejected: playing from `Supplies` (it is game logic with no audio dependency, and its tests would need an audio stub) and inline listeners in `session.ts` (not testable, and the file is large and often edited by other work).

### D2: Names and files
| Kind | Name | Takes |
|---|---|---|
| `ammo_pistol` | `pickupPistolAmmo` | 3 |
| `ammo_shotgun` | `pickupShells` | 3 |
| `medkit` | `pickupMedkit` | 2 |

Registered as samples in `src/audio/sounds/player.ts` (the player's own sounds). Files go in `public/assets/audio/pickups/`. `isPrioritySample` also matches `pickup`, so the small clips are decoded before play starts.

### D3: ElevenLabs, through a script of its own
`scripts/pickups-generate.ts` (`npm run pickups:generate`) follows `doors-generate.ts`: a prompt manifest, leading silence trimmed so the sound lands on the pickup, made mono, and levelled so each clip's loudest 50 ms sits at -12 dB RMS through a -1.5 dB peak limiter. A -6 dB peak normalize, the first version, was much too quiet in play: the takes are mostly one sharp hit. `--relevel` redoes the levelling without generating new takes. ElevenLabs satisfies both the `audio-assets` spec and `docs/audio-assets.md`, whose CC0-first order is a preference this change does not follow: the three sounds need matched, short takes.

Rejected: adding entries to the gore or ambience manifests, which would put the files in an unrelated folder.

Prompts ask for a single short action under about 0.6 s, dry, no music, voice or electronic chime. The two ammo prompts describe a handful or box being scooped up, so they do not read as a casing landing or a shell being loaded.

### D4: Playback
`sfx` bus, no `position` (so no panning or occlusion), gain 1 (0.7 at first, raised after listening), reverb send 0.1, playback rate random within 0.96-1.04. The engine picks the take at random; with the pitch jitter that is enough variation, so no no-repeat bookkeeping.

## Risks / Trade-offs

- [A pickup sounds like a casing landing or a shell insert] -> Prompt for a grab, and compare in play beside those sounds before keeping a take.
- [Lost under gunfire, or too loud in a quiet room] -> Tune gain in play, in both a quiet room and a fight.
- [Generated takes miss the brief] -> Regenerate single ids with `--force` and an edited prompt.
- [`session.ts` and `CREDITS.md` hold uncommitted work from other changes] -> Keep edits to the hookup and the credit rows, and commit only this change's hunks.
