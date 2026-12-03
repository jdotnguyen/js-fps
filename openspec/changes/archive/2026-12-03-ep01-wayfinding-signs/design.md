# Design

## Context

See proposal.md for motivation. Current state that shapes the approach:

- **How markers are resolved.** `Guidance.render` (`src/game/guidance.ts:289-310`) resolves each active objective to a position (`targetOf`, `:319`) and target rooms (`targetRoomsOf`, `:276`). It then asks `resolveWorldMarker` (`src/ui/wayfinding.ts:126-188`) for one marker, either `target` or `door`.
  - The door case already runs a multi-source BFS and points at the first door of the shortest route at any distance (`wayfinding.ts:150-163`).
  - The `hud-wayfinding` spec still describes a one-door-hop gate. This change rewrites the spec to match the code.
- **How markers are drawn.** `WorldMarkerHud` (`src/ui/hud/worldMarkerHud.ts`) projects each marker into a DOM element and hides it when it falls outside `|x| > 0.96`, `|y| > 0.92`, or behind the camera (`:43`).
  - Styles: `src/ui/styles/hud.css:218-246`. Required markers are `#39ffd0`, optional ones `#ffc95c`.
- **Objectives target points, not objects.** An objective target is `room:`, `door:` or `anchor:` (`src/data/types/objectives.ts:31-32,52`). Anchors are bare points; for example, `hydro_log` at R12b sits over a `hydro_workstation` prop.
  - Static props are merged per room and material (`src/world/kit/merge.ts`; `PieceBuilder.dynamic` in `src/world/kit/types.ts:305` is the opt-out). So a placed prop usually has no Object3D of its own at run time.
  - Props have no `id` field. A few kits read `params.id`, for example `wall_terminal` and `battery_dock` in R11.json.
  - Pickups have ids in `level.json`, for example `P_sample_case` and `S_shotgun_pickup`.
- **Light and bloom limits.** The real-light set must stay constant in play (`render-lighting`, "The set of real lights stays constant during play"). Bloom runs only on Medium and High (`post-processing`, "Bright surfaces bloom on Medium and High").
- **The sign kit lives in an episode file.** `freight_sign` is defined in `src/world/kit/freight.ts`: `cleanSignMaterial` at `:156`, `freightSign` at `:204`, and its registration at `:2505`.
  - It draws canvas text with a slate panel, a white title and an accent sub-line. Its "cyan" is `#42e4f0`.
  - Three Episode 2 rooms use it.
  - The in-progress change `ep02-freight-storage` also edits `freight.ts`.
- **Cyans in use today:**

  | Value | Where | Saturation (HSV) |
  |---|---|---|
  | `#2fd3ff` | `glowCyan`, `src/render/materials.ts:106` | 0.82 |
  | `#39ffd0` | HUD markers | 0.78 |
  | `#42e4f0` | freight sign | 0.73 |
  | `#4fd6d0` | `TAG_COLORS.accent`, `src/render/logo.ts:16` | 0.63 |

- **The Commons.** R02 Commons is 4 m tall. Door openings are 2.4 m (`DOOR_H`, `src/world/kit/types.ts:22`), which leaves about 1.6 m of wall above each door. R02 has five doors, from `levels/slice01/doors.json`:

  | Door | Leads to | That room's area |
  |---|---|---|
  | `D_R01_R02` | R01w Docking Ring Walk | dock |
  | `D_R02_R03` | R03 Observation Gallery | gallery |
  | `D_R02_R12a` | R12a Hydroponics Vestibule | hydroponics |
  | `D_R02_R13a` | R13a Wet Vestibule | dive_bay |
  | `D_R02_R14a` | R14a TAG Reception | admin |

- **Names on the map.** The map labels known rooms with `name.toUpperCase()` (`src/ui/mapScreen.ts:512`). There are no wing display names anywhere. Objective titles use loose place prefixes ("Dive bay:", "TAG admin:", "Departure Bay:") that do not match any map label.
- **The lab-wing objective flow:**
  - `drop.json:551` sets `obj_survive_lab`, which has no target or area.
  - `action_contact.json:28` (`contact`) sets it again.
  - `cover_me` sets `obj_hold_door` (`:342`), sets `cover_done` (`:516`), completes both objectives (`:521`, `:525`), then takes `cp_cover_done` (`:529`).
  - `sec_glass` (`action_security.json:3-6`) starts on `trigger:r07_enter` and requires `cover_done`. It can be held, so it can start the instant `cover_done` is set (`sequence-triggers`).
  - `ObjectiveTracker.complete` starts an objective if needed and is a no-op on a finished one; `set` is a no-op on an active or finished one (`src/ui/objectives.ts:83-95`).

## Goals / Non-Goals

**Goals:**
- Keep the glow cheap: no extra full-screen pass, no real light, and no change to merged room batches.
- Make signs data-driven, so a room rename updates its sign, the map and the place-name test with no other edit.
- Make all Episode 1 wayfinding edits in Episode 1 data, except the generic HUD, highlight and sign code.

