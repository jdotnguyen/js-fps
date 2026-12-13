# Research Spine review

## What changed in play

The [painting](research-spine.png) guided the north view. The existing station mark and typeface replace the lettering in the painting. The two posts remain staggered and farther down the hall than in the painting. The office and Synthesis interiors retain their existing furniture, occupants and lighting. The room connections stay live.

The Synthesis surround projects into the hall under a warm strip. A matching deep base at the office moved a cart when a save was restored. The office now has a shallower sill that clears the rotated cart. See [measured clearances](placement.md).

Kerrigan waits upright. Pruitt leans on the fixed wall beside Vault A. The player can ask both twice, and the last step releases the scripted gaze. The existing Jay bodies and shared motion files are unchanged. A new opt-in post lets an actor stand to walk, finish a line and settle without changing its world position or adding save data.

## How to reproduce

Use the private server in `docs/PLAYTEST.md` with `?level=research_wing&debug&slot=scratch&nosplash&jump=`. Append a jump below. Use `slice01` for the Episode 1 control. Use `&checker` for the metre grid and `&physics=on` or `&physics=off` for the two throws. Dismiss the interact tutorial at the lab door or disable tutorial prompts for automated playback.

Local captures are under `previews/ep02-spine/` in the working copy. Open `index.html` for the comparison. The captures are local review material and excluded from the game. The harness used one headless Chromium context at a time with pointer lock stubbed, fresh scratch saves, keyboard movement and interactions, plus debug repositioning for selected views and triggers. It hid HTML overlays for environmental comparisons. The current HUD and audio mix were outside this visual pass.

- `josh_spine` — Walk north from Z=85.4 to Freight at Z=72 and back. With the checker enabled the floor stays continuous. The surface query returned concrete at Z=82, 78, 74 and 70. The two voice paths each crossed one glass boundary, the colliders remained sealed and the player stopped at the plinth. W9 showed the clear view from the hall and the dark reverse. See `checker/`, `bays/` and `walkthrough/`.
- `josh_vaults` — Kerrigan intercepted a moving Josh, then walked back for his radio call. Restarting `cp_wing_vaults` restored both stances. Pruitt stood and crossed to the fault at X=88.49, Z=55.49. Both actors left via the keeper route and their posts were empty at `cp_wing_breach`. See `posts/`. The cast sandbox’s dock guard supplied the shared stance comparison in `motion/`. Helmet, shoulder support and floor contact were checked in the game.

- `josh_breach` — From the lab side of the locked glass door, recorded the failing lights and the cart and cases in flight with physics on and off. Both runs reached and restored `cp_wing_trails` with cart A at (88.9, 0, 73.2). See `alarmon/` and `alarmoff/`.
- `josh_trails` — Inspected the droplets at Freight and the wider drag marks at the vaults. They remain above the paint. The small marks have low contrast under red light. Confirmed the lobby blast, closing shutter and Freight objective. After restarting `cp_wing_fire`, walked back south, used the Freight door and crossed to X=80.89. See `marks/` and `final/`.
- `jay_vaults` — Checked the forced vault approach, walked south through W9 to the dock and took the pass with E. Inventory showed one pass. The northbound crossing at Z=69.41 started the return encounter. Restarting `cp_wing_jay_dock` left the posts empty with the three carts and two cases at their authored resting positions. See `final/`.

## Rendering measurements

High quality, 1280 × 720 viewport, 80° field of view, 1.7 m eye height, Chromium headless with D3D11 on a Radeon RX 7900 XTX. Each fresh context warmed for 4.5 s after rendering began. The sampler measured 180 animation frame intervals and reset the renderer counters once per frame. The visible count is the level's estimate before post-processing. All-pass calls include extra work such as shadow rendering. The captures include each jump's camera transform, drawing buffer dimensions and counters in a matching JSON file.

### Matched jump captures

The comparison viewer pairs the original `high/` shots with `matched/` using the same fresh profile defaults. All five camera positions, angles and fields of view matched. Median frame intervals were 16.7 ms throughout. The slower frames in three Josh views deserve attention when dressing adjacent rooms.

