# Design

## Context

Operations sits across a single door from Muster. The far landing is many minutes away by train. The episode map compresses that distance into ten cells. Episode 5 picks up with all four travellers aboard.

## Goals / Non-Goals

Keep control on the walk and represent the journey with a short masked relocation. Leave Arrival and the occupants of the car off camera. Keep the new scene independent of the released episode session.

## Decisions

1. Use the Upper Deck session and durable milestones for the crossings. Restore a usable panel at the landing so there is no dependence on an in-flight speech promise.
2. Gate the ending on speech completion. Timed deck impacts can run off the simulation clock, but a fixed timer for the radio would cut off longer takes.
3. Use the credits overlay’s lazy scene hook and menu audio bus. Nick’s terminal can show the recovered transcripts even with audio muted and needs no additional bodies.

## Risks / Trade-offs

- A fast player can reach the call switch during dialogue. Serialize the story beats on a single channel.
- Restarting during a fade could leak the player lock. Release the lock and clear the effect on teardown.
- A skipped terminal could keep playing over the menu. Tie the scene and its audio to credits disposal.
