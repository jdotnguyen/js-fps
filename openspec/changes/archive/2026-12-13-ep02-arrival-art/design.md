# Design

## Context

W8 has a 4.5 m roof, an 8 × 4 m moon pool, a 24 × 12 m working deck and one shared view through W9. W1 has an 8 × 8 m plan, opposite offset exits and a W6 observation pane. See proposal.md and the research-wing delta.

## Goals / Non-Goals

Match the sightlines of w8-berth.png, dock-decontamination.png and w1-security.png at walking height. Keep the actual decon glazing, PS-3 scale, door sockets, actor paths, alarms, fire, flags and objectives. No changes to the shared kit or global lighting.

## Decisions

1. Stage the view along the real berth with the bridge broadside to W9. Preserve the cinematic boat and opening instead of turning the pool and disturbing the hatch cue or Hale's exit. Use the berth painting for the vessel and the decon painting for the warmer distant view.
2. Group sign and CCTV above the north console, frame the staggered screening route with paint and metalwork, and keep the south-west seating at its ignition points. Moving the exits to form a straight line would change the spine.
3. Use merged static details and local finishes on the existing furniture. Pair new lobby furnishings with charred counterparts selected by act_jay. Keep working displays, light slots and fog sources under their current owners so restores use the existing sequence state.

## Risks / Trade-offs

- A larger sign can compete with moving screens. Check from both entries and leave the readable target clear.
- New overhead detail can shadow the actor or hide the hook. Inspect at player height and check geometry clearance.
- Repeated deck textures can flatten the working area. Use continuous UVs, drainage, localized wear and painted lanes.
