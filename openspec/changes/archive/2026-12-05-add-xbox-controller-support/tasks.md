# Tasks

## 1. Controller input and gameplay

- [x] 1.1 Add a shell-owned Gamepad API sampler and the shared Xbox bindings. Verify with input tests that disconnect, focus loss, and reactivation clear held state and require neutral before accepting a held control again.
- [x] 1.2 Feed controller buttons into the existing gameplay actions, preserving held interactions and fixed-step edges. Test that an edge survives a frame with no simulation step, fires once across catch-up steps, and a release on either device preserves actions still held by the other.
- [x] 1.3 Add analog movement, frame-time-based look, and controller sprint toggle. In the Episode 1 `r05` jump, check partial-stick speed, neutral sticks, diagonal movement, camera response, and sprint reset when stopping or becoming unable to sprint.
- [x] 1.4 Separate controller gameplay eligibility from pointer lock in the session, weapons, freight interactions, and capture prompt. Verify controller interaction and fire with mouse capture blocked and preserve mouse capture and pause behavior in a permitted manual session.

## 2. Menus, scenes, and overlays

- [x] 2.1 Route controller navigation, confirm, back, pause, and resume through the shell and menu stack. Verify the title-to-game path with `?slot=scratch`, including New Game, Coming soon focus, episode, slot, difficulty, and Menu pause/resume.
- [x] 2.2 Route hold-to-skip and skip assist through the cold open and gameplay cutscenes. Verify in a fresh Episode 1 start that holding A through a confirmation or skip does not jump or activate the next screen, and cover the held-input transition rule with a focused test.
- [x] 2.3 Add the mapped controller commands to the map, save menus, and readable documents. Verify panning, zoom, recenter, closing, and visible focus in the Episode 1 `r05` jump, and open a spilled archive folder in the Episode 2 `jay_vaults` jump to check scroll and close.
- [x] 2.4 Add controller focus, rotation, activation, and exit to the circuit puzzle and switchboard. Verify grid rotation and reopen in `r11`, and override activation, exit, reopen, and completion in `jay_tunnel`. In both, verify return to controller play.
- [x] 2.5 Add controller selection, transfer, reset, and exit to the shipped 3D Bio-Synthesizer path. Verify all four operations and the return to play at `josh_lab`.

## 3. Dual-input tutorials

- [x] 3.1 Generate keyboard/mouse and Xbox labels and gestures from the active bindings for tutorials and hints, with both in the accessible announcements. Check text and layout at the Episode 1 opening and `r05` jump, including Move, Look, and Sprint. Check the Bio-Synthesizer instructions at `josh_lab`.
- [x] 3.2 Accept either input method while tutorial simulation is frozen. Verify in a fresh Episode 1 start that the sticks dismiss Move and Look without moving the player or camera under the card. At `josh_lab`, verify the dismissing A press leaves the synthesizer open and does not transfer liquid.

## 4. Integration

- [x] 4.1 Run `npm run typecheck` and the touched tests. Build and serve a private playtest copy per Shared Machine guidance.
- [x] 4.2 Exercise a physical Xbox controller in Edge and Chrome on Windows using USB and Bluetooth. Check title through pause/resume on `?slot=scratch`, disconnect and reconnect with a control held, switch between mouse and controller, and verify the fresh-profile audio unlock path.

## Verification

The private build passed typecheck and 80 focused tests. Simulated controller playtests in Edge and Chrome exercised gameplay and overlays without pointer lock. The project owner confirmed that the controls worked in their playtest and accepted closure of the remaining manual checks. The browser, connection method, and pointer-lock conditions of the owner's playtest were unspecified.
