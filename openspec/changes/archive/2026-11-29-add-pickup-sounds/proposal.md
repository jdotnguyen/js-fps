# Proposal

## Why

Collecting ammo or a medkit is silent: only a "Picked up" message and a HUD change report it, and both are easy to miss in a fight, where walking over an enemy drop collects it. A distinct sound per supply tells the player what they got without looking.

## What Changes

- Collecting pistol rounds, shotgun shells or a medkit plays a sound of its own, for placed supplies and enemy drops alike.
- The sounds are the player's own: not positional, on the SFX bus, slightly varied from one pickup to the next.
- Three new recorded sounds, generated with ElevenLabs by a new `pickups:generate` script, in several variants each.
- Unchanged: a supply that is left where it is (full health, weapon not carried) stays silent. The shotgun weapon pickup keeps only the pump of its draw, and key items stay silent.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `in-world-audio`: adds requirements for the sound of collecting a supply, when none plays, and how it is heard.

## Impact

- New `src/audio/pickupSounds.ts` (with its test), listening for the existing `pickup:taken` event; one hookup in `src/app/session.ts`.
- `src/audio/sounds/player.ts` gains three sample names. `src/audio/engine.ts` loads them with the first batch of gameplay samples.
- New `scripts/pickups-generate.ts`, an `npm` script, and files under `public/assets/audio/pickups/`.
- `docs/audio-assets.md` and `CREDITS.md` entries.
- No change to level data, saves, pickup amounts or pickup rules. No new dependency.
