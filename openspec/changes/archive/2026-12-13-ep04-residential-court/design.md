# Design

## Context

The Upper Deck uses 4 m cells. U06 currently spans x=5…14 at z=0 on deck 1. U19 occupies two cells south of it. The existing `crew-quarters` flow uses the north corridor for Katie’s following path, a hall pursuer, the return encounter and the two release handles. The controller also checks distance to the old U19 door twice. The [approved views](proposal.md) show one connected volume from three positions.

## Goals / Non-Goals

Keep the campaign route and residential interactions intact while making the three views explorable. All new geometry belongs to Episode 4. The gallery cabins are closed fronts. This adds no playable rooms, story gates, new save state or shared kit behaviour.

## Decisions

### D1. Retain the north route and move the lounge south

Keep all original U06 cells and add x=9…11, z=1…3. The court including its north passage spans world x=34…46, z=−2…14. U19 takes x=9…11, z=4…5, world x=34…46, z=14…22. Both stay on deck 1 at y=4. Leave x=12…13 south of the passage unused by Area C. This fits between U10/U10C and U20/U05 without extending to U02. Moving the lounge lets it overlook the long axis of the court. Keeping the old door would put a wall across the entrance to the seating.

Episode integration replaces only this record in `doors.json` and keeps the remaining U06 sockets unchanged.

```json
{ "id": "D_U06_U19", "kit": "pressure_slide", "between": ["U06", "U19"], "cell": [9, 1, 3], "rot": 180, "state": "open" }
```

The opening centres on **(36, 4, 14)**. Move both horizontal threshold checks in `src/app/upperDeck.ts` from (36, 2) to (36, 14), preserving the room check and the distinct shelter and retreat distances. Restrict proximity to the lower deck so the gallery above the door cannot grant refuge. The new `u19_threshold` mark sits inside at (36, 4, 14.7). Place `u19_katie_look` off the door axis near (37.5, 4, 15.8). Reposition `u19_sofa` with its seat. Retain the U06 marks, `hall_locker`, west release space, and clear routes along z=0 and z=0.7, including the hall spawn and retreat approaches.

### D2. Build the height changes within U06

Use a 7.2 m U06 shell with the gallery floor at world y=8 and ceiling at y=11.2. Keep the approach wings low with local ceiling heights and close the exposed ends above them. The loader sizes door frames to the taller room. Finish the upper faces without intruding into door openings. A separate upstairs room would require additional portals and would split the encounter’s room identity.

Replace only the two floor tiles at (10,1) and (10,2) with a joined inset at y=3.55, three 0.15 m rises back to the checker deck and closed reveals on every edge. Use the east aisle for the entry steps. Retain the room’s normal floor origin so the existing doors, props and anchors stay level. An overlay on a normal floor would leave a false collision surface across the pit. Place the curved ochre seats, rug, round tables, chess game and red throw inside the inset. Keep the long path north of z=2 free.

Run the guarded gallery stair up the west side of the pit, approximately x=36.6…38, z=5…11.5, rising south to the gallery over the lounge windows. Leave the west aisle under the gallery clear to the door. Use treads and walkable colliders within the 0.35 m step limit, with a matching opening in the gallery deck, full standing clearance and a continuous guard above jump reach. Build the curved corners with segmented rail and deck collision. Repeat cream pressure frames, numbered petrol cabin fronts with distinct brass digits, glazed transoms, amber sconces and a wood rail. The stair up serves the cabins. Direct Commons signage to the existing U10 entrance at (32, 4, 2).

### D3. Give the lounge real windows and usable furnishings

U06 owns `wall_glass_partition` on `10,3,s` and `11,3,s` with rounded cream surrounds. U19 opens `10,4,n` and `11,4,n`. Declare mutual `visibleFrom`. One owner keeps the upper wall closed and preserves standard pane collision, acoustics and portal visibility. A screen would lose parallax and hide actual movement.

From the east end of the lounge look west with the north windows on the right. Centre the pool game and twin green shades near (41, 4, 17.3), with room for cues. Keep the attached sink, cupboards, mugs and kettle against the south wall. Place the sofa, tape shelf and cooking show on the CRT toward the west, with the lamp and `ud_doubles` photograph within reach. Keep the arcade, tournament board and simulated beach on secondary walls outside the principal view. Preserve `ud_pool`, `lounge_tv` and `lounge_lamp`, including their independent light, sound and restore behaviour. Keep the programme local to the lounge so bunk TVs retain their existing static.

### D4. Keep ownership and lighting local

Export `UPPER_COURT_PIECES` from `src/world/kit/upperCourt.ts` for the integrator to spread into `src/world/episodes/ep04.ts`. Add lounge-only work to `upperResidentialLounge.ts` via the existing residential export. Use the two room JSON files for placements, fixtures, light bindings and anchors. Reuse residential finishes and merge repeated opaque detail. Use a luminous gridded diffuser with a few failed panels over the void and a small number of real light pools. Individual panel lights would enlarge the shadow budget across linked rooms.

## Risks / Trade-offs

- The fixed Security Hall door opens onto the east approach → compose C1 where the passage widens near (45, 4, 0.6), with the sightline southwest. Check the reveal from the actual doorway as well.
- A pathfinder may find a detour around an obstruction → check direct north clearance as well as navigation to both optional levels and Katie’s mark.
- The gallery overlaps the lounge entrance in plan → check refuge at both heights and both former and current threshold positions.
- Windows and a higher room expose more surfaces → check for missing backs, light leaks, portal flicker and floor seams from all three views.

## Migration Plan

Integrate the room pair, kit registration, door and controller checks together. Keep IDs and checkpoint anchors stable. If rollback is needed, restore those changes together so threshold logic and geometry agree.
