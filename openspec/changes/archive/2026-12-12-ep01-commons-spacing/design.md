# Design

## Context

R02 has two staggered banks of 2.2 m tables. The inner edges span 3.9 m along X. The tables do not line up along Z, so this figure alone cannot establish a clear walking path.

## Goals / Non-Goals

Bring breakfast into the player's view on the main walk. Keep the wall grid, entrance pan, booth and all door positions. Defer any serving counter extension to isolate the effect of furniture spacing.

## Decisions

Move both west tables at X 20.9 to 21.35 and the opposite table at X 27 to 26.55. This preserves the west row and centres a 3.0 m projected opening on X 23.95. Use the requested 45 cm translation on existing off-grid furniture rather than rounding the separate components independently. Shift each pendant with its table. The dining kit owns the chairs, collision, seat spots and mugs. Keep prop order stable and move the three seated diner hints with the occupied west table. Leave unrelated anchors and ceiling fixtures alone.

## Risks / Trade-offs

Check chair backs, the booth turn, crew paths and clearance between door approaches against the built room. Compare the prior integration captures with matched views from a private Episode 01 build. If a route fails, restore only these translations and report the obstruction before considering wall changes.

## Review result

Keep the 45 cm shift on each side. The nearer chairs frame the opening pan and the galley stays visible from the window end. The room still looks broad from the serving line. Keep its walls fixed.

The private Episode 01 run completed the unskipped coffee exchange. Jay reached the same six walk targets as in the previous integration pass, including the tight turn at the booth. He also walked to all five door approaches. A separate check against static collision connected those approaches to the centre using a 0.65 m radius on a 0.1 m grid. The three diner hints resolved to distinct chairs at the intended table. Crew still circulate during breakfast, so their positions vary between captures.

The local review includes the opening pan, six fixed camera pairs and the walk from the kitchen. All 46 focused tests passed in slice01, slice01Walks, slice01ScriptedWalks and intro.
