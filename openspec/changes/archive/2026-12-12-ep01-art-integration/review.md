# Episode 01 visual review and playthrough

## Tested on current build

On 2026-12-12 the player approved the Episode 1 overhaul after playtesting it. The gallery contains all five original paintings and eight additional studies.

In a separate regression check, opening the Power Bay while the vent sounds were still playing left Okafor holding his arms out after he stopped walking. The ambush now returns him to idle before restoring player control. Repeating the quick entry on the corrected build showed both arms at his sides at the same stopping point in R11.

## Route

The full private build opened at the title with debug tools enabled, splash screens off and scratch storage. New Game → Thalassa Deep → Slot 1 → Story started the cold open. The run lasted about 23 minutes, including the unskipped arrival, the six-second coffee timeout, briefing, all three rounds, both the humidity alarm and security booth detours, the researcher's return visit, Lab B, Security, Medical, the tunnel, pumps, relay, generator, train and terminal finale. The title card led into the Medical feed. The credits and their interlude reached the Episode 2 choice. Main menu returned to the title. All 13 Episode 1 images decoded, enlargement worked and Next wrapped to the first painting.

This was one session without level jumps, checkpoint reloads or story flag edits. The browser driver used scripted walking, camera control, health protection and automated combat and puzzle inputs. The player was repositioned twice near Commons furniture. The driver paused at the Power Bay door after trying taps. Holding E opened it and the same session continued. The credits used the built-in fast-forward control. This verifies progression on Story. It does not establish combat difficulty or a fully manual run.

## Art direction

The original five paintings remain first. Eight new works show the transfer walk, Hydroponics, Dive Bay, TAG, the emergency route, lower works, departure and arrival. The studies with multiple panels show several locations in one image. A live camera can show only one at a time.

- The submarine turns alongside the checkpoint for passengers to enter through the airlock. On the walk out, two adjacent windows face north and the third looks east. The deck stripe turns towards the Commons.
- The smaller Commons keeps a wider clear lane than the painting. See the [room comparison](../2026-12-12-ep01-commons-rebuild/review.md) for measurements and save migration.
- Grow Hall uses planted racks under work lamps. Dive Bay keeps its sealed launch trunk. TAG keeps the city projection from the station's exterior specification.
- The Gallery maintains the run-up to the glass. The medical scene retains the crossing and rescue camera instead of moving the ward into the aisle.
- The emergency route uses changing backup and alarm light. The interior of the pressure hall, the theatre and the crane can read darker than the painted views. The lower works keep the original controls, water levels and routes.
- The transit platform keeps the boarding gap. The arrival hall's clock marks the centre line. The sealed upper-deck passage is viewed from the platform.

## Verification

The production build, including TypeScript, passed. The two focused test runs passed 186 and 84 tests respectively. The separate all-level glass and wall checks passed for slice01. Room inspection used additional isolated debug jumps and fixed eye-height cameras. These are independent of the continuous menu run.
