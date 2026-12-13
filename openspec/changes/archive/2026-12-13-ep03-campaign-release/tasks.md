## 1. Campaign

- [x] 1.1 Make Surface Relay playable and use the stairwell as its starting level.
- [x] 1.2 Save the initial inspection and show the title over live play.
- [x] 1.3 Route the relay ending through the game host and free the ambient audio nodes after the fade.

## 2. Verification

- [x] 2.1 Test Continue from Episode 2, the first restart, title suppression, save and credits behavior, and audio disposal.
- [x] 2.2 Check New Game at `?slot=scratch`, skip the openings independently and verify the handoff to Okafor.
- [x] 2.3 Check the playable route through the lift, climb, pressure lock, dome, Signals and skybridge. Check the ending and credits at `?debug&slot=scratch&level=stairwell&jump=relay_post_flood`.
