# Design

## Context

`src/core/input.ts` exposes held actions, fixed-step press and release edges, and frame-based mouse deltas. `src/actors/player.ts` normalizes every nonzero movement vector. The app shell owns the title menus before a gameplay session exists. Pointer lock currently serves as both mouse capture and a gate for pause, action prompts, weapon use, and freight interactions. Tutorial cards use the keymap for labels and continue reading input while the simulation is frozen.

## Goals / Non-Goals

- Share controller bindings across input handling, prompts, and tutorials so displayed controls match their behavior.
- Preserve the player's existing settings and keyboard action semantics. The controller map is a default layout in this change.

## Decisions

1. **Poll from the app shell and pass snapshots to the session.** Use `navigator.getGamepads()` once per frame with a single active standard controller and keep it selected until it disconnects. Title, loading/intro screens, and session input can share the same controller state. Polling provides live axes and button values. Connection events alone only report availability. Treat a missing or policy-blocked API as unavailable and continue running.
2. **Translate gameplay controls into actions and carry analog intent separately.** Keep the keyboard and controller as separate input sources inside the action adapter. A release on one must leave an action held by the other intact. Latch button edges across render frames that contain no simulation step and consume them once across frames with multiple steps. Apply a radial dead zone to each stick, preserve movement magnitude up to one, and scale stick look by frame time on the existing look path. Synthetic key events would lose the analog values and mix menu events with gameplay.
3. **Make mouse capture and controller gameplay eligibility separate.** Keep `Input.locked` as the actual DOM lock state. Track which source is driving play, selected on deliberate input. Use gameplay mode plus the relevant control gates at sites where `locked` currently stands for permission to act, including weapons and freight throws. Retain the mouse capture requirement for mouse actions and the click-to-capture prompt for mouse play. Route deliberate overlay exit separately from involuntary mouse unlock or tab hiding. Require a neutral snapshot after disconnect, blur, or a context change for inputs that were already held.
4. **Send controller commands to the active screen.** Route direction, confirm, back, and screen-specific commands through the menu stack and active overlays. Use existing focus, activation, transfer, rotation, and navigation methods. Keep D-pad repeat local to UI navigation. Use the shared skip-hold behavior for the cold open and in-session cutscenes. Opening, closing, and confirming a screen consumes that input, including when the transition finishes asynchronously.
5. **Build tutorial labels from both binding sources.** Extend the existing prompt and hint descriptions with keyboard/mouse and Xbox fields and use them for visible text and announcements. Collapse the four movement directions to one Xbox left-stick label. Describe hold and toggle gestures separately for sprint. Collect controller movement and look intent before the frozen-simulation early return so tutorials can detect deliberate input. The Bio-Synthesizer tutorial should dismiss with A on controller and absorb the press before the 3D controls receive it.

## Risks / Trade-offs

- Browser autoplay can leave audio suspended on a fresh origin. Keep the existing click and keypress unlock path and verify the controller-first flow on a fresh profile.
- USB and Bluetooth can report different device IDs. Use the standard browser mapping and verify both transports with hardware.
- Some overlays bind DOM keys directly, and the Bio-Synthesizer's live path uses in-world controls. Exercise the shipped paths so the controller can complete the action and return to play.

## Migration Plan

Ship the built-in layout alongside the existing keyboard keymap. The change requires no save, profile, or authored level migration.
