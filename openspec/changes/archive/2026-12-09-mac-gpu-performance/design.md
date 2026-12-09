# Design

## Context

See proposal.md for why. What the code does today:

- `RENDER_TIERS` (`src/render/tiers.ts`) caps the pixel ratio per tier: Low 1, Medium 1.25, High none. `applyQuality`
  sets it on the renderer; `session.ts` calls it from `applySettings` and resizes the post chain with
  `post.setSize(innerWidth, innerHeight, renderer.getPixelRatio())`. `onResize` does the same after `renderer.setSize`.
- Every render target in the frame follows the drawing buffer: the composer's buffers, n8ao, the volumetric fog's
  half-resolution target, bloom's mip chain, the water reflection (`WATER_REFLECTION_SCALE` of the drawing buffer).
- The post chain (`src/render/post.ts`): AO scene, n8ao (High), depth copy, decals before fog, volumetric fog,
  see-through objects, eye adaptation, weapon focus, the merged bloom + grade + tone mapping pass, SMAA. `applyPostTier`
  sets which pass draws to the screen.
- `Loop` already supports a frame cap (`frameRateCap` setting: 0, 60 or 30), defaulting to 0 (no cap).
- Spot shadows already redraw only when their pool asks (`shadowPool.ts`). Only the flashlight's map redraws every
  frame, because it moves with the camera.
- `WaterSystem.reflect` renders a mirror of the whole lit scene whenever any surface's room is visible, whether or not
  the surface is on screen.
- Foliage scatter (`src/world/kit/foliageScatter.ts`) draws leaves as alpha-tested `InstancedMesh` copies of the
  imported plants' materials, with distance LOD and culling, but nothing near the camera.
- `?debug` loads Stats and lil-gui; nothing reports GPU time, and `?debug` also enables jumps, so testers aren't
  given it.

## Goals / Non-Goals

**Goals:**

- A tester can measure on their own machine and send numbers.
- Frames meet 60 fps on an M5 Pro at Medium and High in the heavy rooms, with no visible loss where the GPU keeps up.
- Every addition is cheap when it is off: no extra full-screen pass while the scale is at the tier's ratio.

**Non-Goals:**

- Baked lighting, clustered lighting, or any change to light counts.
- Temporal upscaling. It would need motion vectors from every material, which this renderer does not have.
- Merging post passes. That waits for the overlay's numbers from a Mac.

## Decisions

### D1. The overlay is its own lazy module behind `?perf`

`parseLaunchPlan` gains `perf: boolean` (`?perf`, or `?debug`). The session imports `src/render/perfOverlay.ts` only
then. The overlay is a fixed DOM panel (top right, out of the way of Stats at top left), refreshed every 500 ms.
Readings come from the real frame interval the loop passes to `render`, kept in a ring of the last 600 frames
(about 10 s at 60 fps). 1% low = 1000 / the mean of the slowest 1% of those intervals.

Alternatives: Stats.js panels (no 1% low, no pass list), or reusing lil-gui (needs `?debug`, which testers don't get).

### D2. GPU timing wraps composer passes

`src/render/gpuTimer.ts` uses `EXT_disjoint_timer_query_webgl2` when the context offers it: one `TIME_ELAPSED` query per
labelled section per frame, never nested, read back a few frames later from a pool, and dropped on a disjoint
event. The overlay wraps each composer pass's `render` (and the water reflection and shadow-atlas calls) in
`begin(label)` / `end()` while it is open. With no extension the timer reports `available: false` and the overlay says
so. Safari and macOS Chrome may not offer it; the pass switches (D3) are the fallback.

### D3. Pass switches act on existing handles, session-only

Switches hold only in memory. Each one is re-applied after `applySettings`, so a tier change keeps them.

| Switch | How |
|---|---|
| Ambient occlusion | `post.ao.enabled = false` |
| Volumetric fog | `post.volumetricFog.enabled = false` |
| Bloom | `post.bloom.intensity = 0`, plus the bloom pass's `enabled` where it is separate. The overlay reports it as approximate, since the merged pass still runs |
| Anti-aliasing | `post.smaa.enabled = false`, routing the screen to the previous pass |
| Water reflection | `waterSystem.reflectionOff = true` |
| Foliage | hide every `foliage_scatter:*` group |
| Shadow redraws | stop the per-frame `shadowMap.needsUpdate` and atlas redraws (maps keep their last contents) |
| Render scale | pin dynamic resolution's scale to 1, 0.75 or 0.5 of the tier's ratio, or auto |

Keys: Alt+1 to Alt+8 (by `event.code`, so a Mac's Option characters don't matter), listed in the panel.

### D4. Dynamic resolution changes the renderer's pixel ratio in steps

- **Where the logic lives.** `src/render/dynamicResolution.ts` holds a pure `ResolutionGovernor`, which decides the
  scale from frame intervals, and `RenderScale`, which applies it. `RenderScale.apply()` replaces
  `applyQuality` + `post.setSize` in `applySettings` and `onResize`. It calls `renderer.setPixelRatio(tierRatio * scale)`,
  then `post.setSize(...)`, then `post.setSharpen(strength)`.
- **What it changes.** Changing the pixel ratio resizes every target that follows the drawing buffer, so there is no
  second scaling path to keep in step. The browser stretches the canvas to its CSS size. The HUD is DOM and stays sharp.
- **Why not a render scale inside the composer?** Every pass reads the drawing-buffer size (fog, AO, water, the grain
  resolution, splashes). A separate internal size would have to be threaded through all of them.
- **Steps.** The scale moves in steps of 1/16 of the tier's ratio, between the floor and 1. Floor: `0.6 × tier`, but
  never below a ratio of 1 when the tier is above 1; `0.8 × tier` when the tier is at or below 1.
- **Each change reallocates targets**, so changes are rate-limited (at most one every 0.5 s) and quantised.
- **Target.** The cap's interval, or 1000/60 ms with no cap. The game never lowers resolution to chase 120 Hz.
- **Stepping down.** Over a 0.5 s window, if at least 25% of frames took more than 1.2× the target, step down. Take two
  steps when the median frame took more than 1.5× the target.
- **Stepping up.** After 2 s with no window over target, step up one. If the window right after a step up misses,
  step back down and double the wait before the next try, up to 32 s. A later down-step forced by load resets it.
- **Hitches.** Frames over 100 ms are ignored, as are frames while not playing (paused, menus, loading, cutscene
  freezes). Shader compiles and streaming never cost resolution.
- **Why frame intervals and not GPU time?** GPU timers aren't available everywhere (D2). With vsync, an interval shows
  a miss but not headroom, which is what the probe-and-back-off rule is for.
- **GPU time as a veto.** Where the timer exists, a window whose median GPU frame time is under 0.8 × the target
  doesn't step down. A machine held up by its CPU would otherwise lose sharpness for nothing (seen on the developer PC:
  6 ms of GPU at 2560×1600, yet frames over 20 ms in headless Chromium). The session times the whole frame with one
  query. While the overlay is open, its per-pass sum stands in, because queries can't nest.
