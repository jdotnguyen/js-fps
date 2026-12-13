# Proposal

## Why

Josh should see a working research department on his first walk north, and Jay should recognise that same place after the breach. The approved [Research Spine painting](research-spine.png) gives Episode 02 a visual direction that later rooms can share without changing the rest of Thalassa.

## What Changes

- Give the Research Spine (W2) a legible entrance, angled steel ribs, seafoam enamel bands, framed office and lab glazing, visible services and paired yellow transport lines.
- Let room authors place and size the architectural details independently through the existing level kit. Keep the current shell, door sockets and finishes of rooms that omit them.
- Use warm industrial fittings, marine research displays and the existing loaded cart to suggest an ordinary shift. Frame the analysts through the glass and distinguish an attentive Kerrigan from a more relaxed Pruitt using their current models.
- Compare the corridor at player height on arrival, approaching the guards, after the breach and on Jay’s return. Preserve the scripted action, interactions, route and checkpoint states.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `level-kit` — Support independently placed, configurable corridor structure, trim, overhead identification and lane markings.
- `research-wing` — Establish W2’s appearance, guard presentation and legibility across both acts.

## Impact

Shared piece definitions and registration in `src/world/kit/`, Episode 02 room data in `src/data/episodes/ep02/levels/research_wing/rooms/`, and guard stance data or presentation hooks as needed. The attached painting is a design reference only. No new dependency, save format, shared palette change, episode gallery entry or story rewrite. Later room renovations are separate changes.
