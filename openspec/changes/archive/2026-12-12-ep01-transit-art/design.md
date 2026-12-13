# Design

## Context

The tunnel is a moving loop around a stationary car. Arrival is a staged sequence which relies on reliable occlusion, the existing light indices and two fixed cameras.

## Goals / Non-Goals

Make the crossing visually continuous and finish the spaces beyond both platform thresholds. Keep the ride, train, culling and story bindings unchanged.

## Decisions

1. Extend the shared rig through an episode-local kit definition. Attach enamel trim to the moving sections to share their transform and reset behaviour. A second scrolling animation could drift during the approach.
2. Place the vault high between the existing columns. Use reflective surfaces in arrival so the scripted blackout also darkens the new fittings. Keep the original source lights and their order.
3. Use static kit geometry and a simple collision box for the dispatch desk. Keep the restricted hatch and the dispatch entrance as working doors.

## Risks / Trade-offs

- A canopy could hide a light or a camera. Check against the fixture centres, the two CCTV anchors and the train viewpoint.
- The restricted passage is inaccessible during normal play. Inspect the entrance from the catwalk and check the interior with the debug camera.
