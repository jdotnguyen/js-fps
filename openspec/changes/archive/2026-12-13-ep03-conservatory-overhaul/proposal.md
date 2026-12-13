# Proposal

## Why

The stretch of Episode 3 from the top of the Main Stairwell, through The Conservatory, to the Skybridge airlock plays
every beat on paper but none of them on screen. Screenshots of the original build (2026-12-06) show:

- The Flight 8B collapse fires the moment Okafor reaches Deck 9. The player never sees it, and Deck 9 is black.
- The vestibule and airlock are bare one-cell rooms.
- The dome is a square 7x7 grid with a dome kit dropped on top. Its glass shows no ocean. Its walkway and edges are
  pitch dark, its ground is flat colour, and its trees read as sparse and dead.
- The Stalker appears in the dome after falling down the shaft, with no route there.
- The walk-past is a movement lock without camera work.
- During the stealth, the Stalker walks through trees, and mist hides the player completely.

Episode 3 is the next episode to ship. This is its emotional centrepiece: terror, then sanctuary, then dread. It needs
to land before the episode leaves `comingSoon`.

## What Changes

- **Beat 1, Last Flight:** once Okafor is on Deck 9, a short forced turn frames Flight 8B shearing and the Stalker dropping
  into the sparks. Ringing silence follows. A debug jump lands at the top of the stairwell.
- After the last flight, the pair enter `S02_vestibule`. Giles takes the gauges, the outer door seals and Okafor
  presses EQUALISE. The amber switch, mechanical valve, hiss and condensation make the change in pressure visible.
  The inner door opens onto the forest. The top checkpoint replays the lock and entry saves the completed crossing.
- Rebuild the 60 m dome with a raised perimeter walk, a wider southern terrace and a curving stone path to the benches.
  A blue service jacket on one armrest and the red LIFT 01 beacon give the player landmarks in the garden.
- The main grow light sends warm shadows across the floor. Three caged lamps hang together over the approach.
  Behind the canopy a steel gallery and trusses frame the cold sea, inspection beams and a school of fish.
- Giles leads Okafor to his bench under calm music. Record the lock, reveal and ocean views in the episode gallery,
  including A Garden in the Deep.
- **Beat 5, The Climb:** the Stalker climbs the hung `LIFT 01` shaft. A lift floor indicator in the dome lights deck by
  deck, with a bang at each. Giles hails the others on his radio and gets only static. The gaps between bangs shrink.
  At the top, the lift doors are pried open from inside.
- **Beat 6, Walk-Past:** a real cutscene in full light. A burst of static from Giles's radio makes the Stalker snap toward
  it, which shows it is blind.
- Giles hides and whispers during the hunt. The Stalker follows paths around obstacles, hears steps according to
  surface, gait and difficulty, warns, searches and returns to its current patrol. The blackout spec defines these rules.
- Cut the grow lights, reach the oxygen tank, open the valve and throw the breaker while the Stalker attacks the tank.
  The fire and emergency spotlights light the dark dome after the blast. The electrical box and irrigation valve
  offer optional distractions. Neither is a prerequisite for ignition.
- Cross `D_C01_B01` into the Skybridge airlock and save there. The Signals wing keeps its own progression.
- **Rooms north of the dome move:** `B01_entry`, `B01_skybridge`, `H01_relay_gallery` and `H02_hale_booth` move 32 m
  north to clear the bigger dome. The relay climax constants move with them. Episode 3 is still `comingSoon`, so no save
  points at those positions.
- Restore the correct phase, lights, objectives, door states and fire at each jump or checkpoint.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `conservatory` covers the pressure lock, dome, gallery art, shaft arrival and walk-past, then the sound hunt, blackout and tank escape.
- `stairwell-chase`: the Flight 8B collapse is framed for the player on Deck 9, and the top of the stairwell has a jump.
  The missing Purpose gets written. This delta only adds requirements, because `ep03-stairwell-overhaul` rewrites the
  chase's own requirements; the two can be archived in either order.
- `skybridge-relay`: the Conservatory-to-Relay path keeps its continuity with the dome 32 m longer, and `B01_entry` is
  the warm-to-cold airlock.

## Impact

- **Level data:**
  - `src/data/episodes/ep03/levels/stairwell/`: `level.json` (checkpoints), `doors.json`, and the rooms
    `S02_vestibule`, `C01_conservatory`, `B01_entry`, `B01_skybridge`, `H01_relay_gallery` and `H02_hale_booth`,
    plus a new room `C00_lift_lobby`.
  - The episode gallery in `src/data/episodes/ep03/conceptArt.json`.
  - A new sequence, `src/data/episodes/ep03/sequences/conservatory_walkpast.json`.
- **Kit and world code:**
  - `src/world/kit/conservatory.ts` and the crown, glass, light, shoal and garden builders.
  - `src/app/pressureLock.ts` and `src/world/kit/pressureLock.ts` for the two stations and interlocked doors.
  - A new `foliage_scatter` kit (instanced, with distance LOD).
  - `src/world/kit/fire.ts`: a dormant `lit: false` option.
  - A `soil` footstep surface.
  - Squad: a scripted `shadow` mode for Giles.
  - Level: runtime room-fog hooks.
  - Imported prop entries and possible new CC0 botanical and bench props (`docs/imported-props.md`, `CREDITS.md`).
  - `src/world/stairwellTower.ts`: the lift indicator and the doors at the top of the lift.
- **Set pieces and wiring:**
  - `src/world/setpieces/conservatoryEncounter.ts`: lift climb, walk-past, stealth and blackout.
  - `src/world/setpieces/stairwellChase.ts`: framing the collapse.
  - `src/world/setpieces/relayClimax.ts`: constants move north.
  - `src/app/conservatoryWiring.ts`, plus the squad wiring Giles needs.
- **Rendering:** the dome's key light, grow bank, glass, shafts and fog, foliage instancing and LOD, and the ocean view. All within
  the `render-lighting`, `volumetric-fog`, `exterior-ocean` and `runtime-memory` budgets.
- **Content:**
  - New Giles and Okafor lines in `src/data/episodes/ep03/dialogue/conservatory.json`, recorded on the speakers'
    pinned voices (`docs/voice-casting-standard.md`).
  - New sounds under `src/audio/sounds/` (`docs/audio-assets.md`): lift-shaft climb, valve hiss, breaker, tank explosion,
    calm dome music.
- **Out of scope:**
  - The look of the skybridge tube (its particles, fish cutouts and floor strips). It is its own follow-up.
  - The relay climax beats themselves; only their positions move.
