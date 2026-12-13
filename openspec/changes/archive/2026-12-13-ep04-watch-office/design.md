# Design

## Context

The Episode 2 stage uses the same plan as U04 and U05 translated by [48, 4, 8] into the playable world. Its renderer substitutes a dedicated enamel workstation for the generic monitor desk and connects six camera views. Episode 4 already has the desk and bank feed IDs, radios, blood marks, displaced chair, locker, open vault and lights. The opening controller owns Novak, Katie, the two interaction boxes, door states and checkpoint.

## Goals / Non-Goals

Match the approved compositions at player height and when moving around the rooms. Preserve the collision envelope, interaction sightlines, signs and hatch travel. Keep the Episode 2 stage, shared kit, `upperOpening.ts`, doors, narrative and saves outside this change.

## Decisions

### D1. Fit the existing plan

Keep U04 at 4 × 12 m and U05 at 8 × 4 m, both 3.2 m high on deck 1. Keep U04's east Muster entry, west office slide and north Crew Quarters exit. Use the room layouts and local trim around actual door openings. A second scenic portal would compete with the moving leaves, status panels and signs. Use the existing hall entrance anchor and the west end of the office for comparison. Check B1 after the Crew Quarters exit unlocks as well as on arrival.

### D2. Separate playable geometry from the film

Export `UPPER_OFFICE_PIECES` as a collection of `PieceDef` from `src/world/kit/upperOffice.ts` with unique `ud_office_` prop IDs. Use `wall_ud_office`, `floor_ud_office` and `ceiling_ud_office` for the structural tiles so the loader recognises their prefixes for occupancy and wall decals. Episode integration adds the collection to `src/world/episodes/ep04.ts`. Use shared kit primitives and Episode 4 helpers. The cinematic stage and other episodes' registered office pieces would pull unrelated code into a scoped build.

Use the film's enamel, drawer fronts, controls, keyboard and binders as visual references. Keep the desk top at 0.825 m above the floor for both radios and existing stains. Match the stock desk collision and retain the named dynamic screen. Fit a static signed cabinet around the existing bank, keeping every screen aperture clear.

### D3. Resolve differences between the paintings and play

Keep `ud_hall` on static and `ud_bank` with zero-based tiles 2 and 4 down, the other four on empty corridor views. Preserve the shared screen updates without installing cinematic camera renders. Keep `ud_vault` unchanged at [50.65, 4, 9.4] facing north. Seen head-on, the hinge is on the viewer's left and the marked reader on the right. The stationary open leaf, empty clip, approach, locker and Novak's position take precedence over the painting. Use local light slots and visible fittings for amber, cool and emergency light. Global exposure changes would spill into adjacent rooms.

## Risks / Trade-offs

- Added detail could block the desk glass or the way past the safe → keep trim within existing profiles, compare collision bounds and inspect both directions in play.
- A narrow angle can hide overlapping surfaces → inspect jambs, signs, screen rims and stains off axis on Low and High. Merge static geometry by material and keep only active glass dynamic where possible.
- Reference images show an empty set and an open north door → retain the current story state at each visit and compare the unlocked route separately.

## Migration Plan

Land the room references with episode registration and the local kit. Reverting those together restores the previous dressing without save conversion.
