# Proposal

## Why

Edge and Chrome can read Xbox controllers, but Thalassa currently reads keyboard and mouse. Players need controller input for gameplay and the screens that interrupt it, with tutorials that teach both sets of controls.

## What Changes

- Support one standard-mapped Xbox controller on Windows in Edge and Chrome, with analog movement and look, dedicated gameplay buttons, and controller pause and resume.
- Support the title and pause menus, cutscene skip, and gameplay overlays such as the map, terminals, and Bio-Synthesizer.
- Show the current keyboard/mouse and Xbox bindings together on tutorial cards and hints. Accept either input to complete a tutorial.
- Keep keyboard and mouse available throughout. Controller remapping, rumble, nonstandard mappings, and other platforms are outside this change. A click or keypress may still be needed to unlock audio under browser autoplay policy.

## Capabilities

### New Capabilities

- `controller-input` covers controller detection, bindings, gameplay, menus, and dual-input tutorials.

### Modified Capabilities

- `terminal-puzzle` adds controller grid navigation and exit, with pointer lock restored for mouse play.
- `terminal-switchboard` adds controller navigation and exit, with pointer lock restored for mouse play.

## Impact

- Input devices, the app shell and session loop, player movement and camera, pause and focus handling, and the overlays that handle their own input.
- Tutorial descriptions, dismissal, and accessible announcements. The browser Gamepad API supplies device state without a new package.
