# Tasks

## 1. Room data

- [x] 1.1 Set `shadow: true` on every Episode 1 light without `pool: false`; verified 154 of 169 opt in and none of the 15 glow-only lights does
- [x] 1.2 Update the expected shadow counts in the lighting overlay, slice01 and slice01 Gallery tests; verified they pass
- [x] 1.3 Update the shadow authoring rule in `docs/surface-dressing-standard.md`

## 2. Verification

- [x] 2.1 Run `npm test`: 2964 of 2965 pass; the one failure, `shellLightSlots.test.ts` (R15b slots 7-10), also fails on the unchanged tree
- [x] 2.2 Measure frame rate and GPU texture memory at High before and after; recorded in design.md, every measured scene above a 30 fps 1% low
- [x] 2.3 Marked tested by the player (2026-11-30)
