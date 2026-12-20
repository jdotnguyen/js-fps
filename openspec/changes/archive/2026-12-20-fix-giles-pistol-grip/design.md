# Design

## Context

See [the proposal](proposal.md) for the reported close-up. The lowered pose resolves to `giles_idle_pistol` in the cast profile. The raised pose uses the separate `giles_pistol` capture. Both attach the same prop to the right hand and use the cached finger solution in `heldGrip.ts`.

With the prepared `mechanic` rig, the solver's estimated index tip was about 6 mm from the simplified solid and 44 mm from the nearest triangle of the loaded prop in the same coordinate system. The middle fingertip gave 9 mm and 11 mm respectively. These are distances from estimated bone endpoints, not measurements of rendered skin. The index bend limit alone cannot guarantee alignment. The left hand gets a generic cup shape and no constraint tying it to the right hand.

## Goals / Non-Goals

- Keep the arm animation expressive while correcting local contact on the final pose. Preserve the existing per-rig cache and support model loading in either order.
- Leave the prop transform, first-person model, squad decisions and animation timing alone. Avoid changing the shared defaults for mugs, wands or non-rigged hands.

## Decisions

### D1. Fit the index against a local surface

Keep a lightweight approximation in the prop's existing coordinate system. Compare it against the loaded mesh around the full index path, especially the region where the current rounded box spans empty space. Split or reshape that region and select the extended finger's orientation using both proximity and clearance along the chain. Retain the existing joint limits and the wrap for the other fingers. Verify both the fit and the actual rendered skin before adjusting those limits.

Use the existing once-per-rig solve. A simple increase in finger curl has no way to correct a lateral gap. Per-frame triangle queries would add work and depend on the asynchronous mesh load.

### D2. Follow the final right hand

Keep the left-arm calculation in a small helper alongside `ik.ts`. Pass in eligibility, blend progress, the final prop transform and the left arm's bones. Store a local palm target relative to the prop, derive the wrist target using the rig's palm offset and blend orientation along with position. Use the current elbow as the pole with a stable body-relative fallback. Reuse `solveTwoBone` and its reach clamp. Ease the correction down near unreachable poses. Keep temporary vectors per instance or in existing scratch storage.

In `Humanoid.update`, run after hand physics, floor and latch corrections, and `aimHeldPistol`. Refresh the right-hand hierarchy before reading the prop's world transform. Write only the left arm and wrist. A correction before the right arm settles can trail by a frame. A static change to the idle pose cannot follow the moving right hand. Start with the existing left finger shape and refine it only inside this contact if close-ups show clipping.

### D3. Let deliberate actions take control

Require Giles's motion profile, a visible prop and the current lowered or raised carry pose. Recognize the cast override. Check live reactions and actual arm availability because the requested idle pose can already name a future pose. Gate on the visible item as well as the pose because unarmed actors can remap pose requests.

Maintain contact through raised and lowered blends. Fade with normal pose transitions, yield to reload choreography, scene hand targets, latch reaches, floor protection and injuries, and clear stale weight on death, missing limbs, hidden items or abrupt state resets. Resume from the current animation when eligible. A persistent constraint on every pose containing `pistol` would override the reload.

### D4. Preserve the existing rest state

The current `Squad.restPose` and `src/ai/squad.test.ts` keep the prop visible on Giles after `gunDrawn` or `drop_done`. The spec deltas reflect that behavior. Changing the squad to hide the prop would remove the reported pose from view. Tune only Giles's lowered pose data if the corrected hands still require an awkward wrist or elbow angle.

## Risks / Trade-offs

- **Skin and bone estimates differ.** Compare the same overhead view with both profiles in the browser. Keep the triangle comparison as a geometric regression check, with no assertions about authored angles.
- **An old transform can look correct in a still frame.** Review a moving target and the return from reload at normal speed and frame by frame. Check the parent transform after a turn.
- **Shared solver changes can affect other hands.** Keep the new fit specific to this prop and verify the existing fallbacks. If the left arm cannot reach comfortably, adjust the authored starting pose before increasing correction strength.

## Implementation notes

The handoff uses the existing `pistol.grip` marker attached under `hand_R`. Its local origin follows the right palm, +Y runs up the marker and +X points to the character's right. The finger fit stays in that frame. The left helper takes the marker, left arm bones, rig-derived left palm frame, frame time, profile, live animator pose and flags for availability and competing actions. `solveTwoBone` consumes world positions. Only the integration step edits `humanoid.ts`, where the live reaction, hand targets, latch reach, floor correction and limb states are available.

Close-up review exposed a second source of distortion. On the unpainted mechanic scan, smoothing across the web gave even the end of the index a share of the middle finger's motion. The extended finger became thin and kinked as the other fingers curled. Giles's body data now opts into a bind-time correction on both hands. The two offsets beyond the knuckle use a scale of 0.82. Their skin follows the weighted joint changes, with a gradual increase in the index's influence away from the web. This applies across his poses and keeps the lengths constant during motion. The regression check measures the deformed fingertip and the web's edge stretch as well as the bone fit.

The lowered and reload poses layer authored arms over walking, while aim uses a capture. Switching between those sources exposed a frame of unarmed motion. The animator cross-fades their results over the requested blend duration. The shared in-place fade now uses its output as the first quaternion input so the interpolation preserves both endpoints.
