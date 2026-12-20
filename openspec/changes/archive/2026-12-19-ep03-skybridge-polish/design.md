# Design

## Context

The bridge occupies five cells. The ambient effect checks only northing, the door has two independent timers, and the map screen and document target use different origins.

## Goals / Non-Goals

Keep control throughout the crossing and retain the current route, voice recordings and checkpoint ids. Stop on the bridge side of the gallery door.

## Decisions

- Use the existing tube and light budget. Put wayfinding, task lighting and wear on real surfaces at the work stations. The curved glass stays open to the ocean.
- Confine the pressure cycle to the deck and footprint of the crossing. Keep the entrance impulse separate from recurring flex.
- Reserve the release sequence's recovery time inside the total deadline. Let a normal completion unlock immediately. Check the full passage overhead against the dialogue gap.

## Risks / Trade-offs

- Extra fittings can catch people or cover the vent. Check both directions, clearance at the map and the crew's work positions at eye height.
- A timeout can race a late sequence end. Check a single release and checkpoint on every exit path.

## Migration Plan

Use existing story steps and anchors on restore. Room, kit and timing changes can be reverted together without a save migration.
