# Design

## Context

The player owns `aimBlend`. Camera FOV and the first-person rig already follow it. Weapon accuracy has separate focus and shot-bloom state, and the HUD projects that spread into brackets. High quality draws the weapon after ambient occlusion. See the [proposal](proposal.md) for the visual goal.

## Goals / Non-Goals

Use the visible pistol's aim transition to drive foreground and peripheral softness. Gameplay accuracy, cinematic focus and shotgun tuning are outside the prototype.

## Decisions

- Drive blur strength from the pistol's visible aiming pose. Use the existing aim transition on entry and exit and bypass the effect when the pistol is hidden or replaced. Sampling accuracy focus would make a shot interrupt the visual effect.
- Use a fixed, graduated mask on the pistol rig. Define weights on the animated mesh so the hands and rear slide receive blur and the front sight has zero weight throughout recoil. Autofocus from the crosshair would change when the player peeks past a wall.
- Encode pistol coverage and blur weight in a skinned mask, depth-tested against the scene. Filter pistol pixels using eligible weapon samples and scenery using world samples. This keeps the silhouette clean and lets the front sight stay sharp during recoil.
- Give the world a broad elliptical clear area, spanning the middle half of the viewport at sight height. Downsample world-only pixels into a premultiplied half-resolution target and apply a variable-radius separable Gaussian blur toward the sides and screen edges while keeping a full-resolution masked blur on the hands and rear slide. Composite before the grade so grain, damage feedback and HUD detail stay crisp.
- Keep the mask and blur passes idle at zero strength. Reuse render targets across aimed frames, resize them with the drawing buffer and release them with the session.

## Risks / Trade-offs

- A fixed screen-space mask would slip off the animated slide. Inspect the weapon through raise, recoil and interrupted aim with the mesh weights visible during development.
- Very narrow edges may produce halos or carry blur onto the front sight. Compare matched frames against the original render, especially against a bright doorway and a dark corridor.
- The extra mask draw and texture reads have a GPU cost. Compare frame times in the same doorway at the same resolution with the effect active and bypassed, including High's split ambient-occlusion path.
