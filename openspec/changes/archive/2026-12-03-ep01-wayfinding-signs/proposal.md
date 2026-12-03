# Proposal

## Why

Episode 1 playtesting found three wayfinding gaps:

- **Object markers are easy to miss.** When an objective points at an object, its marker is a small HUD glyph a little above the object. The object itself shows nothing, and the marker vanishes once the object is off screen.
- **The Commons doors are anonymous.** Nothing in the Commons says which door leads where.
- **Nothing leads out of the Observation Gallery after the drop.** `obj_survive_lab` has no target. After the Pressure Door Hall fight no objective is active at all, so nothing points to the Security Office.

## What Changes

- **The object glows.** When Jay is in the room of an objective's object, that object glows in the marker's colour and pulses softly. The glow adds no real light and works on objects that the level merges into one mesh.
- **A tether joins marker and object.** A thin line runs from the marker glyph down to the object it marks, so a marker floating above clutter still says which object it means.
- **Off-screen markers become edge arrows.** When a marker's point is off screen or behind the camera, an arrow at the screen edge points toward it and shows the distance. The marker no longer just disappears. Door markers keep their look on screen and also get the edge arrow.
- **The spec catches up with the code.** The in-world marker rule is rewritten to match the shipped behaviour: the marker leads through the door that starts the shortest route, however many rooms away the target is. The spec still describes the older "one door hop" rule (**BREAKING** for that spec's wording only; no gameplay change).
- **Door signs in the Commons.** Every door out of R02 Commons gets a clean, legible sign above it: a dark panel, a large wing name in Thalassa cyan, and the room name beneath.
- **The sign kit becomes shared.** The sign comes from Episode 2's `freight_sign`. It is promoted to a shared kit piece that both episodes use, and Episode 2 signs keep their layout; their cyan accent moves to the official cyan.
- **One official Thalassa cyan.** `#2fd3ff` becomes the single shared constant for signage. It is the most saturated of the four cyans in use today.
- **One set of place names.** Each Episode 1 wing gets a display name in the level data. Signs, the map and objective titles all use those names and the rooms' names.
  - The map labels each known wing.
  - A test fails when a sign, the map or an objective title spells a place differently.
  - Objective titles that spell places differently today are corrected.
- **Leaving the lab wing.** `obj_survive_lab` keeps its id and title but now targets `room:R07`. Its marker leads Jay from R03 through R05 and R06 toward Security.
- **Reach Security.** After the Pressure Door Hall fight ends, a new required objective leads into the Security Office. It completes as Jay enters the room, including when he got there before the fight ended.

## Capabilities

### New Capabilities
- `station-signage`: in-world door signs (look, placement, legibility, the official cyan) and the rule that signs, the map and objective titles share one set of place names.

### Modified Capabilities
- `hud-wayfinding`:
  - The in-world marker rule now describes route-based door markers.
  - The "disappears off screen" rule is replaced by edge arrows.
  - New requirements: the object glow, the tether, the lab-wing escape objective and Reach Security.

## Impact

- **HUD and guidance:** `src/ui/hud/worldMarkerHud.ts`, `src/ui/styles/hud.css`, `src/ui/wayfinding.ts`, `src/game/guidance.ts`.
- **Highlight overlay:** a new module in `src/render/`, plus level build hooks so a placed piece's geometry can be found by placement.
- **Objective schema:** `src/data/types/objectives.ts` gets an optional `highlight` field.
- **Episode 1 objectives:** `src/data/episodes/ep01/objectives.json`, for the new objective, highlights and title spelling.
- **Episode 1 sequences:**
  - `src/data/episodes/ep01/sequences/action_contact.json` (`cover_me`) sets Reach Security.
  - `src/data/episodes/ep01/sequences/action_security.json` (`sec_glass`) completes it.
- **Sign kit:** the sign leaves `src/world/kit/freight.ts` for a shared kit module. The kit id stays `freight_sign` for Episode 2 data.
- **Commons:** `src/data/episodes/ep01/levels/slice01/rooms/R02.json` gets the five signs.
- **Wing names and map:** `src/data/episodes/ep01/levels/slice01/level.json` gets wing display names. The level schema (`src/data/types/level.ts`), `src/ui/mapModel.ts` and `src/ui/mapScreen.ts` change for wing labels.
- **Shared cyan:** a new constant used by `src/render/materials.ts` (`glowCyan`) and the sign kit.
- **Tests:** a place-name agreement test, a highlight-resolution test, sign placement under the existing wall-clearance test, and wayfinding unit tests.
- **Concurrent work:** the in-progress change `ep02-freight-storage` edits `freight.ts`. Moving the sign out of that file has to be coordinated with it.
