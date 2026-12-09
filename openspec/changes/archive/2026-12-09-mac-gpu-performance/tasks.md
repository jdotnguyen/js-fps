# Tasks

## 1. Frame-rate cap default

- [x] 1.1 Default `frameRateCap` to 60 and add `FRAME_CAP_REVISION` with its one-time move of a stored 0 to 60 in `mergeSettings` and the store's save (D9); verify `src/core/settings.test.ts` covers: new player gets 60, old save with 0 gets 60, a save with the revision keeps 0

## 2. Performance overlay

- [x] 2.1 Add `perf` to `parseLaunchPlan` (`?perf` or `?debug`); verify in `src/app/shell.test.ts` (where the launch-plan tests live)
- [x] 2.2 Add `src/render/frameStats.ts` (ring of intervals, fps, mean, 1% low) with `frameStats.test.ts` covering the spec's 1% low scenario
- [x] 2.3 Add `src/render/gpuTimer.ts` (pooled `TIME_ELAPSED` queries, delayed readback, disjoint drop, `available: false` without the extension) with a test against a fake GL for the pooling and the unavailable path
- [x] 2.4 Add `src/render/perfOverlay.ts`: the panel, pass timing wrappers, Alt+1..8 switches (D3), session-only; wire it lazily in `session.ts` and re-apply switches after `applySettings`; verify with `npm run typecheck` and the browser check in 6.1

## 3. Dynamic resolution and sharpening

- [x] 3.1 Add `ResolutionGovernor` and the floor/step helpers in `src/render/dynamicResolution.ts` (D4) with tests for: step down on misses, two steps on heavy misses, step up after headroom, back-off doubling after a failed probe, hitches over 100 ms ignored, inactive frames ignored, never below the floor or above 1, at most one change per 0.5 s, and the floors for High at DPR 2 (1.2) and Medium at DPR 2 (1.0)
- [x] 3.2 Add the sharpen effect (`src/render/sharpen.ts`), the sharpen pass, `setSharpen` and `routeToScreen` in `post.ts`, and make `applyPostTier` route through it; extend `post.test.ts` for routing with sharpen on/off and SMAA on/off
- [x] 3.3 Add `RenderScale` (applies tier ratio × scale, post size, sharpen) and use it in `session.ts` `applySettings`, `onResize` and the render tick; add the `dynamicResolution` setting and its Graphics toggle; verify typecheck and `settings.test.ts`

## 4. Cheaper passes on dense displays

- [x] 4.1 Set n8ao `halfRes` from the pixel ratio in `post.setSize` (D6); verify in `post.test.ts` that the ratio 1.5 bound switches it
- [x] 4.2 Add `surfacesInView` and skip the mirror render with no surface in view (D7), plus the overlay's reflection switch; verify with a unit test in `src/render/water/system.test.ts`
- [x] 4.3 Patch scatter foliage materials with the near-camera dissolve (D8) and add the overlay's foliage switch; verify the patch is applied once per material and keyed in its program cache in `foliageScatter.test.ts`, and visually in 6.1

## 5. Docs

- [x] 5.1 Add a "Measuring performance" section to `docs/PLAYTEST.md`: what `?perf` shows, the keys, and what to send back; verify the section matches the overlay's key list

## 6. Integration check

- [x] 6.1 Browser check on `npm run playtest:serve` with device scale factor 2: the conservatory jump and a flooded room at Medium and High with `?perf&slot=scratch`. Confirm the overlay readings, each switch, that dynamic resolution steps under load (pin 50% then auto), that sharpening shows no halos on wall signs, that foliage dissolves near the camera with whole shadows, and that the water reflection is skipped when looking away. No console errors
- [x] 6.2 Run the touched test files and `npm run typecheck`

## Workflow follow-up

- Tested and signed off by the developer on 2026-12-09; archived. Merging post-processing passes stays open: decide it
  from a Mac tester's `?perf` readings in the conservatory, as a new change.
