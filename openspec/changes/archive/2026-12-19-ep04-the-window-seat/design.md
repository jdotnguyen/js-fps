# Design

## Context

The stair panels have solid backing. The four watch members and Novak load one guard body. The existing window script takes control for 3.3 seconds and magnifies a booth about 19 metres away. Crew routing sends Katie back to the release at every room exit. The Medbay score already contains Priya's melody.

## Goals / Non-Goals

Let recognition drive each encounter. Keep both search and direct routes playable, preserve controls and checkpoints, keep Priya silent until Laundry and leave the Episode 1 Commons layout intact. Avoid new dependencies and changes to unrelated episodes.

## Decisions

1. Sonnet 5.5 handles the wired panes and shallow lit interior within the existing stair footprint. Use layered furniture, lights and highlights so the view changes as Jay climbs.
2. Opus 5.5 High handles watch identity and Katie's staged discovery. Use the same identity before and after each rise. Hold the power failure for recognition, then let her recover before leaving. Coordinate the approach, discovery and reaction lines with the cast.
3. Follow Jay locally between searches. Commit Katie to the passage on her spoken plan, regroup for the sighting and keep her present through the encounter. Remove the automatic hall spawn. Preserve the curtain surprise.
4. Keep the Commons in world space. Require the player to see Priya through the opening before arming the disappearance. Use a wider retention region than acquisition and account for camera orientation, occlusion and leaving. Commit the existing return state once. No camera takeover, screen fade or switch of the pendant.
5. Start the return after the exchange with a directional warning. Tie the musical accent to the visible encounter. Share the original Medbay phrase, use the music bus, and release scene audio on restart. Use increasing dissonance through Laundry, Plant and Operations. Let the railway line introduce the resolved melody.

## Risks / Trade-offs

Normal field of view makes distant faces small. Check contrasting silhouettes, both seats and window edges in the browser. Check fast traversal and pauses for voices out of range or missed triggers. Restore from existing progress flags so old saves do not repeat scenes.
