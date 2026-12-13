# Design

## Context

The approved D1–D4 views extend the Off Duty approach in `ep04-upper-deck-art`. The `ep04-crew-quarters` change already owns interaction and return behaviour. U07 and U08 occupy four grid cells each, U20 one and U09 two. Their five door connections include the scripted U09–U13 service passage. The current encounter can leave that door ajar. A concept image shows one moment in this sequence.

## Goals / Non-Goals

Make each room identifiable at standing height, through a doorway and close to its keepsakes. Preserve readable routes with post effects disabled. Keep the court, lounge, story, actor animation, inspection renderer and door mechanisms under their existing owners. No new imports from other episodes, physical bodies, image assets or global rendering features.

## Decisions

### D1. Compose around the existing openings

Keep the cells, deck, ceiling slot order, door sockets and actor marks. Use the approved reverse angles for the three cabins as well as the normal entry views. Frame the actual U06 gallery, accepting its real elevation where the paintings differ. Keep room-side trim outside the door envelope and leave at least 1.2 m along the main routes and around objective interactions. A second decorative doorway or painted gallery would give false directions. Follow the modular grid and surface dressing standards for separation, texture scale and grouping.

### D2. Shape the fabrics and light for each occupant

Refine the seeded sheet, drape, pillow and curtain geometry in the residential kit. Keep a supported patch under the paperback, crease the linen around it and bunch the heavier blanket at the foot. Give Priya a distinct depression and crumpled coverlet with soft striped socks draped over the lip. Preserve the gather side, moving edge marker and fully closed coverage. Use real relief for silhouette and restrained material detail for weave. A flat photograph would break as Jay walks past.

Use the existing lamp and television slots and independently switched fixtures. Carry a narrow cool diagonal across U08’s checked floor and bed using aligned surface shading in room coordinates, independent of Priya’s lamp. Avoid a shadow-only effect that vanishes on Low. Keep light out of the adjacent rooms and avoid bright surfaces when a switched source goes dark.

### D3. Keep one instance of every interactive object

Use the existing examination IDs and adjust their resting transforms to match the finished supports. The shared renderer currently supplies a closed bookmarked book and a complete-looking small model. Stage the unfinished reading and model work with surrounding objects such as plans, loose ribs and a spare mast. Direct changes to the book or model mesh belong to integration in `src/render/examine/objects/keepsake.ts`. Static duplicates would remain visible during examination.

The base `ud_cabin_bed` and `ud_cabin_desk` definitions live in `upperResidentialLounge.ts`. Preserve them and the lounge export. Add U20-specific furniture or dressing through the existing `UPPER_RESIDENTIAL_PIECES` collection in `upperResidential.ts` when the current silhouettes cannot carry D3. Use unique IDs, retain the working desk fixtures and preserve their travel and light attachment. Keep common finishes and exported helper signatures compatible with U06 and U19.

### D4. Keep the washroom passage usable

Shape rolled enamel rims, taps, traps, condensation, curtain rings and weighted hems around the clear centre of U09. Use restrained local steam above the wet stall and a wet checked finish with a flush drain. Keep the visual cue for the service lock on fixed framing, outside the leaves. A bar spanning the opening would intersect the scripted movement. Leave both shower and encounter positions clear.

## Risks / Trade-offs

- A detailed fold can cover a keepsake or its prompt. Check at normal eye height with each curtain open, moving and shut. Preserve the fixture node, reversible state and named supply contents.
- Extra fabric detail can multiply across stacked bunks. Spend subdivisions near the player, reuse finishes, merge static surfaces and keep only moving parts separate. Avoid per-frame mesh allocation.
- A clear centreline can hide blocked door edges. Check actual clearance on both sides and the existing navigation routes. Review all four views in the coordinated private Episode 4 session using `ud_bunks`, `ud_quarters` and `ud_quarters_return`.

## Migration Plan

Ship the four room definitions with their residential kit changes. Existing fixture IDs, flags and anchors require no save migration. Revert the room and kit changes together if integration uncovers a regression.
