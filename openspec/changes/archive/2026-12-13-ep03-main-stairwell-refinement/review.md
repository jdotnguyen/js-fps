# Episode 3 | Deck 1 review

## What to look at

The opening now asks one question before control passes to Okafor. Is anyone still in the stalled lift? The desk is next to the lift, the seats are on the approach side of the pressure door, and the camera looks across both actors from floor level. The operator faces the lift wall. That keeps his path to the right wheel clear, but puts the door behind him during inspection.

Three decisions remain with the player.

1. **Room composition.** Compare the bench, wheels, desk, lift and actors in the low wide shot with *The Lift Lobby*. Okafor is smaller and more upright than in the painting. The upper flights are darker and less exposed.
2. **Film.** Check the radio in the close shot and the turn toward the console. The 34.6-second picture uses the same tower as play. The playable renderer has stronger bloom around work lights. The film has an extra rim light on the actors. The closed lift and the warm reflected band line up at handoff.
3. **CAM 02.** The live view has the worn console, the selected key and the silhouette behind the trolley. The backlight is stronger than the painted haze. The game retains the HUD and prompts. The wheel is visible on turning back to the door.

## Changes after playtesting

The green electrical cabinet shared by R06 and the lobby now uses the correct vertical texture coordinates. Giles works below the fault label and cable strip. Okafor lowers the radio clear of his coat and rests his hand on his thigh.

The four keys click, move and light without a hand overlay. The right wheel uses the player's existing arm when available. The two blows shake loose chips from the wall and overhead tray in successive waves. The camera moves briefly on impact and stays steady with reduced motion. Pursuit is 15% slower across all distance bands. The charge on CAM 02 retains its original timing.

## Route and pacing

Two scripted keyboard and mouse runs went from the fresh playable start into the Deck 9 vestibule. Both followed the stairs and used the desk and right wheel through normal inputs. Times are seconds from the start of the input sequence, excluding loading, the opening picture and the harness settling time. The two runs took different routes through the prompts, so they do not measure a performance difference between graphics presets.

| Milestone | High, all cameras and a pause | Low, direct replay |
| --- | ---: | ---: |
| Lift light | 8.1 | 5.8 |
| Empty car confirmed | 10.0 | 7.7 |
| Motion alert | 22.6 | 20.3 |
| First blow | 26.3 | 23.8 |
| Both locks secured | 32.7 | 30.5 |
| Deck 4 breach | 63.8 | 54.9 |
| Collapse at the top | 92.6 | 82.5 |

Both routes were quicker than the three-to-five-minute first-visit goal. Neither run measures a new player's hesitation. The biggest opportunities to pause are waiting for light, returning to CAM 01 after trying other channels, locating the right wheel, and deciding whether to trust the locks. The two lit flags, quiet alarm, surviving last blow, checkpoint and Giles walking away all support that last decision. No forced delay was added. Before extending the route, observe a first-time player without instructions. If more time is needed, give the other feeds a reason to investigate beyond sightseeing.

## Checks

- Film was captured in real time with audio and sampled on both presets. The handoff harness covers finish, skip and failure. Episode 3 retains its existing release status. The browser checks used the direct level and the film sandbox separately.
- High included a walk with both lines on Decks 2 and 3, a stop on Deck 5 and a sprint to safety. Low used reduced motion, reduced flashing, subtitles and physics off. Both runs broke the right and left latches in order, hit the breakers on Decks 1, 3, 5 and 7, released the camera after the fall and entered the vestibule. Neither reported a shader warning.
- Separate checks covered the mouse wheel, simulated gamepad, leaving before the light, other channels, a late alert, interrupting the charge, both grips and the cast motion sandbox. A regression test covers leaving after signal loss. The first blow now completes even if the player backs out during the last fraction of a second.
- A chase death restarted at the secured foot without a replay or a hint about blindness. Two trips to title and Continue restored both latches and free movement with the feed off. The WebGL probe returned to zero tracked objects at title both times. Deck 9, Conservatory lift and Signals jumps kept the lobby inactive.
- A High wide-view sample at 1152 × 648 counted 617 renderer calls and 284,471 triangles across passes. This is a single frame on a shared machine. The desk hides both offstage sets when closed. Disposal tests cover their meshes, materials and textures.
- 132 focused tests, the full TypeScript check and strict OpenSpec validation passed. The personal playtest build served the revised lobby. No new third-party art was added.

## Deck 9 follow-up

The original runs above predate the longer fall. The revised shot holds the landing for 8.42 seconds. The Stalker catches the yellow rail, strains against the fastenings and drops into the shaft. Giles leans on the intact rail to look down, then moves clear of the pressure lock.

All 38 tests in `deckNineFall.test.ts`, `stairwellTower.test.ts`, `stairwellChase.test.ts` and `stairwellWiring.test.ts` passed. The real creature rig tracked the moving rail within a hand width through the catch. The kit test checked sequential shear, reset and an interrupted restore against the final rail transform. The other tests covered the two-person landing guard, both hand contacts after squad updates, the lamp target, the ringing pause and control release.

The first browser run from the chase jump reached Deck 9, played the fall and returned control. It showed glare on the visor and tube, a dark stretch of the fall hidden by Okafor's coat and a missed hand contact that left Giles leaning after he stepped away. The second pass moved the eye closer to the edge, hid the first-person body during the shot, adjusted the moving light, added illuminated steelwork down the shaft and reapplied the hand contacts after squad updates.

## Middle decks

The Deck 2 and 3 captures showed two white hotspots above the turn and little detail on the flat wall. Following `descent.png`, Decks 2 through 8 now have caged teal lamps, large worn ochre numbers on the walls and stair supports, riveted panels, amber conduit bundles and bolted stringers. The kit uses the modeled glass for each circuit and omits the duplicate flat glowing rectangles. The light sources sit clear of the steel so radial fills on Low do not shine directly into their own fixtures. The climb, colliders and failure sequence are unchanged.

All 30 tests in the Episode 3 run of `stairwellTower.test.ts` and `stairwellChase.test.ts` passed, including switching off each middle deck without dimming adjacent lenses. The updated change passed strict OpenSpec validation.
