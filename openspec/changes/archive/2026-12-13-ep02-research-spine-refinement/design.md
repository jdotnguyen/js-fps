# Design

## Context

[The revised concept](research-spine.png) sets the target for the walk north from Dock Decontamination. Use its framing, warm light on dark steel, green trim and human scale. In the playable corridor, the two vault posts are staggered by one 4 m bay. W2 spans two cells across and nine along. W3 and W4 own the sealed glass facing W2’s open east edges. The south pane looks back into W9. These relationships determine what can be seen and heard during the breach.

![Approved Research Spine reference with helmeted guards](research-spine.png)

## Goals / Non-Goals

**Goals**

- Match the view at player eye height as closely as the existing room geometry allows. Keep people and destinations readable before and after the alarm.
- Give authors reusable pieces with independent dimensions and finishes. Demonstrate reuse with a second configuration in a fixture.

**Non-Goals**

- No changes to other episodes, room topology, vault access, the underlying dock palette, cinematic cameras, VO, mission logic or encounter timing.
- Keep the lab and office interiors for their own passes. The reference stays with the planning documents, outside the runtime assets.

## Decisions

### D1. Compose the corridor from independent pieces

Use existing kit definitions where they fit. Add missing pieces under `src/world/kit/` and register them in `src/world/registry.ts`. Supply dimensions in metres and transform them from local space with normal room placement. Use the repository’s grid and surface dressing standards. A single mesh for the whole spine would couple every doorway and fixture to this room. Changing the default shell would affect other episodes.

| Piece | Author controls | W2 use |
| --- | --- | --- |
| Rib with angled shoulders | Clear span, ceiling height, finish | Repeat at suitable grid seams, skipping conflicts with doors and lamps |
| Panel trim and window surround | Length or opening size, accent, optional lower grille | Recessed panel edges, fasteners and seafoam bands around the existing glazing |
| Suspended fascia | Label, finish, span and mounting height | TAG mark and RESEARCH WING across the south approach |
| Lane paint | Length, width, colour and wear | Two aligned yellow lines on the existing concrete |
| Service fittings | Existing tray, pipe, lamp and fixture options where possible | Group cables and pipes above the walking line and place caged lamps on clear wall bays |

Keep W2-specific choices in `src/data/episodes/ep02/levels/research_wing/rooms/W2.json`. The new pieces must work in a fixture with no episode state. Add no room checks in the level builder. Use the existing sign lettering and the research area display name for the fascia. Keep destination signs in their existing style.

### D2. Preserve the working surfaces

Dress the corridor face of each window, keeping one owner for glass, occlusion, collision and sound. Retain existing openings, visibility lists and W9’s one-way view. Keep vent grilles below the sightline to the analysts and the lab door’s view of the cart throw. Place a framed marine research illustration and maintenance plates in clear wall bays.

Keep the central 3 m aisle and 2 m door sockets clear. Include projecting ribs in clearance checks and use the existing collision convention for solid projections. Use the surface dressing offsets and layered floor marks so the existing blood trails remain on top. Preserve the original concrete sound and use local roughness and wear for floor highlights. A new reflective floor pass would add cost across a long sightline.

The owner approved narrower bays during implementation. Use a projecting steel base and a deep sill at Synthesis, then a shallow return where the cart comes to rest outside the office. Keep the connections live. The existing tiled floor supplied metal footsteps despite its painted concrete texture. The new deck uses the substrate for footsteps and gives the satin coating its own sliding friction, preserving the original cart travel.

### D3. Shape the existing light

Start with the nine ceiling fixtures, two pendants and eleven rotating beacons already in W2. Give fluorescent housings and black shades depth, then adjust the local falloff and contrast. Make caged lamps share the existing power state. Prefer lit diffusers under existing illumination over additional shadow lights. Keep the original slot bindings, alarm event, flicker and backup transitions. Use static kit merging, shared materials and existing texture budgets. Keep authored UVs on lettering and decals.

### D4. Let the scripted guards take priority

Both posts currently use `look: jay` and idle. Use an upright stance for Kerrigan on the east and a supported lean for Pruitt on the west. Try existing `lean_wall` or `lean_back` poses first. Keep feet on the deck and shoulders clear of the sliding leaves. Use local stance selection at the posts so the shared Jay model and other actors keep their defaults. A permanent pose would fight the existing talk, look and move commands. Let those commands take priority, including the intercept, return, screen inspection and keeper exits. Resume only at a valid occupied post. Derive this from actor and sequence state without adding a save flag.

### D5. Judge the room in motion

Capture a baseline before edits and repeat at the same viewport, quality, camera and warm-up interval on the private playtest build. Use `josh_spine` for the reference view and `josh_vaults` for both posts. Walk to the same floor seam on `josh_trails` and `jay_vaults` for comparable views across acts. Watch `josh_breach` from inside the lab. Compare frame times and draw calls at repeatable views, including the red sweep. Record the differences and investigate repeatable regressions before accepting the pass.

## Risks / Trade-offs

- **Illustrated symmetry could break movement** → Keep the existing staggered posts, triggers and door centres. Adjust rib spacing and sightlines to suit them.
- **Conflicting equipment history** → The current research-wing spec both forbids and calls for PPE racks. W2 currently has the steel transfer cart and two loose cases. Keep the live equipment list, throw IDs and resting poses unchanged. Defer reconciliation of the PPE clauses to a separate decision.
- **New relief could hide screens or blood** → Check close and oblique views, cart motion and restored debris. Move decorative parts first.
- **Repeated fittings could increase frame time** → Compare the same view before and after, consolidate material variants and simplify distant hardware before reducing visibility or changing the lighting model.
