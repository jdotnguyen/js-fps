# Design

## Context

Security Hall already links the planned opening to Crew Quarters. Episode 2's Security Room is a cinematic set without game collision. The playable space needs its own furnishings and simple collision.

## Goals / Non-Goals

Preserve the map's vertical connection and the visual evidence of the break-in. Keep the Episode 2 cinematic and the later Upper Deck story independent.

## Decisions

- Build an episode kit for the muster station and the office. Reusing the entire cinematic stage would also bring in its camera, cast and lights.
- Use ordinary enemies with a staged reveal so the existing combat and death handling apply. Keep durable outcomes on game flags and transient actors on the opening controller. Rebuilding the encounter from a checkpoint avoids saving actor references.
- Keep directions local to Katie and Jay. The story controller owns the subsequent hail so the opening cannot restart it.

## Risks / Trade-offs

- A reset during dialogue could complete an old scene. Invalidate pending callbacks on disposal.
- The confined office can trap Katie. Stage her by the entrance and leave Jay a clear route between the safe and lockers.
