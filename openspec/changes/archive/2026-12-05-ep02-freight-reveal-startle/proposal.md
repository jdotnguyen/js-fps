# Proposal

## Why

In Freight Storage's cabin reveal (Cutscene 2), the shutters roll up on the Stalker a metre from Josh and he just stares:
nothing in him reacts. After it leaves, the Station PA's partial-capacity line plays before Josh speaks. His pointer to
the second console then lands about 10–11 s after he can move, too late to steer the player toward the grille.

## What Changes

- When the shutters finish rolling up, Josh jumps: his view jolts back without turning his aim, and he says a short,
  stifled startled line. That line is new VO in his voice (Iapetus, `docs/voice-casting-standard.md`).
- The Station PA's partial-capacity announcement (`pa_freight_partial`) is removed from the reveal, and its clip is
  retired. Once Josh can move, he says "...It didn't see me." and then his line about the second console straight away.
- Unchanged: the PA's denial at the locked grille (`pa_freight_denied`), the PA's power-failure line at the blackout,
  the reveal's sounds and timing up to the hoist, and all Stalker audio (including `ep02-breach-hide-polish` group 5).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `freight-storage`: the power restore no longer has a PA announcement. Cutscene 2 adds Josh's startle when the shutters
  are fully up, and his lines come right after he is freed.

## Impact

- `src/world/setpieces/freightStorage.ts` (a beat when the shutters are fully up), `src/data/episodes/ep02/sequences/freight_storage.json`
  and `dialogue/freight_storage.json` (new line, PA line removed, waits tightened).
- The player view: a startle jolt that reuses the hit-flinch springs, without damage (`src/actors/hitFlinch.ts`,
  `src/actors/player.ts`, wired in `src/app/session.ts`).
- VO: new `public/assets/vo/freight_josh_startle_01.mp3`, `scripts/vo-takes.json`, Josh's row in
  `docs/voice-casting-standard.md`. `public/assets/vo/pa_freight_partial.mp3` is deleted.
- Tests: `src/world/setpieces/freight/freightStorage.test.ts` (reveal order), and the flinch tests.
