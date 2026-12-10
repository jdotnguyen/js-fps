# Proposal

## Why

The stretch of Episode 3 from the top of the Main Stairwell, through The Conservatory, to the Skybridge airlock plays
every beat on paper but none of them on screen. Screenshots of the current build (2026-12-06) show:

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
- **Beat 2, Threshold:** `S02_vestibule` becomes a pressure lock between the cold shaft and the warm dome: warm air hisses
  in, condensation forms, and warm light shows under the door.
- **The dome rebuilt as one real circle, 5x the floor area:**
  - It is 60 m across (radius 30 m, about 2,830 m², against about 570 m² now) under a tall glass dome.
  - One large overhead "sun" grow light lights it brightly and warmly.
  - Clean surfaces throughout, with glass looking into the dark sea where exterior floodlights pick out moving fish.
  - A raised perimeter walkway with handrails all the way around; the player can jump over them to the forest floor.
  - A dense forest of trees and undergrowth, with room to walk between them, and benches scattered through it.
- **Beat 4, Sanctuary:** Giles leads Okafor along the walkway to his bench under calm music.
- **Beat 5, The Climb:** the Stalker climbs the hung `LIFT 01` shaft. A lift floor indicator in the dome lights deck by
  deck, with a bang at each. Giles hails the others on his radio and gets only static. The gaps between bangs shrink.
  At the top, the lift doors are pried open from inside.
- **Beat 6, Walk-Past:** a real cutscene in full light. A burst of static from Giles's radio makes the Stalker snap toward
  it, which shows it is blind.
- **Beat 7, Split and sound stealth:**
  - Giles crouches off on his own. He keeps his distance from the Stalker, uses cover, and whispers its status and hints.
    He cannot be caught.
  - Surfaces set how loud footsteps are: the metal walkway is loud, the soil is quiet.
  - Mist now also blinds: it covers walking, but the player sees only about 3-4 m while it runs.
  - The Stalker moves around obstacles on a nav path instead of walking through trees.
- **Beat 8, Machinery:** a real climate console, O2 manifold and irrigation valve, with their own sounds for the valve
  hiss, the purge and the tank explosion (no borrowed alarm or door-slam sounds).
- **Beat 9, Cool-down:** `B01_entry` becomes the airlock between the warm dome and the cold skybridge, with a checkpoint.
- **Rooms north of the dome move:** `B01_entry`, `B01_skybridge`, `H01_relay_gallery` and `H02_hale_booth` move 32 m
  north to clear the bigger dome. The relay climax constants move with them. Episode 3 is still `comingSoon`, so no save
  points at those positions.
- **Fix:** `?jump=conservatory` currently lands with the tank fire lit and the Stalker in view.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `conservatory`: the dome's size, shape, walkway, vegetation, light and ocean view; the lift-climb arrival; the
  walk-past framing; Giles's split-up stealth behaviour; footstep loudness by surface; blinding mist; nav-bound Stalker
  movement.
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
  - A new sequence, `src/data/episodes/ep03/sequences/conservatory_walkpast.json`.
- **Kit and world code:**
  - `src/world/kit/conservatory.ts`, rewritten as a 60 m dome.
  - A new `foliage_scatter` kit (instanced, with distance LOD).
  - `src/world/kit/fire.ts`: a dormant `lit: false` option.
  - A `soil` footstep surface.
  - Squad: a scripted `shadow` mode for Giles.
  - Level: runtime room-fog hooks.
  - Imported prop entries and possible new CC0 botanical and bench props (`docs/imported-props.md`, `CREDITS.md`).
  - `src/world/stairwellTower.ts`: the lift indicator and the doors at the top of the lift.
- **Set pieces and wiring:**
  - `src/world/setpieces/conservatoryEncounter.ts`: lift climb, walk-past, split stealth, mist.
  - `src/world/setpieces/stairwellChase.ts`: framing the collapse.
  - `src/world/setpieces/relayClimax.ts`: constants move north.
  - `src/app/conservatoryWiring.ts`, plus the squad wiring Giles needs.
- **Rendering:** the dome's key light, fog and mist ramp, foliage instancing and LOD, and the ocean view. All within
  the `render-lighting`, `volumetric-fog`, `exterior-ocean` and `runtime-memory` budgets.
- **Content:**
  - New Giles and Okafor lines in `src/data/episodes/ep03/dialogue/conservatory.json`, recorded on the speakers'
    pinned voices (`docs/voice-casting-standard.md`).
  - New sounds under `src/audio/sounds/` (`docs/audio-assets.md`): lift-shaft climb, valve hiss, purge, tank explosion,
    calm dome music.
- **Out of scope:**
  - The look of the skybridge tube (its particles, fish cutouts and floor strips). It is its own follow-up.
  - The relay climax beats themselves; only their positions move.
