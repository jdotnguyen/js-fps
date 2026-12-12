# Design

## Context

See [the proposal](proposal.md) for the two reported defects. In the shipped Ruiz mesh, one patch across the right grip has 244 triangles using one texture coordinate. A similar region on the left starts near the cuff and extends up the forearm. That alone does not establish a visible defect in her left hand.

Sung's preparation script trims the blueprint tube and smooths bone weights across adjacent faces. It never separates the sleeve. In the shipped mesh, 91 triangles below 1.30 m cross the 50% right-arm weight boundary. That count locates the problem. The existing `imported-body-models` separation and closure rules define success.

## Goals / Non-Goals

Keep the repairs reproducible from the two credited restore50 scans with local, character-specific edits. Preserve the existing skeleton, bind alignment, jaw, mocap and material loading. Keep the current exception for fused fingers. Leave other cast bodies and the checkpoint choreography alone.

## Decisions

### 1. Establish a common coordinate frame before cutting

Use the original GLBs as read-only inputs to the existing command-line tools. Identify them by name and SHA-256 so another rebuild can distinguish the supplied export from older downloads.

| Character | Source | SHA-256 |
| --- | --- | --- |
| Ruiz | `previews/sources/blue_overalls_technician.glb` | `0CB4EBF453916E222C644B21C41D89748DDCCDD4C4EAD9063D2DE9D325BEE17B` |
| Sung | `construction-worker-in-safety-gear/source/Construction Worker in Safety Gear.glb` in Downloads | `68DE5CD8965F727AD01693C03F7BA1AF6DFEC194FD42260C60E3006F5FFD35D8` |

Sung's supplied Blender export has one mesh with 222,507 triangles. The old script expects node matrices and silently ignores the supplied translation and scale. The shared scan reader currently rejects separate transform fields. Support both transform forms in the offline reader, apply parent transforms and texture transforms once and retain the existing matrix path. Verify feet at ground level, height around 1.90 m including the hard hat, orientation, and registration at the shoulder, glove and tube before reusing any spatial selection. The old and new exports may differ in origin or facing. A scale correction alone cannot establish alignment.

### 2. Reconstruct the grip from the surviving hand

Refine Ruiz's toolbox selection on the full scan. Preserve the thumb, knuckle ridges, fingertips and cuff where they survive. Use the borders and adjacent surface directions to shape a curved palm and finger pads around the former handle. Keep the hand in its existing loose curl and weight the repaired area with the surrounding hand. Repainting a flat cap leaves its edge visible in the checkpoint pose. Mirroring the entire left hand would discard the surviving right-hand pose.

Give the new surface its own UV area with matching nearby skin colour and normal detail. Blend the boundary, protect the new contours during simplification and inspect the packed result. Keep belt and hip cleanup separate. Inspect the left side in the same views and only repair a confirmed defect there.

### 3. Separate the sleeve before smoothing weights

Use the scan pipeline's arm labels and split logic with Sung-specific boundaries. Trace the actual right sleeve contact, preserve the shoulder connection and leave the bent left arm, glove and tube removal intact. Form separate closed surfaces for the inner sleeve and coat side. Follow nearby sleeve cross-sections and coat folds, with distinct cloth UVs and outward normals on each. The default single-colour fill would leave a visible stripe.

Keep sleeve weights on the right arm chain and coat weights on the body below the armpit. Restrict blending to the shoulder. Weight painting alone leaves bridging faces that stretch when the arm lifts. Keep changes to shared helpers opt-in where they alter geometry.

## Risks / Trade-offs

- **Missing scan detail.** The handle hid part of the palm. Use the surviving fingers and opposite hand as anatomical references, then judge the silhouette in motion.
- **Compression or posing reveals seams.** Check the final packed models after the game straightens their limbs, including oblique views during the lift and return. Compare triangle counts and bytes against each shipped model.
- **A synthetic split test can pass while a character bypasses the split.** Keep the synthetic test and add a regression on Sung's prepared asset for the existing separation rule. Check appearance in the browser.

## Migration Plan

Capture baseline views before replacing either GLB. Build candidates outside the served asset directory, then replace the two existing URLs in the working tree for private playtesting. Preserve source attribution when packing the supplied export, which lacks the original Sketchfab metadata. Update processing notes in `CREDITS.md` if they change. Each character can be rolled back by restoring its prior GLB and preparation changes together. No save migration is required.
