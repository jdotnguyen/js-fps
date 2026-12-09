# Proposal

## Why

Playtesters on M5 Pro MacBook Pros found the game struggling on both Medium and High: CPU fine, GPU at 100%. A Retina
display at a pixel ratio of 2 gives the chain 6-8 million pixels on High (against 2-4 million on the developer's desktop),
the frame rate is uncapped by default (120 Hz on ProMotion, so the GPU never rests and the laptop throttles), and there is
no way for a tester on another machine to tell us which pass costs what. We want the game to hold its frame rate on these
machines without a visible loss of fidelity, and we want to stop guessing.

## What Changes

- A performance overlay for testers, opened with `?perf` in any build (and alongside `?debug`): frame rate, 1% lows,
  frame time, drawing size and render scale, GPU time per post-processing pass where the browser reports it, and keys that
  switch single passes off for the session (ambient occlusion, volumetric fog, bloom, anti-aliasing, water reflection,
  foliage, shadow redraws) or pin the render scale.
- The frame-rate cap defaults to 60 fps. Players can still choose 30 or no cap. Saves that recorded the old default
  (no cap) move to 60 once.
- Dynamic resolution: the 3D scene renders at a scale below the tier's pixel ratio only when frames miss the target
  (60 fps, or the cap), within a floor that keeps it sharp, and climbs back when there is headroom. A light sharpening
  pass runs while the scale is below the tier's ratio. The HUD and menus (DOM) stay at the display's own resolution.
  A Graphics setting turns it off.
- Cheaper passes on high-density displays with no visible change: ambient occlusion computes at half resolution with
  depth-aware upsampling when the render pixel ratio is 1.5 or more.
- The water reflection is not rendered in a frame where no visible water surface is in the camera's view.
- Scattered foliage dissolves within arm's reach of the camera, so a leaf card never fills the view (and its overdraw
  never fills the GPU). Its shadows are unchanged.
- Out of scope: baked lighting, merging post passes (left until the overlay's numbers from a Mac say which pass to
  merge), and any change to what Low, Medium or High turn on.

## Capabilities

### New Capabilities

- `performance-overlay`: the tester overlay, its readings, and its session-only pass switches.

### Modified Capabilities

- `render-quality`: the tier's pixel ratio becomes a ceiling that dynamic resolution may lower within a floor; adds the
  dynamic-resolution rules, its sharpening, its setting, and the 60 fps default cap.
- `post-processing`: ambient occlusion at half resolution on high-density displays.
- `standing-water`: no reflection render while no surface is in view.
- `conservatory`: foliage within reach of the camera dissolves.

## Impact

- New: `src/render/perfOverlay.ts`, `src/render/gpuTimer.ts`, `src/render/dynamicResolution.ts`,
  `src/render/sharpen.ts`, with tests.
- Edited: `src/core/settings.ts` (default cap, migration, `dynamicResolution` setting), `src/ui/menus/screens.ts`,
  `src/render/post.ts` (sharpen pass, AO half resolution, pass timing hook), `src/render/renderer.ts`,
  `src/render/water/system.ts`, `src/world/kit/foliageScatter.ts`, `src/app/launch.ts`, and the render, resize and
  settings parts of `src/app/session.ts`.
- No new dependencies. The overlay's code loads only when `?perf` or `?debug` is present.
