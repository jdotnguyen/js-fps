# Design

## Context

The [Upper Deck plan](../../../../docs/ep04-map.md) fixes the relationships between rooms. Only U09, U13 and U14 exist in `upper_deck`. The arm fight attaches whenever those rooms exist, spawns its actor during update and can speak before Jay enters U14. A camera teleport alone would leak that prototype into all four scenes.

Episode 1’s [station art change](../2026-12-12-ep01-station-art-overhaul/design.md) establishes a booth beside the simulated skyline. The older Upper Deck plan still describes sofas. The approved paintings resolve the seat in favour of the booth. The two episodes own separate levels.

## Goals / Non-Goals

Build usable rooms at body scale with the view, material response and light of each painting. Each approach must work with the ordinary player lens, collision and quality controls. Keep the existing debug encounter intact. Leave the complete connecting route, Katie’s squad behaviour, scripted fights, new audio and campaign checkpoints for the story work.

## Decisions

### D1. Start at the threshold

Add four named starts to the existing debug jump flow and dispatch them in an Upper Deck module. Select the review state before the first simulation tick. Suppress the prototype's spawn, timer, voice and door changes only for these starts. Stage at most one noncombat Priya per review. Reset and dispose that actor, pending cues and any camera hold with the scene. A separate sandbox would miss the actual player lens, material settings and room visibility.

Use real rooms in `src/data/episodes/ep04/levels/upper_deck/`, with room files, layout cells, anchors and doors per the map. Build U06 with U07 and U10, U11 into U12, and U15 into U16. Cap unfinished exits at their mapped sockets and keep the links to the prototype closed. Preserve its west start and access to the Washroom. Integrate scene behaviour through registered set pieces and episode sequences. Do not add room cases to the level loader.

### D2. Match the view before detailing the room

Use the four originals linked in [the proposal](proposal.md) as side-by-side references. The gallery pictures stay outside the runtime world. Block the entry, subject and backdrop first. At 1.62 m eye height and normal FOV compare silhouette, occlusion, relative scale and empty space at 16:9. Walk to either side before committing to detail. A fixed projection would flatten the reveal as soon as Jay moved.

| Start | Near the camera | Main subject | Far layer and light |
| --- | --- | --- | --- |
| `ud_bunks` | Cream hatch, open olive curtain on the left | Amber reading lamp over the book, pillow, watch, family photos and slippers | Closed berths, bench, lockers and CRT blue on worn checkered flooring |
| `ud_window` | Dark metal reveal and grime at the edges of the pane | Priya on the left cushion facing the empty right seat, green mug and single yellow pendant | Dive Bay door, blinds, artificial golden skyline, abandoned tables and a tipped chair |
| `ud_laundry` | Folds and reflective cuffs in the flashlight, rail receding on the left | One pair of familiar shoes below overlapping hems | Dryer glass, linen trolley, drains, black pipework and a dim blue reflection |
| `ud_operations` | Amber step lights leading into two curved console tiers | Desk lamp and Priya against the central shaft on the diagram | Backlit navy panel, pale technical linework, status lamps, four clocks and hanging fixtures |

### D3. Build the stair view from both ends

U10 drops half a flight from Deck 2 onto a landing at +2 m. The standing eye is at +3.62 m. Start with the planned 1.5 m pane at +2.9 to +3.7 m on the shared edge opposite R02 cell `8,3,n`. Check the sill, header, clock and GALLEY sign from both episodes. Place a matching dark recess in Episode 1 and use its final booth location to compose the view from U10. Reuse the booth kit and screen treatment. Author a reduced, view-only Commons in Episode 4 with reciprocal glass visibility, solid glass collision and finished edges. Never load Episode 1 alongside it.

The painting is closer to the booth than the planned roughly 14 m sightline. Use framing, contrast and controlled foreground clutter to preserve recognition from the real landing. Avoid enlarging Priya or silently changing the field of view. Settle once on her normal seated profile, hide the left side, dip the room lights, remove her under cover, then return control. Do not replay on a second approach. Leave the opposite seat visible throughout the reveal.

### D4. Reveal the shoes beneath the uniforms

Use the proposed 16 × 12 m laundry footprint. Give the nearest garments modelled folds, hollow sleeves and cuff openings. Vary hanging heights and spacing while batching repeated rails, hangers and distant garments. A solid curtain of alpha cards would lose the gap beneath the clothes and fail under a moving flashlight. Stand the arm-stage character behind a crossing row, dressed as usual, with both shoes on the same deck as the dryers. Check the actual hem clearance from the aisle. Keep this an environmental study without attack logic. In the story this is the first area eligible for Okafor’s remote intercom help after the relay handoff. No physical companion or earlier guidance is implied.

### D5. Fit the command floor to the doors

Begin with the proposed 20 × 20 m, 7 m high U16. The lock enters at the north end of the west wall. Keep that socket and a diagonal sightline to the desk and board from the threshold. Turn Jay along a short perimeter landing to reveal the central aisle looking east. Fit the illuminated diagram on the east wall clear of the southeast walkway exit. Keep the southern return to Muster open to approach. Use a low central floor with raised perimeter sections, finished risers and matching walk surfaces. Check transitions against the deck elevation at all doors.

Use repeated arc segments for the desks with walnut trim, recessed instruments, cream enamel, small amber lamps and dark carpet. Draw the habitat section as one backlit graphic on a physical board, reconciling the diagram with known station geography. Use the painting for scale and visibility. Stage the chest-stage Priya behind the duty desk with her own face still visible. Align the desk and shadow to obscure the changes from the approach. Preserve her approved model when seen from the side.

## Risks / Trade-offs

- **Conflicting work on R02** → Coordinate with the Episode 1 change before touching its window. Recheck the occupied and empty seats together and preserve breakfast traffic.
- **Tight lanes or unsafe tops** → Keep 1.2 m clear between obstacles on through routes and 2.4 m clear in corridors. Check console tops, stairs, curtain gaps and collision against the visible boundaries. Keep proposed fight-room sizes adjustable until movement checks pass.
- **Excess cost or lost contrast** → Merge static parts, share materials and reserve shadow lights for focal objects. Inspect the brightest and darkest views on Low and High, with post-processing on and off. Measure High 1% lows against the 30 fps floor before accepting the busiest views.
- **A single flattering screenshot** → Record each approach, the matching frame and a reverse or lateral view. Log visible departures from the reference and correct the largest one before accepting a room.

## Migration Plan

Land the debug isolation first, then review the residential pair, Laundry and Operations independently. No save migration is needed. If a room regresses the prototype, withdraw its jump, staging and connected room data together, preserving the original three rooms and gallery.