**Non-Goals:**
- Recolouring the HUD markers to the official cyan. They keep `#39ffd0` and `#ffc95c`, and the glow uses the marker colours so the glow and the marker read as one.
- Signs anywhere but the Commons. The kit makes later signs a data edit.
- Changing the logo's `TAG_COLORS.accent`.
- Routing markers around sealed or locked doors. The marker still points along the shortest route by door graph, as now.

## Decisions

### D1. Objectives name the object to glow with an explicit `highlight`
The objective gets an optional `highlight`, either `prop:<id>` or `pickup:<id>`. `targetWhenHeld` gets an optional `highlight` too, so the dive case swaps to the locker.
- Props get an optional top-level `id`, unique within a level. For kits that already take `params.id`, the lookup accepts that as well.
- A test reads every episode with `readLevel` and checks each `highlight` resolves to exactly one piece in the target's room.
- It also requires a `highlight` on every Episode 1 objective whose target is an anchor over an object. Standing spots are exempt: `brief_jay`, `drop_jay`, `r15a_train_inside`.

*Alternative: glow the nearest interactable or prop to the anchor.* Rejected because the guess is fragile in dense rooms, and a silent wrong glow is worse than none.

*Alternative: target objects directly in place of anchors.* Rejected because anchors also feed hint distance, the nav pulse and the compass, and they work for everything today.

### D2. The glow is an overlay drawn from the piece's own geometry
At level build, a placement whose `id` some objective's `highlight` references keeps a light copy of its built geometry: references to each part's `BufferGeometry` plus its world matrix, taken before merging. Pickups use their live mesh, so the glow follows them.

`HighlightOverlay` (new, in `src/render/`) draws those geometries again with one shared `ShaderMaterial`:
- Vertices are pushed out about 1.5 cm along their normals.
- The colour is a fresnel rim plus a flat fill in the marker colour, pulsing at about 0.8 Hz.
- It is drawn with additive blending, depth test on and depth write off, after the opaque pass.
- The rim peak sits above the bloom threshold, so Medium and High also bloom softly. Low still shows the additive rim.

Guidance drives it with the set of active, in-room highlights each frame. When the objective completes or its target changes, the overlay clears in that frame.

*Alternative: `OutlinePass` or another screen-space outline.* Rejected: it adds full-screen passes on every tier, mixes badly with the existing post chain, and costs on Low.

*Alternative: raise the emissive on the object's material.* Rejected: merged props share a material with the rest of the room, so the whole room would glow.

*Alternative: a point light.* Rejected by the constant-light rule.

### D3. Edge arrows and the tether live in `WorldMarkerHud`
- **Point data.** `WorldMarkerResult` gains `point`, the object's own point: the anchor position or the highlight's bounds centre. `pos` stays the lifted glyph position. Door markers set no `point`.
- **Edge arrow.** When a projected `pos` is behind the camera (`w < 0`), the projected x and y are negated first. The direction from screen centre is then clamped to an inset rectangle:
  - 6% inset on the sides.
  - 14% inset at the top, to clear the compass.
  - At the bottom, clear of subtitles and the ammo panel, using the HUD's existing safe-area CSS variables.
  - On the right, clear of the objective list.
  - A target straight behind the camera is pushed to the bottom edge on the side of the smaller turn, from the sign of the camera-space x.
- The arrow is a rotated CSS chevron with the distance under it, from the same pooled element. It swaps class between `marker` and `edge`, so on-screen and off-screen cannot both show at once.
- **Tether.** One SVG `<line>` per pooled element, from the glyph to the projected `point`. It is drawn only when both are on screen.
- The whole layer inherits the `.world-markers` hide rules (map, letterbox bars, spotlight).

*Alternative: a WebGL sprite tether.* Rejected because the marker is DOM, so a DOM line stays aligned frame for frame with no extra draw calls.

### D4. Promote the sign to a shared `signage.ts` kit module
`cleanSignMaterial` and the piece builder move to `src/world/kit/signage.ts`. The new file has:
- **`door_sign`**, the new id, with params:
  - `door` (a door id)
  - `style`: `dark` (default), a slate `#0b141a` panel with an official-cyan title and an off-white sub-line; or `light`, a white panel with black text
  - `width`
  - `y` (sign centre height)
- **`freight_sign`**, which stays registered with its current params so Episode 2 data is unchanged. Its `cyan` accent now resolves to the official cyan. The hue shift is small, and the user chose one official cyan.

`freight.ts` imports from `signage.ts`. Coordinate with `ep02-freight-storage`: rebase onto its last `freight.ts` edit, or land after it.

**Sizing.** A `door_sign` panel is 2.1 m by 0.62 m, centred 3.08 m up: above the 2.4 m door head, with about 0.6 m left below the 4 m ceiling (grown from 1.6 m by 0.46 m after the first browser check: the sub-line was unreadable from mid-Commons). The title is 0.24 m tall and breaks onto two lines before it shrinks. The emissive map is about 0.34, as in the freight sign, for legibility under backup light.

