# Design

## Context

The approved target is the Episode 01 painting *The Window Seat*. The latest playable baseline is the 45 cm spacing trial in `ep01-commons-spacing`. Its five approaches and coffee walk passed. The long sightlines, bright ceiling and scattered seating still leave the food, diners and booth too far apart in the entrance view.

## Goals / Non-Goals

Make the dining space feel small from Jay’s eye height. Preserve the squad’s walk, the handoffs and the quiet return through the room. Keep R02 as one playable room with the same five exits. Exclude changes to neighbouring rooms, global camera settings, episode progression and shared furniture defaults.

## Decisions

### 1. Move the walls and retain the thresholds

Trial a 4 × 3 cell dining space at X 18–34 m and Z 14–26 m. Lower the ceiling from 4.0 to 3.2 m. Keep the north entry, kitchen, Admin approach and short west connection in R02. Each square below is a 4 m cell. Labels indicate uses, not full-cell furniture.

```text
                                  Docking Ring
                                       ↓
                 x4        x5        x6        x7        x8
              ┌─────────┬─────────┬─────────┬─────────┬─────────┐
        z3    │ remove  │ remove  │ arrival │ galley  │ passage │ → Tag Admin
              ├─────────┼─────────┼─────────┼─ hatch ─┼─────────┤
Gallery ← z4  │ link    │ map     │ Jay     │ service │ passage │
              ├─────────┼─────────┼─────────┼─────────┼─────────┤
        z5    │ remove  │ diners  │ aisle   │ diners  │ passage │ → Hydroponics
              ├─────────┼─────────┼─────────┼─────────┼─────────┤
        z6    │ remove  │ booth   │ exit    │ tables  │ lounge  │
              └─────────┴─ blinds ┴────↓────┴────── blinds ─────┘
                                    Dive Bay
```

The dining space drops from the old hall’s 320 m² to 192 m². Including the four supporting cells, R02 occupies 256 m². Remove (4,3), (5,3), (4,5) and (4,6). The generated shell closes the new boundaries. Keep the door edges (6,3) north, (4,4) west, (8,3) east, (8,5) east and (6,6) south. Leave `doors.json` unchanged. Recheck the wall treatments, five portal skins, fixtures, light indices and door sign heights at the lower ceiling. Move the map prop and `commons_map` in `level.json` together from the removed west wall. Rehome displaced crew, wall props, interaction volumes and the notice board.

The geometry review considered a separate room wrapping the café. A sixth door would interrupt the entrance pan, change visibility and move scene participants across room boundaries. A bare rectangle disconnects existing doors. Keeping the four supporting cells avoids both problems. Build the galley enclosure as a finished, two-sided counter and wall assembly inside R02. Avoid duplicate wall tiles, extra visibility links or a new portal across the hatch.

### 2. Compose the walk before finishing surfaces

Block out the room using collision and head-height silhouettes. Looking south from the entrance, the serving return runs into the left foreground, a two-seat table catches the eye, seated colleagues form the middle distance and the empty olive booth sits to the right of Dive Bay. Preserve the diagonal view into the lounge. The player should see these layers on the way to the booth at normal field of view. Compare the pan at the same story beat and capture fixed player views wherever the old position still has floor. Label a relocated camera explicitly.

Use two- and four-seat round timber tops, close groups of chairs and an open centre aisle. Reserve the booth for two. Give the lounge its own rug, lamp, reading shelf, photos and trailing plant. Use existing or original material, no downloaded imagery. Keep the human scale and leave deliberate gaps between groups.

### 3. Build the kitchen around the exchange

Place the opening toward the dining room and give Bram a side passage to the squad. Keep a continuous counter edge for their lean poses. A full barrier across the handoff would put the mugs through steel. Check the sightline from `kitchen_stand` before adding the urn, pans, stacked plates and folded towel. Keep coffee, radio and notice interactions accessible from the public side.

Move the cook, machine, turn, serve and counter anchors with `cook_to_giles`. Check the dock arrivals, pan targets, visitor and Priya marks, `cp_intro`, triggers and exit to the Gallery. Preserve the existing names. Follow `intro_shift_change.json`, `commons.json`, `rounds.json` and `quiet_restore.json` through the actual actions. Keep flags, shot order, dialogue and timing unless a demonstrated reach issue needs restaging. Confirm that the offers work with manual acceptance and the six-second timeout.

### 4. Bring morning light down to the tables

Keep the skyline a simulation at station depth. Align the blinds, warm floor stripes and light on both booth cushions. Let the pendant pools pick out faces, cups and wood. Reduce the visual dominance of the overhead panels without losing sign legibility. Lower the acoustic baffles and fixtures only as far as walking headroom permits. Compare the room from both sides in motion, including after the TV comes on.

Add Episode 01 kit entries in `src/world/episodes/ep01.ts`. Reuse existing finishes and daylight helpers where suitable. Other rooms use the same furniture helpers. Preserve those exports and defaults. Each chair gets its own collision and seated spot, grouped by table. Keep the booth out of ambient bookings. Retain the existing crew count and the two overheard groups.

## Risks / Trade-offs

- **Congestion.** Check a continuous 1.2 m route between all approaches, the 1.2 m NPC exclusion in front of doors and actual passage with crew in motion. Keep the central walk near the trial’s 3 m width where possible. Adjust seating and the serving return first if they conflict.
- **Lighting and visibility.** Recheck window edges, the Tag Admin glass connection, the Gallery seal, ceiling seams and the emergency lighting state. Compare the prior captures under matching quality settings. Record changes in draw calls, triangles, frame times and stalls.
- **Shared edits.** Codex integrates R02, episode registration and the final review. Opus 5.5 owns the geometry and staging audits in separate contexts. Exchange a cell list, anchor requirements and test results before merging edits. Keep one writer per file.

## Migration Plan

Capture scratch saves from the previous layout before changing cells. Saves contain player coordinates as well as a checkpoint id. Test a removed corner, the future hatch, a valid position and a later visit. Preserve valid positions. If existing restore logic cannot place an affected player safely, scope recovery to invalid old Commons positions using a reachable R02 landing while preserving story state. Never alter personal save slots.

Keep the prior room and linked data together for comparison. Accept the smaller room only when the composition, traversal, restore and performance checks pass. If the trial fails, retain the baseline for play and record the specific conflict before extending the room or moving any neighbouring door.
