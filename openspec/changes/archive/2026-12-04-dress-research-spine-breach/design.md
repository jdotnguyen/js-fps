# Design

## Context

The Research Spine's breach is heard from locked Synthesis. Existing hallway props and blood trails use saved flags and can wait until out of view to change. The sounds play at level anchors.

## Goals / Non-Goals

**Goals**

- Give the two impacts different locations, weight and timing.
- Stage intact equipment along the spine with a repeatable aftermath against the west wall.

**Non-Goals**

- General-purpose breakable props or a new visible encounter.

## Decisions

- Author intact and fallen forms of the same lab-kit equipment, with the small debris built as dressing. The breach stays audible from inside Synthesis and a fixed layout keeps the paths repeatable.
- Use `wing_trails` for the out-of-view change. Existing aftermath saves and scene jumps already supply this flag.
- Reuse impact recordings and sequence waits. The stand lands between the lab-door snarl and the duct sounds. The cart and sliding case lead into Neil's radio call.
- Place two more upright racks outside the breach staging. Stock them with shield visors and shelf cases. The struck rack scatters its visors.

## Risks / Trade-offs

- The lab window can see parts of the spine. Gated props wait until their position is out of view before changing.
- The west wall includes the Freight doorway and a low pipe run. Keep the racks, cart and fallen colliders clear of the openings, pipe and trails.
