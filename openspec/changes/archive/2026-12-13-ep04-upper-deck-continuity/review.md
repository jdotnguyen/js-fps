# Upper Deck integration review

[Painting and gameplay pairs](../../../../docs/concepts/ep04/upper-deck/review.html) · [Map](../../../../docs/ep04-map.md) · [Jump guide](../../../../docs/PLAYTEST.md)

## Campaign

On 13 December 2026 the private full build started on the title screen in a scratch slot. The route used New Game → Episode 4 → Slot 1 → Standard. The Anvil cold open led to Car B. Katie opened the reader and climbed into Muster. The office safe was reachable, the locker became available after Novak, and the exit led into the residential court.

The window dip left the booth empty. Jay and Katie finished their exchange before the ambush. Holding E at the west release opened the passage with Katie on the east side. The far door separated them. The Plant Room led to the pursuit checkpoint and the Operations lock was passable during the call. The eye change waited for the radio. Returning power brought Katie back through Muster. An early lift call waited for the conversation and repair. Both passengers answered, TAG finished speaking, and the profile showed Episode 4 complete.

All 58 speech completions recorded between boarding and the final answer reported a normal finish. This count covers the direct route. Optional cabin scenes have separate interaction and controller coverage. A separate lift restart reached the opening credit card.

These were scripted browser runs. The test used debug positioning, some direct interactions and simulated combat outcomes. It checked sequence order, checkpoints and the credits handoff. It cannot measure normal play time, encounter balance or uninterrupted manual traversal.

## Visual review

The 26 pairs show the layouts at player height. The new geometry keeps the train, reader, existing security footprint, actual Commons booth and functional sightlines. The views vary in lighting, field of view and staging. In particular the bedrooms are tighter, and the train crosses a shorter platform than the paintings suggest.

Review corrections included the stair route, Priya’s silhouette against the blinds, the court’s under-gallery panels and ceiling grid, light on the first row of coveralls and fill on Priya’s face in Operations. A tunnel rib that crossed the lift indicator now clears the landing. The regression checks its triangles against the landing volume.

## Verification

- All 59 focused Upper Deck tests passed, along with 12 prototype encounter tests and 19 shared wall and glass tests. The project typecheck passed.
- All ten room changes, the integration change and the two adjusted campaign changes passed strict OpenSpec validation.
- The full playtest build warned about the size of the combined world chunk and mixed static and dynamic imports of the shared Stalker effect. The full campaign loaded and completed.
