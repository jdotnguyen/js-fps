# Design

## Context

Use the U06/U07, U10 and U11/U12 shells and independent starts from `ep04-upper-deck-art`. Land that work first or coordinate the shared room files. The [map](../../../../docs/ep04-map.md) puts U08 opposite U10. U09 already belongs to the arm prototype and its rear exit is Priya’s route. Keep the existing no-jump test and art visits isolated from this playable sequence.

## Goals / Non-Goals

Give the player a clear route, optional places to linger, a reason to remember the rooms and a physical task shared with Katie. Aim for 10–15 minutes on a curious first visit and let a direct run be shorter. No electrical restoration, obligatory rummaging, hidden completion reward, new global companion system or campaign release. The Laundry hunt and reunion remain later scenes.

## Decisions

### D1. A reason to go downstairs

Jay and Katie arrive from Security. Giles’s recorded Conservatory hail gives their position away to the risen crew. Leave the existing recording intact and give them a reason to stay quiet. Keep pressure local to the corridor and occupied bunks. Let it settle before anyone approaches the window.

Katie checks the jammed U06–U11 entrance while Jay checks whether the Commons stairs still lead down. Start that objective on the approach so passing the stairs first works. At the landing, the lower flight is blocked and the player gets the silent window sighting. Katie has found the paired controls by the time Jay returns. Her readiness depends on the story beat, never elapsed time. A player who goes directly to the door first gets the same stair objective. This gives the trip purpose without another round of fetching parts.

### D2. Give each room one discovery worth stopping for

| Space | What Jay can do | What Katie does |
| --- | --- | --- |
| U07, Bunk A | Pull curtains, find an infected berth and open a supply drawer. Inspect Jay’s unfinished paperback, handheld game and a photo from home. | Looks through a nearby locker and can tease him about the book. |
| Katie’s cabin | Inspect the unfinished Halcyon miniature, handwritten notes and tools beside a meticulously made bed. Search for medical supplies. | Checks the hall and can comment on the model. |
| Recreation lounge | Examine a familiar crew photo. Leave a pool game unfinished, tournament scores by the dartboard, an arcade machine, tapes and a simulated beach. Let the player silence the TV. | Looks around independently. No attack, ambush trigger or pursuing enemy crosses into the room. |
| U09, Washroom | Draw the shower curtain after hearing movement. See the secured service door Priya will use. | Keeps the entrance clear. |
| U08, Bunk B | Recognize Priya’s nameplate, unmade bed and bright socks. Turn over a photo of her with Tomas in Medbay. Her cardigan is still in Episode 1’s ward. | Waits by the door and gives Jay space. Keep the walk across to U10 quiet. |

Use the vacant Deck 2 strip south of U06 as a starting layout. Try the lounge at (9,1) and (10,1), Katie’s cabin at (12,1). Check against the assembled lower deck, neighbouring sockets and route clearance before fixing these new rooms. Keep U10 and the U08 doorway opposite each other. Place a locker and lamp visible from the hall so a returning player can catch a change without retracing every side room.

### D3. Let the player handle the clues

Use room-owned props and constrained moving parts for reversible fixtures. Drive lamp light and shade together, and TV sound, static and spill together. An open drawer or locker exposes its contents once. Keep collision clear of the passage and prevent targeting through closed panels. No loose-body simulation is needed for hinged items.

Use the existing live-world examine controls for portable objects. Register definitions and builders, let backs and edges reward rotation, and put objects back on exit or damage. The examine notice line is reserved for Jay. Give Katie her own once-only local response via the episode dialogue flow, conditional on proximity and a quiet moment. Drop stale comments when the player moves on. Give her authored nearby search marks, cancel them for danger or regrouping, and reserve the passage controls for the joint action. Use the episode’s Heins actor and motion profile. Supply the local follow and search behaviour needed for this stretch if wider squad work is still pending.

### D4. Make the return legible on both routes

Remember the marked curtain, lamp, locker and service door states when Jay descends. During the window dip, change only eligible props out of sight. Close a curtain left open, extinguish a lamp left on, let a locker door swing and leave the Washroom service door ajar. Never relight an extinguished lamp or respawn taken supplies. Keep the service opening too narrow to pass. Limit this visual change to the residential encounter so the prototype lock still works.

The washroom is east of the stair, while the exit lies west. Use an audible locker hinge and visible movement just west of the landing for the direct route. Give the player a chance to turn toward the service door without requiring it. Priya approaches from the Washroom side, makes one brief arm-stage attack in U06 and retreats. Reserve the repeated pursuit for the Plant Room. No lure line before the first attack. A player examining an item still needs a chance to react, so defer the ambush until normal control returns. Never require an optional clue to be noticed.

### D5. Give Jay half the job

Put two manual handles on the corridor face of the U06–U11 door, within sight of each other. Katie takes the free side and braces. Jay holds Interact on the other. Move the linkages as hands engage, then the central latch as both bear down. The player can start first. If either lets go before the latch catches, release the mechanism and allow an immediate retry. After it catches, the door stays open. No countdown, button sequence or second player.

Use a dedicated scene interaction. Generic panel jobs can start after a path timeout and cannot prove physical contact. Reserve both approaches, retry from a clear mark if blocked, and let Katie change sides if Jay occupies her mark. Never finish the job from across the room. Provide equivalent controller input, visible readiness and a clear cancellation path.

The second door at U11–U12 is already open. Katie lets Jay lead and remains clear of its travel. Once Jay is fully across, the hull shudders in sync with the Episode 3 booth flood and this door drops. Let Katie finish telling Jay she will try Muster. Their exchange ends normally. She leaves along the still-open U11 route. Later calls can go unanswered. Okafor only becomes available on the Laundry intercom after the relay handoff.

### D6. Restore stable outcomes

Keep story progression, one-off scares, search results, chosen return changes and comments with the checkpoint. Restore the pre-latch state with both handles free, and the post-latch state with the first door open. Explicitly place Katie on the passage side after separation and suppress automatic regrouping. Rebuild fixtures from saved state without replaying impacts, lines or rewards. Clean up listeners, holds and temporary actors on restart and disposal.

## Risks / Trade-offs

- **Optional exploration delays the shared timeline** → Synchronize the radio and shudder to story events. Check a direct run and a long search independently.
- **A safe lounge becomes an exploit or a trap** → Bound pursuit to the residential combat area. Keep the threshold passable in both directions and prevent enemies from stacking there.
- **Two Priyas or two Katies** → Select one scene owner before the first update. Release the window actor before the corridor encounter and keep the Plant Room prototype dormant.

## Migration Plan

Add the route behind `ud_quarters` with two later review starts. Keep the four art starts and original fight available throughout. Default missing room state to the authored starting state on older saves. If the route needs to be withdrawn, disable its starts and scene activation together.
