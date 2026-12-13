# Proposal: Episode 3 Playable Main Stairwell & Vertical Chase

## Why

Episode 3's opening (`ep03-opening-and-cold-open`) leaves Dr. Tomas Okafor and August Giles on Deck 1 of the canonical 8-deck, `12 m x 12 m` open metal-grate switchback Main Stairwell just as the Vault A Stalker slams the sealed armored concourse door down to 80% integrity. To bridge directly from that cut into live first-person play (as Okafor, with Giles as AI squadmate), Episode 3 needs its playable Main Stairwell level slice and its signature vertical chase set piece: the false-relief door hold, the vertiginous climb up 8 open-grate decks, the Stalker breaching below and smashing Rapier-physics power appliances deck by deck to plunge lower floors into darkness, and the upper open-grate flight collapse before the Conservatory bulkhead.

## What Changes

- **Playable Episode 3 Stairwell Level (`src/data/episodes/ep03/levels/stairwell/`):**
  - Mounts the exact shared canonical 8-deck, `12 m x 12 m` open metal-grate side-by-side switchback tower (`src/world/stairwellTower.ts`), with walkable player/NPC stair and landing collision across all 16 open-grate flights, always-closed `LIFT 01` shaft doors, Deck 1's armored concourse door and wall surveillance terminal, and the Deck 9 Conservatory entry bulkhead at `y = 32 m`.
  - Connects all 8 decks' angled down-and-across sconces into Thalassa's pooled lighting + `ShadowAtlas` (so on High every lit deck casts crisp open-grate shadows while shut-off lower decks drop genuinely dark).
- **Beat 2 — Surveillance Tease & False Relief:**
  - Seamless playable handoff as Dr. Tomas Okafor (`playerBody: "doctor"`) with August Giles as live squadmate climbing from Deck 1.
  - On Deck 1–2, the armored concourse door takes heavy unseen impacts with zero visual breach, granting a brief false sense of safety before a quick vertical tilt-up / fade-to-black time-skip moves Okafor and Giles partway up the 8-deck climb (Deck 4–5).
- **Beat 3 — Rapier Power-Appliance Destruction, Floor-by-Floor Blackout & Grate Collapse (`src/world/setpieces/stairwellChase.ts`):**
  - The Stalker bursts through below (`BodyPusher` kinematic capsule so its chase path never snags) and races up the switchback grating underneath Okafor and Giles's boots.
  - Rounding each deck's hairpin turn, the Stalker smashes that deck's mounted breaker cabinet or transformer box: `PhysicsProps.release` detaches its doors, housing, and coils as live Rapier dynamic (`loose: true`) bodies that burst through the inner rail and plummet down the `7 m x 9 m` open shaft with `ImpactAudio` metal clangs, spark arcs, and a clean scripted `planTip` fallback when `?physics=off`.
  - Each smashed appliance trips that deck's angled down-and-across lighting circuit (`flicker -> arc pop -> off`), raising pitch blackness up the shaft floor by floor right underneath the open metal grates so Okafor and Giles mostly hear its raging roars and pounding metal grates closing in.
  - Because neither Okafor nor Giles knows the Stalker is blind, their panicked yells draw it straight up the flights until it lunges onto the damaged top open-grate flight (Deck 8 -> Deck 9), which shears loose and plunges it back into the dark abyss.
- **Episode 3 Card Art Shot (`artShot`):**
  - Captures Episode 3's canonical `public/assets/episodes/ep03/card.webp` from the playable Deck 1 bottom-looking-up shot of the 8-deck open-grate shaft (`scripts/capture-episode-art.mjs`).

## Capabilities

### New Capabilities
- `stairwell-chase`: Playable 8-deck open-grate switchback stairwell traversal, per-deck angled down-and-across `ShadowAtlas` lighting circuits, Rapier-driven power-appliance destruction with `?physics=off` fallback, floor-by-floor blackout cascade, and upper grate flight collapse set piece.

### Modified Capabilities
- None (strictly isolated to `src/data/episodes/ep03/`, `src/world/stairwellTower.ts`, and a new `src/world/setpieces/stairwellChase.ts` set piece; zero edits to `ep01`, `ep02`, or `src/world/level.ts` room-specific logic).

## Impact

- **Files touched (when applied):**
  - `src/world/stairwellTower.ts` (extend with walkable collision box builder + `ShadowAtlas`-ready light slot export + collapsible top flight handle + separable appliance release handles).
  - `src/world/setpieces/stairwellChase.ts` + registration in `src/world/setpieces/index.ts`.
  - `src/data/episodes/ep03/levels/stairwell/` (`level.json`, `doors.json`, `rooms/S01.json`, `rooms/S02_vestibule.json`).
  - `src/data/episodes/ep03/sequences/stairwell_chase.json` and `src/data/episodes/ep03/dialogue/stairwell_chase.json` (chase barks for Giles & Okafor on pinned models).
  - `src/data/episodes/ep03/episode.json` (`artShot` pointing up the 8-deck playable stairwell once captured; keeps `comingSoon` until the rest of Episode 3's Conservatory/Skybridge/Relay spine lands, or playable debug jump).
- **Lean Testing Alignment:** Unit tests guard only clearance/step-height bounds, collision continuity across all 16 flights, per-deck circuit isolation, Rapier-on/off fallback parity, checkpoint restore, and disposal; visual look, grate shadows, chase pacing, and audio are verified via browser playtest jumps.
