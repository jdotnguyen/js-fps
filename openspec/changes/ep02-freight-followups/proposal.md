# Proposal

## Why

The 2026-12-05 Episode 2 playtest found five problems in Freight Storage:

- The objectives never say "open the gate".
- The blackout when the Stalker pulls Neil is near silent.
- The Stalker's idle bed is too loud, and its steps patter.
- After the Mezzanine, the marker points back at the door Josh came in by.
- The Stalker vanishes the moment Josh steps past the grille.

The silent blackout and the loudness slip came from assumptions nothing checks: a station-wide sound placed as a point at the ceiling, echo walls in the hall's old authored coordinates, and a loudness test that skips half the Stalker's sounds. This change also adds rules that catch them.

## What Changes

- **Objectives name each step.** "Freight Storage: open the freight gate" targets the grille. After the denial and blackout, "restore power at the Mezzanine" targets the first console. Once the hoist is parked, a separate "release the gate" targets the second console. Then "escape through the gate" follows.
- **Markers route through open passages.** The wayfinding route graph gains the open passages between rooms (layout `open` edges, such as the hall's gate opening), not only `doors.json` doors. After the Mezzanine the marker leads to the gate, not back to the entry door.
- **The spine door locks at the blackout.** `D_W2_freight`, between the spine and the freight corridor, locks when the power dies. The corridor's inner door `D_freight_entry` is left jammed open. The hall and the freight corridor become one hunting ground, and no route out leads back to the spine.
- **A loud shutdown at the blackout.** A new ElevenLabs sound plays when the lights die: a mechanical and electrical shutdown with a heavy relay slam, a dying whine and transformer thunk. It plays station-wide, not as a point at the ceiling.
- **The Stalker's sounds are reworked.**
  - Its wet idle bed is quieter.
  - Its steps are regenerated as heavy bass impacts, louder than now, with no claw tick or patter.
  - A separate claw-scrape layer plays now and then, not on every step.
  - The hand slam loses its tick.
- **The Stalker stays in the world after the escape.**
  - It is no longer put to sleep and hidden when Josh passes the grille. It comes for the closing grille and slams into the bars, seen from the vestibule, then goes back to its hunt.
  - It can follow a noise into the freight corridor.
  - Re-entering the corridor no longer teleports it home.
- **It never appears or teleports where Josh can see.**
  - If Josh is watching, it runs where it is going in plain sight.
  - If it is out of sight, it may take a dark route along the side of the hall and come into view from that flank.
  - Any reposition is allowed only at a point that is off-screen or unlit for Josh.
- **Rules against the same mistakes:**
  - A sound declared station-wide (`scope: 'station'`) is never played at a position.
  - Freight echo copies are placed from the hall's real walls in the level.
  - The Stalker loudness check covers every Stalker sound.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `freight-storage`:
  - The blackout's shutdown sound.
  - The Stalker's steps, scrape layer, idle loudness and the loudness check.
  - Objectives for each step.
  - The spine door locking and the inner door jammed open.
  - The Stalker charging the gate and staying in the world after the escape.
  - The Stalker never appearing in view.
  - Echoes from the hall's own walls.
- `hud-wayfinding`: markers route through open passages between rooms as well as doors.
- `audio-mix`: station-wide sounds are always heard at the player, never at a position.

## Impact

- **Data:**
  - `src/data/episodes/ep02/objectives.json` (new `obj_freight_gate`, `obj_freight_release`; retitled `obj_freight_power`).
  - `src/data/episodes/ep02/sequences/freight_storage.json` (objective steps, door states at the blackout).
  - `src/data/episodes/ep02/levels/research_wing/doors.json` only if a door's authored state must change.
- **Set piece:**
  - `src/world/setpieces/freightStorage.ts` (blackout sound, exit handling, echo placement, restore).
  - `src/world/setpieces/freight/freightHunter.ts` (gate charge, corridor reach, unseen-only repositioning, no dormant on exit).
  - `src/app/session.ts` (freight cue playback and echoes, around lines 1455–1480).
- **Wayfinding:** `src/ui/wayfinding.ts`, `src/ui/mapModel.ts` and `src/game/guidance.ts` (route graph edges from open layout edges).
- **Audio:**
  - `src/audio/sounds/power.ts` or `freight.ts` (new shutdown sound, `scope` field).
  - `src/audio/sounds/creatures.ts` or `freight.ts` (Stalker steps and scrape).
  - `src/audio/engine.ts` (station scope).
  - `scripts/creatures-generate.ts` (prompts, loudness manifest).
  - `src/audio/creatureLoudness.json`, `src/audio/stalkerAudio.test.ts`.
  - New mp3s under `public/assets/audio/`, plus `CREDITS.md` per `docs/audio-assets.md`.
- **Tests:** freight set-piece tests, `src/ui/wayfinding.route.test.ts`, `src/audio/stalkerAudio.test.ts`, and a new station-scope check.
