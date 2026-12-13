# Upper Deck visual review

## Campaign build

[Four paintings and their playable views](release-comparison.webp) · [In-game views](release.webp) · [Muster, Security, the railway and Lift 01](route.webp)

The new captures show the clear doorway opposite the bunks, Jay’s illuminated shelf and pinned photographs, sunlight through the blind slats, the moving coveralls and the two occupied levels of the Operations room. The berth close-up uses a lowered review camera. The seat is framed by the guided look. The other rooms use their walkable approaches.

The paintings still have stronger fabric highlights, more wear and denser reflections. The playable rooms leave space for both characters, interaction prompts and the pursuit. The gallery contains the original paintings. The New Game card uses the centre aisle of the actual Operations room.

## Earlier passes

12 December 2026 · Private episode builds · 1280 × 720 · High

Each row pairs the gallery painting on the left with two views from the game. The captures use the live rooms and lighting. The window close-up comes from the brief guided look. The wider view shows the landing at normal field of view.

![Paintings with two game views per location](upper-deck.webp)

| Start | What reads in play | Remaining visual work |
| --- | --- | --- |
| `ud_bunks` | The doorway now opens opposite Katie’s cabin. There is a clear path from either jamb to the room. The lamp picks out Jay’s berth on the left. | The bedding needs deeper folds. The photo wall and blue reflection from the TV are much less prominent than in the painting. |
| `ud_window` | The pendant, stripes of sunlight and occupied booth draw the eye. The same opening frames the empty seat after the dip. | At normal field of view the booth is small. The painted skyline has more depth and the glass has more surface detail. |
| `ud_laundry` | The flashlight catches the cuffs and the gap below the hanging clothes. Moving along the aisle separates the shoes from the rail. | The sleeves repeat, and the reflections break into harder shapes than the painted wet floor. The far end is particularly dark on Low. |
| `ud_operations` | Two raised observation galleries frame the aisle. The railings move across the blinds and office shelves as the player walks. The larger diagram clears the wall ribs. | The painting crops closer to the desk. The game keeps the whole stair approach and both side galleries in view. The console finishes still look cleaner than the painting. |

## Station Operations detail pass

The [same aisle before and after](operations-pass.webp) shows a wider duty desk, closer console arcs, paper logs and individual reading lights. See [the close views](details.webp) for the overhead runs, the work surface, the desk and the approach from the lock. The logs are set dressing. Nothing in this pass places a new objective or changes the scene.

The supervisor’s desk grew from 5.4 to 6.85 m. An early chair placement interrupted the circuit around it. The route test now checks a 0.36 m player radius at one-degree intervals along the low semicircular aisle. A keyboard walkthrough covered both sides, Rail Walkway, the lock and the steps to Muster Hall.

| Area | Gallery pass | Detail pass | Evidence from play |
| --- | --- | --- | --- |
| Art direction | 2 | 2.5 | The three foreground shades frame the board. Coffee and a shift swap request place the interrupted watch at the nearest desks. |
| Environment | 2.5 | 2.5 | The larger desk anchors the inner arc. The player can still see both elevated galleries from the aisle. |
| Materials | 2 | 2.5 | Worn brass, scuffed walnut, scratched enamel and a lighter track down the runner break up the broad surfaces. |
| Lighting | 2 | 2.5 | Soft shafts over the seats contrast with amber reading lamps. The desk lamp still catches a sharp highlight from close up. |

The room is authored in `U16.json`. The kit uses `upperOperations.ts` for geometry and light placement and `upperWatch.ts` for procedural surfaces and desk details.

## Doorway and gallery revision

The [before and after views](revision.webp) use identical camera positions within each pair. The same berth stays on the west wall, with the doorway moved four metres east. The new [Operations views](operations.webp) show the aisle and the north and south galleries. These are architectural details above the play area. The existing routes to the lock, Muster Hall and Rail Walkway stay at deck level.

| Area | Before | After | Evidence from play |
| --- | --- | --- | --- |
| Art direction | 1 | 2 | Warm offices behind dark mullions contrast with the cool command floor. |
| Environment | 1 | 2.5 | Braced decks, rails, panes, blinds and shelves separate at walking speed. |
| Materials | 1 | 2 | Timber, brass, carpet and painted steel define the tiers and workstations. |
| Lighting | 1 | 2 | The board reads across its entire width. The desk and pendants light the work surfaces. |

Scores use the project’s three-point graphics scale for the affected environment. The cast, controls, combat, interface and story are unchanged. The gallery kit is procedural and uses existing station materials.

## Other sightlines

The top row shows the bunk doorway with and without post-processing, then the reverse view. The middle row shows Episode 1 Commons and the opposite side of the glass in Episode 4. The last row moves from the Operations lock to behind the consoles and up to the desk.

![Doorway, Commons continuity and Station Operations angles](angles.webp)

## Personal belongings

The [front and back captures](keepsakes.webp) show the seven optional keepsakes under local lighting. The lamp in Katie’s cabin washes out some of the handwriting at this angle.

## Frame samples

Headless Chrome with GPU acceleration, one game tab at a time. Each stationary sample used 180 animation frame intervals. The approximate 1% low uses the mean duration of the two slowest intervals. High measured 59.2 fps at the berth, 59.5 in Laundry, 59.3 after the window dip and 59.3 in the revised Operations aisle. Low measured 59.2 in the aisle. These short samples do not establish sustained performance under load.

The aisle sample counted WebGL draw calls across all passes. Merging fixed screens and lights and simplifying small fittings brought the first gallery pass from 360 calls and 814,838 submitted triangles to 277 calls and 741,706 triangles on High with two shadow lights. Low used 102 calls and 262,807 triangles. The berth entrance on High used 206 calls and 321,096 triangles.

### Station Operations after the desk and lighting pass

| Quality | Aisle draw calls | Submitted triangles | Approximate 1% low |
| --- | ---: | ---: | --- |
| High | 289 | 758,262 | 59.5 fps |
| Low | 109 | 269,327 | 4.4–13.3 fps during initial stutters, 59.3–59.5 fps on the longer repeat |

The High count includes two shadow passes. The chain fixtures, new console ends and papers bring the sample about 1.1% over the graphics guide’s 750,000-triangle starting target. The room retains the details because the High sample stayed above the 30 fps goal. The first Low runs had intermittent stalls on the shared machine. Four later 300-frame samples alternating between the aisle and side view averaged about 60 fps each, with no frame longer than 16.9 ms. The cause of the earlier stalls is unconfirmed.

See [the playtest routes](../../../../../docs/PLAYTEST.md) for the controls and scratch starts.
