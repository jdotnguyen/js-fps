# The Last Normal Morning · first-person checks

## Revised counter hand-off

On the private Episode 1 build, Jay stayed at (25.60, 13.40). Priya was at (27.32, 13.72) both during “That’s my line” and at the start of her reply. She stepped up to (26.69, 12.94) to offer the mug and stayed there for “Window seat. Don’t be late.” Her free arm relaxed at her side. She walked out towards the gallery after speaking.

Both unskipped runs used accelerated playback for the lead-in and normal speed for the exchange. Pressing E immediately transferred the mug once. Leaving the prompt alone transferred it once after six seconds. The cast motion sandbox also showed the ordinary grip and walk. The view down the aisle is now a walk the player can take after control returns.

Skipping half a second into the offer and restarting from `cp_intro` both put Jay at the counter holding the mug with the briefing active and Priya outside the Commons. From the aisle the booth was empty after coffee. Triggering the three errand completions through the debug scene and walking back down the aisle gave the same lunch view as `jump=drop`. Up close on the jump, both seats were clear with two plates, mugs and napkins.

## Earlier aisle staging and comparison captures

The One Cup image and clip below show the retired staging.

| Painting | Episode 1 · 1280 × 720 |
| --- | --- |
| [![One Cup](../../../public/assets/episodes/ep01/concept-art/thumbs/one-cup.webp)](../../../public/assets/episodes/ep01/concept-art/one-cup.png) | [![Priya at the hand-off](playtest/one-cup.jpg)](playtest/one-cup.jpg) |
| [![Two Places](../../../public/assets/episodes/ep01/concept-art/thumbs/two-places.webp)](../../../public/assets/episodes/ep01/concept-art/two-places.png) | [![The same view at lunch](playtest/two-places.jpg)](playtest/two-places.jpg) |

## The Commons

In the original [opening](playtest/original-offer.jpg) Jay faced away from the booth. From the [kitchen on return](playtest/original-return.jpg) the tables obscured the seats. The first matched pair used the open aisle. Moving back between the dining groups made breakfast visible on both sides of Priya. The normal game camera now sits at roughly (24.73, 1.70, 17.28) looking towards (24.66, 1.39, 18.45). The overlays are hidden for comparison.

Jay follows Priya down the aisle after the conversation at the counter. On immediate acceptance the mug disappears from her right hand and her left hand remains up for the window-seat line. [Waiting out the offer](playtest/one-cup.mp4) gives the same transfer. Skipping with the cup still in her hand and loading `cp_intro` both left Jay holding it with the briefing available. The pendant and slatted sunlight lead back to [two clear seats, paired mugs, plates and folded napkins](playtest/window.jpg). The real room puts the Dive Bay door closer to the centre and the diners farther to the sides than the paintings.

One long opening put a walking diner between Jay and the window. Diners now keep their places until the hand-off ends. Priya starts down the aisle, settles on her mark while the camera follows Okafor and stays clear of the chair backs. The final unskipped capture shows the clear sightline. The cast motion sandbox covered the extended grip, release, walking cycle, seated desk poses and phone reach. Prop contact was checked in the game.

On the [live return](playtest/live-lunch.jpg) the [officers head for the dock](playtest/officers.mp4). The room loses three diners, then four, then the last four and Bram. With the kitchen radio muted, recorded audio from the first two returns contains conversation. On the third only the low station hum remains. Switching the radio back on still works.

The [Episode 4 landing](playtest/landing.jpg) still looks through the high window to the same pendant and seat. Both `ud_window` and `ud_quarters_return` showed Priya until Jay turned away. Looking back left the seat vacant. The [later tabletop](playtest/later-visit.jpg) retains its paper and single mug.

## The four encounters