**Fallback.** If a door's wall has less than 0.5 m clear above the frame, the piece's `y` and an offset place it beside the door on the latch side, at 1.65 m.

The sign is a wall-mounted prop, so it falls under the existing `level-kit` clearance test.

### D5. Signs resolve their text from level data at build
A `door_sign` placement names only its `door`. At level build, before pieces are built, a resolver:
1. finds the room on the far side of that door from the sign's room;
2. sets the title to that room's wing display name;
3. sets the sub-line to the room's `name` when it differs.

An unknown door, or a door that does not touch the sign's room, fails loading.

*Alternative: authors type the title.* Rejected because typed names drift from the map, which is the playtest complaint.

### D6. Wing display names live in `level.json` and the map shows them
`level.json` gains `areas: Record<areaId, displayName>`. Once a level declares `areas`, the schema requires a name for every `area` a room uses (a level with no `areas`, such as Episode 2 and `kit_test`, is unchanged). Episode 1 names (confirmed by the user):

| Area | Display name |
|---|---|
| `dock` | Docking Ring |
| `commons` | Commons |
| `gallery` | Observation Gallery |
| `labs` | Labs |
| `security` | Security |
| `medbay` | Medical Bay |
| `tunnel` | Maintenance |
| `transit` | Transit Line |
| `hydroponics` | Hydroponics |
| `dive_bay` | Dive Bay |
| `admin` | TAG Admin |

The map model carries the names. The map screen draws each known wing's name once:
- at the centroid of that wing's known rooms on the current deck;
- larger and dimmer than room labels;
- only where it fits;
- skipped when the wing has a single room of the same name.

### D7. A place-name test enforces agreement
A new test, `src/data/placeNames.test.ts`, uses `readLevel` and `contentFolders`. For each episode it collects the room and wing names of its levels, then checks three things:
- Any case-insensitive, whole-word match of a room or wing name inside an objective title is spelled exactly.
- A `Place:` prefix is a known name.
- Each `door_sign` resolves.

It reports the objective or sign id with the expected spelling.

Episode 1 titles corrected under this rule:

| Objective | New title |
|---|---|
| `obj_briefing` | "Observation Gallery: …" |
| `round_dive` | "Dive Bay: …" |
| `round_admin` | "TAG Admin: …" |
| `round_return` | "Return to the Observation Gallery" |
| `obj_armory` | "…from the Armory" |
| `obj_power` | "Power Bay: restore power to the Transit Line" |
| `obj_transit_board` | "Departure Boarding Bay: board the train" |
| `opt_*` map titles | wing names |

The test finds any others.

### D8. Lab-wing wayfinding is Episode 1 data only
- `obj_survive_lab` gains `"target": "room:R07"`. Its id and title are unchanged.
- New `obj_reach_security`: `{ "title": "Reach Security", "required": true, "target": "room:R07" }`.
- In `cover_me`, a `setObjective obj_reach_security` step goes **before** `setFlag cover_done`. A held `sec_glass` may start the instant that flag is set, so this order means the objective is already active when it does.
- `sec_glass` gets `completeObjective obj_reach_security` as an early step. Completing starts it first if needed, so an early entry still finishes cleanly. The objective is set before `cp_cover_done` is taken, so a restart from that checkpoint has it active.
- A sequence test asserts all three orderings: `cover_me` sets the objective before the flag, `sec_glass` completes it, and the checkpoint follows the set.

## Risks / Trade-offs

- **Edge arrows clutter during the morning rounds, with three objectives active.** → Arrows are small. Arrows within 12° of each other on the same edge stack vertically. Optional objectives' arrows are 70% opacity.
- **The highlight's geometry copy keeps buffers alive after merging.** → Only placements named by a `highlight` keep one, about 10 in Episode 1. They are released with the level (`runtime-memory`).
- **The overlay z-fights or shows through thin walls.** → The vertex push plus `polygonOffset`, and the depth test stays on. The browser playtest checks every highlighted object.
- **Moving the sign out of `freight.ts` clashes with `ep02-freight-storage`.** → Coordinate as in D4, and leave `freight_sign` data untouched.
- **Debug scene jumps straight into `sec_glass` complete `obj_reach_security` without it having been set, which shows a brief "done" entry.** → Accepted for debug jumps only.
- **The marker may point at a sealed door. `D_R05_R06` is sealed during `contact`, and the route still goes through it.** → Intended: it is the door the story opens next, and the compass still leads the right way.
- **The wing names (D6) are a content choice, confirmed by the user.** → They live in one data table, so a rename is a one-line edit, and the test then checks every title against it.

## Migration Plan

There is no save migration. Objective state is stored by id, and the ids that exist today are unchanged. A save taken between `cp_cover_done` and R07 predates `obj_reach_security`, so it loads without it. Jay then has no marker until he enters R07, as today. This is accepted.
