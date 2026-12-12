# Proposal

## Why

When Ruiz raises her arms at the Episode 1 checkpoint, the spot where her right hand gripped a toolbox looks flat from the booth. Sung's right sleeve pulls his coat as he moves, making the two appear joined.

## What Changes

- Rebuild the missing surface of Ruiz's palm and curled fingers with rounded contours and continuous skin detail. Inspect her left hand and cuff, repairing only a visible defect confirmed in the same views.
- Separate Sung's right sleeve from the coat below the shoulder, restore the cloth on both sides and correct which bones move each surface.
- Compare both characters in motion and in matching before-and-after views of the checkpoint. Preserve their faces, proportions, outfits, existing poses and animation timing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `imported-body-models` gains visible surface requirements for Ruiz's repaired hand and Sung's exposed sleeve and coat. The existing rules for arm separation and closed surfaces still apply.

## Impact

Work stays in the offline preparation of `scripts/fix-ruiz-glb.mjs` and `scripts/fix-sung-glb.mjs`, their mesh helpers and tests, and the two GLBs in `public/assets/models/squad/`. Keep the current model URLs, credits and rig contracts. No new character assets, finger animation system, camera changes or edits to Episode 1 staging are planned.