| Painting | First-person view | Motion and differences |
| --- | --- | --- |
| [![The Catch Screen](../../../public/assets/episodes/ep01/concept-art/thumbs/catch-screen.webp)](../../../public/assets/episodes/ep01/concept-art/catch-screen.png) | [![Wet mesh lifted beneath the lamp](playtest/catch-screen.jpg)](playtest/catch-screen.jpg) | [Threads and drops](playtest/catch-screen.mp4) · The existing botanist model and grow lights remain. Two posts raise the screen on brass pivots. The log stays within reach to the left. |
| [![Three Grooves](../../../public/assets/episodes/ep01/concept-art/thumbs/grooves.webp)](../../../public/assets/episodes/ep01/concept-art/grooves.png) | [![Three cuts in the near casing](playtest/grooves.jpg)](playtest/grooves.jpg) | [Penlight sweep](playtest/grooves.mp4) · The side angle best separates the technician’s hand from the metal edges. Turn west for the case beyond the technician. The existing vertical trunk stays in place. |
| [![The Callback List](../../../public/assets/episodes/ep01/concept-art/thumbs/callback-list.webp)](../../../public/assets/episodes/ep01/concept-art/callback-list.png) | [![The badge and coffee at reception](playtest/callback-list.jpg)](playtest/callback-list.jpg) | [Badge and papers](playtest/callback-list.mp4) · The visitor is on the left. [Returning](playtest/revisit.jpg) leaves the badge and mug on the counter. |
| [![Close the Door](../../../public/assets/episodes/ep01/concept-art/thumbs/close-the-door.webp)](../../../public/assets/episodes/ep01/concept-art/close-the-door.png) | [![Hale slides the folder while taking the call](playtest/close-the-door.jpg)](playtest/close-the-door.jpg) | [Call and folder](playtest/close-the-door.mp4) · The skyline stays behind Hale. The pickup highlights independently. [After collection](playtest/desk-return.jpg) the phone is down, the corner of the print still shows and the card is gone. |

## Route checks

Used private scratch sessions at normal FOV. The browser checks used debug positioning between stops, real use prompts and the game's skip control for the briefing. They sample the walk at doorways and workstations. Continuous clearance is covered separately by the level tests. The [manual route](../../../docs/PLAYTEST.md#one-cup-and-two-places) gives the standing marks.

| Order | What was checked |
| --- | --- |
| TAG → Hydroponics → Dive Bay | Waited for the four refusal lines and directions. Collected the card, tilted the screen twice, moved away and signed. Checked the ROV from the side and stowed the case. Watched both officers, turned back and re-entered the Commons. |
| Dive Bay → TAG → Hydroponics | Took the case during Sung's speech, left reception early, took the card during the call and signed directly. Went straight to the gallery while the officers were moving. |
| Hydroponics → Dive Bay → TAG | Loaded an in-memory manual save before each wing and the actual checkpoint after each job. Reset the humidity fault, checked the ROV after reloading and returned from TAG to a settled room. The return objective persisted without another crossing. |

All three runs reached the gallery with raised blinds. Entering started the drop once and the door sealed with the squad inside. The `hydro` jump also allowed another tilt, cancellation by distance, signing during a tilt and a return to normal work.

The reception speech log contained one delivery of each of the four existing lines followed by the directions. On the hall visit the analyst returned to the other workers. The hall recording included the quarantine PA and the squad's carpet remark. The security monitor still triggered independently. The hall pairing's eligibility after the walk is covered in the NPC tests.

## Verification

- Strict OpenSpec validation passed. The focused Episode 1 group passed 247 tests, the slice01 level suite passed 39 and the Episode 4 Commons suite passed three. TypeScript passed on that workspace revision.
- The corrected `drop` jump put Priya offstage. The temporary Episode 4 import and room errors cleared on rerun. TypeScript, all 19 Hydroponics and quiet-round tests, the three Episode 4 Commons tests and the gallery catalogue test passed.
- Reviewed all six clips for first-person hands and forearms. The sink lift stayed attached during the tilt and returned to rest on cancellation. The updated Catch Screen tile, full image and caption loaded in the title gallery. Checked enlargement, keyboard navigation, return focus and the narrow layout.
- The clips are silent. Audio was checked separately using the in-game mix. All captures used scratch saves and disabled native pointer lock.