| Jump | p95 ms | All-pass calls | Visible estimate | Buffer width |
| --- | --- | --- | --- | --- |
| `josh_spine` | 16.8 → 33.4 | 6,851 → 7,413 | 1,961 → 1,975 | 1,104 → 1,024 |
| `josh_vaults` | 16.8 → 33.4 | 6,942 → 6,924 | 1,925 → 1,939 | 1,280 → 1,024 |
| `josh_trails` | 16.7 → 33.3 | 4,330 → 4,469 | 1,934 → 1,948 | 1,280 → 1,184 |
| `jay_vaults` | 16.7 → 16.7 | 1,534 → 1,548 | 2,048 → 2,062 | 1,280 → 1,280 |
| `r16b` | 16.8 → 16.7 | 442 → 442 | 339 → 339 | 1,280 → 1,280 |

Episode 1 retained its wall finishes, fluorescent ceiling and floor. The first-look default at Jay's jump submits fewer passes than active play. Use the next table for gameplay cost.

### Controlled replay

The first active-play comparison showed an unusually large difference at Jay's jump and a slow entrance sample. Tutorial prompts can freeze simulation even with the UI hidden. To isolate the room, replayed both versions on the **same frozen build** with prompts off. Loaded the original W2 through the level reader, substituted it in memory for the control and used the current room for the second run. Neither the game files nor the saves were changed by the comparison. See `ab/`.

| View | Median ms | p95 ms | All-pass calls | Visible estimate | Buffer width |
| --- | --- | --- | --- | --- | --- |
| South entrance | 16.7 → 16.7 | 33.4 → 33.4 | 6,851 → 7,413 | 1,961 → 1,975 | 1,104 → 1,104 |
| Jay returning | 16.7 → 16.7 | 33.4 → 33.4 | 6,226 → 6,360 | 2,048 → 2,062 | 1,024 → 1,104 |

The entrance sample at 33.3 ms median did not repeat. W2's own room statistics rose from 277 to 292 draw calls, 130,810 to 161,168 triangles and 15 to 26 materials. The room adds four unshadowed light slots. The ceiling lights, pendants and sirens retain their existing shadow counts. The main performance cost is at the south approach, with 8.2% more all-pass calls and 9.29 M → 11.40 M submitted triangles. The dynamic resolution and shared machine preclude a fixed-resolution performance guarantee.

## Checks

The private production build completed. The session chunk was 1,539.9 kB against a 1,500 kB warning threshold. It already exceeded the threshold at baseline. No runtime image assets were added.

Type checking and strict OpenSpec validation passed. The targeted test run covered `corridor`, `labWing`, `signLettering`, `lightSlots`, `collision`, `physics/world`, `debris`, `npcPost`, `researchWing`, `spineThrow`, `wingVaults`, `wingBreach`, `wingJayPass` and `wallClearance`. Of 134 tests, 132 passed. The two failures are South Line service panels in K01, K06 and K13 and the Stairwell CCTV panel in H01_relay_gallery. Running the original clearance check against the same working tree reproduced both. All six Research Wing and corridor clearance checks passed separately. No exclusions were added.

## Visual review

Scores use the three local calibration examples. They describe the affected views only.

| Category | Before → after | Evidence |
| --- | --- | --- |
| Art direction | 1 → 2.5 | TAG mark, seafoam bands, department board and survey plate identify the wing. |
| Hero silhouettes | 2 → 2.5 | Helmeted guards have distinct stances with local pendant lighting. |
| Obstacles | 2 → 2 | Door leaves, posts and displaced equipment retain readable silhouettes. |
| Interactions | 2 → 2 | Both prompts triggered alternating answers. Both screen pairs remain visible. |
| Environment | 1.5 → 2.5 | Angled ribs, overhead services, window reveals and equipment break up the long aisle. |
| Materials | 1.5 → 2.5 | Shared metal, enamel, satin concrete and chipped paint give different highlights. |
| Lighting | 1.5 → 2 | Warm pools and the red sweep read on the deck. The offices remain darker than in the painting. |
| Motion | 2 → 2.5 | The idle releases for movement and scripted attention takes priority. |
| HUD | Unchanged | The capture harness suppresses HTML. No HUD score inferred from the scene. |
| Performance evidence | 2 → 2 | Repeated player-height views include time and renderer counters. Dynamic resolution and simultaneous work on the same machine limit comparisons. |
