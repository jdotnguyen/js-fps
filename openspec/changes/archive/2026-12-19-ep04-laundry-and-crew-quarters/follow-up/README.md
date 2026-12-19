# Episode 04 follow-up checks

The [6:52 baseline](../playthrough/README.md) predates these changes. This pass used focused visits in private Episode 04 builds with a scratch save, scripted controls, headless Chrome and native pointer lock disabled. Debug placement was used for sightlines and to revisit the steam jet. The service routes used ordinary movement and interactions. These checks measure individual choices, not a new full episode time.

## Crew Quarters and Muster

- At [Ellis’s examination](checkEllis.jpg) the HUD was clear. The survival objective started on the same tick as Jay’s warning and the [first rise](warning.jpg).
- At the former blocked angle the [maintenance notice](clearClue.jpg) was readable. Katie stayed outside the Washroom lane. Taking Cole’s key first left the window objective active.
- Q generated a path ending at the walkable side of the locker. Initially the ribbon only rendered from below. Correcting its triangles in the shared Nav Pulse renderer made the [requested route](qpath.jpg) visible. [Three seconds later](qend.jpg) only the window marker remained.

## Service junction

![A visible hostile on the direct crossing, with the card route to the left](fork.jpg)

- **North loop.** The [reader](isolated.jpg) cut the steam and opened the perimeter. Restarted at the north panel and passed the [open north entrance](flank.jpg) without entering the room. Reached Operations at 100 health without firing. Mina’s final line played on the way in.
- **Direct escape.** Fired three times at the fork. Passed all three infected alive, reached the east outlet and restarted there. The lock remained open. The survivors stayed behind on the walk to Operations.
- **Direct fight.** Holding the doorway led to a grab, death and a working restart. A separate attempt with bursts cleared the room using 44 rifle rounds. Entering the cleared room started Mina’s call and saved the Plant checkpoint. This is one assisted combat sample, not an ammo budget.
- **Hazard.** The live jet took 12 health per hit. The [junction changed to STEAM OFF](safeFork.jpg) after a late swipe. Standing on the isolated jet for two seconds left health at 44. The focused world test checks that the hiss stops, returns on reset and stops again on restore.
- **Remaining limitation.** At 1024 × 576 the objective panel can overlap the right-hand crew locker sign when looking straight through the door. The shutoff and live steam labels remained visible.

The fork makes ammo and the card useful. Bypassing the room still takes seconds, so the next design question is how much new space to build. See [expansion options](../expansion-options.md).
