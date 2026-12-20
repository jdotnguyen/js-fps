# Proposal

## Why

Shooting the R06 hunter’s legs can tip its head and chest into the electrical cabinet. The cabinet then stops rounds intended for those body parts, undercutting Okafor’s advice to take its legs.

## What Changes

- Protect the head, torso and pelvis of living enemies as they fall from leg damage, crawl, drag, pivot or get pushed against solid scenery.
- Let blocked enemies slide or turn towards clear floor and resume pursuit when a route exists. Keep walls, closed doors and props solid for shots and attacks.
- Reproduce the problem with the shipped hunter and the R06 cabinet. Verify that exposed hits register and the cover fight can finish by killing the hunter.
- Preserve existing damage, limb loss, health, attack timing, squad interactions and group cleanup rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `enemy-encounters` adds clearance and recovery rules for injured enemies across episodes, including the R06 fight.

## Impact

The shared enemy movement and collision code will use the existing level colliders and animated body positions. Add focused simulations and an Episode 1 browser check. Keep level geometry, scripted cinematics, corpse and debris physics, saves and dependencies unchanged.
