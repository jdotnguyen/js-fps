# Surface Dressing Standard

> How textures, trim, decals and props are placed on `js-fps` rooms.
> Companion to [modular-grid-standard.md](modular-grid-standard.md) (geometry and scale).
> Status column: **live** = enforced in code today, **rule** = follow by hand until tooling exists.
> A `slice01` room is dressed in its own file, `src/data/episodes/ep01/levels/slice01/rooms/<id>.json`
> ([where a level is authored](modular-grid-standard.md#where-a-level-is-authored)).

## 1. UV contract

| Rule | Status |
| --- | --- |
| Static kit geometry gets **world-space box-projected UVs** in `AoMergeBuilder.build()` (`kit/merge.ts`). Textures run continuously across tiles, trims and bevels; they do not restart per piece. | live |
| Projection axis is chosen **per triangle** from its face normal (bevelled `rounded()` pieces never smear). | live |
| U is signed by facing: every wall reads left-to-right from in front of it, floors read upright from above. Opposite walls are never mirrored. | live |
| Only materials whose map **repeats** (`wrapS = RepeatWrapping`) take world UVs. Canvas textures, signs (`signDanger`), screens, decals and anything `transparent` keep their authored UVs. | live |
| 1 UV unit = 1 m for photo slots; the loader applies `repeat = 1 / metersPerTile` (`render/tex/manifest.ts`). Procedural `hazardClean` and the grating fallback use 0.5 m (`WORLD_TILE_METERS`). | live |
| The `tile` argument of `slab()` / `boxUv()` only matters for geometry that is **not** merged through `AoMergeBuilder` (e.g. `demoRoom.ts`). | live |
| Imported GLB room shells keep their own UVs. Author them in Blender at the same texel density (§2). | rule |
| Check with the 1 m checkerboard (`?checker`, or the Level overlay toggle). Squares must be square and continuous on every surface you touched. | rule |

## 2. Texel density (rule)

- Target **512 px per metre** at the `high` texture setting (a 1024 px image over `metersPerTile = 2`).
- Hero surfaces the player stands near (kitchen counters, security desk, Lab B glass frames): up to 1024 px/m.
- Floors and ceilings may drop to 340 px/m (`metersPerTile = 3`, the concrete slots).
- Do not change `metersPerTile` to hide repetition; break it up instead (§4).

## 3. Wall bands (rule)

A 3.2 m wall reads as three bands, never one flat surface:

| Band | Height (m) | Material source |
| --- | --- | --- |
| Kick / skirting | 0.00 – 0.25 | `steelBrushed` kick plates. Reserve warning paint for moving edges and exposed drops. |
| Main panel | 0.25 – 2.40 | `palette.wallMain` |
| Upper / service | 2.40 – ceiling | `palette.wallAlt` (pipes, cable trays, vents live here) |

- The 2.40 m line matches the door head (`DOOR_H`), so band seams line up with door frames.
- Main-panel seams fall on the 2 m grid (half a cell); never on arbitrary offsets.
- Choose materials per **area palette** (`kit/palettes.ts`), not per piece. Use a per-piece `params.material` override only for a deliberate accent panel (at most one per wall).

## 4. Breaking repetition (rule)

| Tool | Where it goes | Budget per room |
| --- | --- | --- |
| Grime / rust decals (`paintedDecal`) | Floor-wall joins, under vents and pipes, below light fixtures | 4–8 |
| Stencils (`stencilDecal`) | Beside doors, on bulkheads, floor arrows at junctions | 1–3 |
| Blood (`bloodDecal`) | Only where a story beat happened | as scripted |
| Accent panel or material swap | One wall per room, facing the main entry | 1 |

- Place decals **by rule** (corner, under fixture, beside door), never by uniform random scatter.
- Decals sit ≥ 0.004 m proud of the **frontmost relief** of the surface under them (panels, plates, trim rail, skirting; pilasters when a stamp cannot clear them), not of the backing plane (grid standard §3), and use `polygonOffset` only as a tie-breaker. A wall `blood_decal` gets this from the kit: the level hands it the wall tiles of its room (`wallDecalLookup`, `src/world/kit/detail.ts`), so the room data needs no hand-tuned depth.

## 5. Prop placement (rule)

- Props **belong to a wall or an anchor**: desks, lockers, shelves and crates go against walls; free-standing props group around a focal object (table, console, tank).
- Place in **clusters with a purpose** (desk + chair + terminal + mug), 2–4 clusters per room, not singles spread evenly.
- Keep a **clear 1.2 m path** between every pair of doors and around objective interactables (squad pathing needs 2 capsules side by side).
- Face clusters toward the room's focal point or entry, so the first view from the door reads as composed.
- Rotate within ±5°, not randomly; snap the rest to the 0.25 m sub-grid.
- **Climbable tops in combat spaces.** Jay can jump onto any top 0.35–1.00 m high with 1.75 m of headroom above it (desks, counters, tables, crates; `openspec` player-movement spec), and enemies cannot follow him up (they climb 0.35 m). Keep such tops out of a fight's footprint, put something low over them (a cabinet, a shelf), make them taller than 1.00 m, or accept that Jay can stand there. `src/world/slice01JumpTops.test.ts` lists every one in slice01.

## 6. Keeping draw calls down

The level tests report each room's draw calls and triangles but no longer fail on a fixed count (`render-quality` spec). The gate is the 30 fps floor (1% lows) at High in the heaviest scenes. These rules keep rooms cheap anyway.

| Rule | Status |
| --- | --- |
| Flat paint colours (`plain()` in `kit/slice.ts`: wood, fabric, ceramics, leaves, food...) opt in with `userData.flat` and merge into a few shared white materials per roughness bucket (0.2 / 0.35 / 0.5 / 0.65 / 0.8 / 0.95, metal 0 / 0.5, per side). Their colour rides in the vertex colour (x baked AO). A new prop colour costs no draw call. | live |
| Static glows (`glow()`: LEDs, heat lamps, pendant bulbs, under-cabinet strips) opt in with `userData.glow` and share one emissive material per room (colour x intensity in the vertex colour). Anything that animates or flickers keeps its own `fixtureMaterial`. | live |
| Still one call each: every claimed light slot (diffuser + light shaft + its glow, about 3), every canvas screen / poster / menu, every window (glass, abyss backdrop, seabed), vending machines (panel + logo). Budget those first. | rule |
| Opaque canvas decals (`transparent = false`) must also set `depthWrite = true`, or the frame behind them can draw over them. | rule |

## 7. Definition of done for a dressed room

1. Checkerboard pass: no stretched, mirrored or restarting squares.
2. Screenshot from each entry door at eye height (1.62 m), with and without post-processing (`?nopost`).
3. Decal and cluster counts are inside the §4 and §5 budgets.
4. `npm test` and `npm run typecheck` pass.

## 8. Shadow lights, sway and patterns

Shadow lights are the room's most expensive light and its strongest mood (`render-lighting` spec). The pool holds 0 on Low, 2 on Medium and 6 on High, of which 1 on Medium and 2 on High can project a pattern. Spend them on lights the player looks at and on pools where people and furniture throw shadows.

| Field | Where | Values | What it costs |
| --- | --- | --- | --- |
| `shadow: true` | a room's `lights` entry | boolean | Takes a shadow spot while it ranks high enough: its lit area in view first, then the current room, then nearest. It keeps its spot for 0.5 s after being outranked, then the shadow fades over. A cached shadow redraws only while something moving is under it. |
| `cookie` | a room's `lights` entry (with `shadow: true`) | `grille`, `fan` (turns), `cracked` | Shows only while it holds a patterned spot; otherwise the light casts a plain shadow or lights evenly. A `fan` redraws its shadow every frame. |
| `sway` | `pendant_light` params | `true` (0.06 rad) or an amplitude in radians, up to 0.4 | Each swaying bulb's cable and shade are one unmerged group: about 3 more draw calls per bulb. Its shadow redraws every frame while it swings. Shots nearby, shots passing the shade and the `lightJolt` sequence action knock it harder. |

Rules:

- Opt in every light that casts real light (every one without `pool: false`). High shadows every opted-in light in view through the shadow atlas; Medium hands its 2 shadow spots to the best-ranked ones as the player moves, and Low shows none. A glow-only light (`pool: false`) casts no light, so it takes no shadow.
- A room joined to busy neighbours raises the level's peak (the most opted-in lights one room and the rooms linked to it can show), which sizes High's atlas. Measure a room that pushes the peak at High against the render-quality frame-rate floor.
- Give a pattern to a light whose pool the player sees from far away (the grille over R03's stage). Keep patterns off lights that hand over often.
- Sway is for hanging lamps in calm rooms and for lamps the story knocks. Do not sway every lamp in a room: one or two moving pools read as alive, a whole row reads as an earthquake.
- Check a room with the `?debug` lighting overlay (Level folder): green cones hold a shadow, yellow ones are fading, blue rings are fill lights, red crosses got no light. The HUD line shows how many shadows were redrawn this frame.

## 8. Door signs (`door_sign`)

A `door_sign` is a clean wall panel that names where a door leads. The Commons (`R02.json`) has one over each of its five doors. The kit lives in `src/world/kit/signage.ts` with `freight_sign`; both use the one official Thalassa cyan, `#2fd3ff` (`THALASSA_CYAN` in `render/materials.ts`).

| Rule | Status |
| --- | --- |
| Place it on the room side of the wall, centred over the door, 0.03 m off the wall face. The panel is 2.1 m x 0.62 m, centred 3.08 m up: above the 2.4 m door head and under a 4 m ceiling. It is a wall-mounted prop (`WALL_MOUNTED_PROPS`), so `wallClearance.test.ts` checks it against wall ribs and trim. | live |
| Turn it so its local -z faces into the room: `rot` 180 on a north wall, 270 on a west wall, 90 on an east wall, 0 on a south wall. | rule |
| Give it only the door: `"params": { "door": "D_R02_R12a" }`. The level fills in the text at build: the title is the wing name of the room beyond the door (`areas` in `level.json`), and the sub-line is that room's `name` when it differs. A rename in a room file or in `areas` updates the sign, the map and `placeNames.test.ts`. An unknown door, or one that does not touch the room, fails loading. | live |
| `style`: `dark` (default) is cyan text on slate `#0b141a` with an off-white sub-line; `light` is black text on white. Optional `width`, `height` and `y` override the panel. | live |
| The title is 0.24 m high (at least 0.2 m) and breaks onto two lines before it shrinks. No grime, stencil or decal goes on a sign. | rule |

Example, the sign over the Hydroponics door in `R02.json` (east wall, so `rot` 90):

```json
{ "kit": "door_sign", "pos": [33.72, 0, 20], "rot": 90, "params": { "door": "D_R02_R12a" } }
```

It reads "Hydroponics" with "Hydroponics Vestibule" beneath. Every door out of the Commons has a different sign.

## 9. Aftermath dressing behind a flag (rule)

A room that changes after a story beat is dressed twice, and a flag picks one. Put `shownWhen` / `hiddenWhen` and `"swapUnseen": true` on each prop so a load restores it and it changes only while unseen (level-kit "Props shown by a flag").

| Piece | How |
| --- | --- |
| Fallen bookshelf | Place one `bookshelf` standing (`hiddenWhen`) and one with `"fallen": true` (`shownWhen`) at the same spot, both with the same `seed` so they are the same shelf. The fallen one lies on its back reaching about 2 m out from the wall, books spilled within 1 m, and blocks only as a 0.4 m solid. Keep the way to doors and bodies a metre clear of it. Add unreadable `papers` / `sheet` props round it with the same flag. |
| Bloodied glass door | Give a `glass_slide` door in `doors.json` `"params": { "blood": "<flag>", "bloodSeed": 11, "swapUnseen": true }`. The smears sit on each leaf and slide away with it. Spatter the frame and threshold with `blood_decal` props that carry the same flag: on the jambs and the wall beside the frame, never centred on the doorway, where a decal hangs in the air once the leaves slide away. A `blood` param on any other door kit fails loading. The research offices' door (Episode 2) keeps clean glass and uses only the spatter. |
| Spilled folders | `document` props with `"look": "folder"`, a different `rot` each, among the spill. |
