# Proposal

## Why

In close-up, Giles's right index finger hangs away from the visible prop and his left hand appears disconnected in the lowered pose. The current contact check can pass against an invisible approximation while leaving a visible gap.

## What Changes

- Fit the right-hand finger animation to the visible squad prop, including the extended index finger. Keep the existing palm placement and check the fit on the rendered character.
- Keep Giles's left hand in contact during lowered carry, raised poses and movement. Blend out when another animation takes control.
- Preserve the game's existing drawn idle state. Reconcile the older idle and visibility scenarios with the behavior already exercised by the squad tests.
- Verify the close-up from above and from both sides, including transitions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `held-props` — Specify visible finger alignment on Giles and when the prop remains visible during drawn idle.
- `character-motion` — Specify continuous two-hand contact through the carry cycle and the existing return to lowered idle while drawn.

## Impact

The affected areas are the squad prop's contact model, the held-item solver, Giles's pose data and the humanoid animation pass. The change preserves the squad state machine, scripted timing, first-person presentation, other actors and other held items. No new assets or dependencies are needed.