- **No first-use compiles.** The loading warm-up renders once with sharpening on, so the sharpen pass and SMAA's
  off-screen variant (its output encoding changes when it stops being last) are built before play.
- **The setting.** `dynamicResolution: boolean`, default true, on the Graphics page. Off pins the scale to 1.

### D5. Sharpening is a small effect pass that runs only while scaled

`src/render/sharpen.ts`: a contrast-adaptive sharpen (5 taps). The added detail is clamped to the local min/max of the
cross, so it can't overshoot into halos. Strength = `clamp(1.6 × (1 − scale), 0, 0.6)`. It is its own `EffectPass`
(the effect samples neighbours, so it can't merge with SMAA), added last and enabled only when the strength is above 0.
A `routeToScreen` helper sets `renderToScreen` on the last enabled pass. `applyPostTier` and the overlay's
anti-aliasing switch use it too.

### D6. Ambient occlusion goes half resolution at a pixel ratio of 1.5 or more

`post.setSize(w, h, ratio, tierRatio)` sets `ao.configuration.halfRes = tierRatio >= 1.5`. The decision uses the tier's ratio,
not the scaled one: flipping it rebuilds n8ao's programs, which must never happen as dynamic resolution moves (first
browser check: a pin from 100% to 75% to 50% compiled them during play). n8ao upsamples with depth awareness. At a ratio of 2, half resolution still has as many AO texels as a 1× display, so
creases read the same.

### D7. Water skips its mirror render when no surface is in view

Each visible surface's world bounding box is tested against the camera's frustum. A surface outside it doesn't count
as visible for this frame, and its `uReflOn` is set to 0. When none is in view, `reflect` returns before rendering.
The test is a pure function `surfacesInView`, unit tested.

### D8. Foliage dissolves near the camera in its fragment shader

The scatter's leaf materials (the alpha-tested copies, and any other material on a scatter `InstancedMesh`) get an
`onBeforeCompile` patch:
- the view depth goes to the fragment shader;
- each fragment is discarded against an interleaved-gradient-noise threshold between 0.8 m and 0.3 m, and always
  nearer than 0.3 m;
- the discard comes before any lighting, so a dissolved leaf costs almost nothing.

Shadows are unchanged: the shadow pass uses its own depth material, which this patch doesn't touch. `customProgramCacheKey`
marks the patched program, and the session's warm-up already renders the scatter, so no new first-use compile appears.

### D9. The 60 fps default moves old saves once

`DEFAULT_SETTINGS.frameRateCap` becomes 60. A `FRAME_CAP_REVISION`, saved beside the settings like
`SKIP_HOLD_REVISION`, turns a stored 0 into 60 once when the revision is missing. After that, a stored 0 is the
player's own choice.

## Risks / Trade-offs

- **Resizing the targets can hitch for a frame** while they reallocate. → Changes are quantised and rate-limited, and
  the governor ignores the frame after its own change.
- **Frame intervals can't see headroom under vsync, so the governor probes upward.** → A failed probe doubles the
  wait, up to 32 s.
- **Sharpening can amplify film grain.** → Strength is capped at 0.6 and the clamp limits overshoot. Check in the
  browser at 75% scale with grain on.
- **The dissolve could show on a plant the player deliberately walks into.** → The band is within arm's reach, and
  the noise pattern at Retina density reads as thinning leaves, not a hole.
- **The timer extension is often missing on macOS.** → The switches still give an A/B reading from the frame rate
  alone.
- **Other agents are editing `session.ts` and `post.ts`.** → Edits stay in the render tick, `applySettings`,
  `onResize`, the loop setup and the chain construction. Commits stage only this change's hunks.

## Migration Plan

Ships with no data changes. A player who wants the old behaviour sets the cap to Off and turns Dynamic resolution
off. To roll back, revert the commits. Settings saved with `dynamicResolution` or `frameCapRevision` are ignored by
older builds (`mergeSettings` keeps only known keys).
