# Proposal

## Why

Only 33 of Episode 1's 169 room lights cast shadows, so most fixtures lit characters and furniture without grounding them. The player asked for full realism: every light a dynamic shadow caster.

## What Changes

- Every Episode 1 room light that casts real light now opts in to shadows: 121 lights newly set `shadow: true`, 154 of 169 in all.
- The 15 glow-only lights (`pool: false`) are unchanged. They cast no light, so they have no shadow to cast.
- Tier limits are unchanged: High shadows every opted-in visible light, Medium 2, Low none. Room shadows stay downward cones.
- The authoring rule changes from "opt in at most two or three lights per room" to "opt in every light that casts real light".
- `R16b` is no longer limited to two shadow-casting lights; all six of its main lights cast shadows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `render-lighting`: every episode room light that casts real light opts in to shadows; the Lab B view on High now has all 9 gallery lights shadowed.
- `transit-wing`: the Arrival Concourse's flickering main lights all cast shadows, not up to two.

## Impact

- `src/data/episodes/ep01/levels/slice01/rooms/*.json` (34 files, data only).
- `src/world/lightingOverlay.test.ts`, `src/world/slice01.test.ts`, `src/world/slice01Gallery.test.ts` (expected counts).
- `docs/surface-dressing-standard.md` (authoring rule).
- No engine code. On High, frame time and GPU texture memory rise (see design.md).
