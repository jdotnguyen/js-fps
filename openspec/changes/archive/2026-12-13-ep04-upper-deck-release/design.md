# Design

## Context

Episode 04 has review cameras, a standalone prototype and a playable Crew Quarters sequence. The overlapping Conservatory hail fixes its timing against Episode 03.

## Goals / Non-Goals

Support ordinary menu play and independent visual review. Preserve the other episodes and the timing of their calls.

## Decisions

1. Use one level so routes can return to the same Muster Hall. Replace scenic blanks at Operations with live doors. Open or seal links from story outcomes to prevent skipping the exchange at Laundry.
2. Give each section exclusive ownership of its live actors and interactions. Save completed actions in flags. Rebuild on the next playing tick after a restart, once the game has restored those flags.
3. Use the same scripted checkpoint spots for section jumps and restores. The isolated arm prototype requires a named debug entry.
4. Keep Jay and Katie together until the separation. Okafor only speaks remotely. Use the existing hail to establish simultaneity without exposing Episode 03's outcome.
5. Check the reference paintings against eye-height views with working paths. Keep frame depth and layered side galleries even where doors need more clearance.

## Risks / Trade-offs

A single deck carries more models at once. Keep its kit and session code episode scoped. Check for missing assets, stale objectives and duplicate actors at handovers and after restart.
