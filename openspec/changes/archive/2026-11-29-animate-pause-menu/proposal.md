# Proposal

## Why

Pausing from gameplay drops the menu panel over the scene in a single frame, and resuming removes it just as abruptly. Every other screen in Thalassa (the visor HUD, the cold open, the title wordmark) speaks the language of a diver's visor and failing station displays; the pause menu, the screen players see most, is the only one with no motion. A short, themed transition makes pausing feel like the world stopping rather than a box appearing.

## What Changes

- Opening the pause menu or a save station screen from gameplay plays a visor-style entrance on the panel: a cyan line draws down the panel's left border, the panel unfolds from it, the title decodes from scrambled glyphs into text, and the buttons arrive one after another, with one glitch tear as it lands.
- Opening the pause menu, a save station screen or the map makes the frozen world behind it drain of colour and dim, with a brief chromatic fringe that settles. Resuming brings the colour back.
- Closing is short and plays over the resumed game; resuming is never delayed by it.
- Moving between sub-screens (Settings, Load game, Back) does not replay the entrance.
- The panel is usable from the first frame: Resume has focus and Enter, Esc and clicks work while it animates.
- The Reduced motion setting turns both the panel and the world change into a plain short fade; Reduced flashing drops the glitch tear and the chromatic fringe.
- The decoding title keeps its real text available to screen readers and does not change the panel's layout while it decodes.
- A new visor-engage interface sound plays with the entrance, in place of the current menu-open sound, when pausing from gameplay or at a save station; a matching short disengage plays on resume. The title screen keeps the current menu-open sound.

## Capabilities

### New Capabilities

- `pause-transitions`: How the pause menu, save station screen and map enter and leave from gameplay: the panel entrance, the frozen-world colour change, the close, their timing limits, accessibility fallbacks and accompanying interface sounds.

### Modified Capabilities

- `game-pause`: The "A frozen scene holds still" requirement gains an explicit allowance that the world's colour treatment while paused is presentation and does not count as the scene advancing.

## Impact

- `src/ui/menus/menu.ts`, `src/ui/menus/screens.ts`, `src/ui/styles/menu.css`: entrance and close states, decode effect, opening vs. sub-screen render.
- `src/render/post.ts`: one new grade control for the paused-world look.
- `src/app/session.ts`: drive that control on real frame time while frozen.
- `src/app/shell.ts`: pick visor-engage vs. menu-open sound; play disengage on resume.
- `src/audio/sounds/ui.ts`, `public/assets/audio/ui/`, `CREDITS.md`: two new interface sounds, added per `docs/audio-assets.md`.
- The map gets the world change through the shared paused mode; `src/ui/mapScreen.ts` and its overlay are unchanged.
- No new dependencies. No save-data or settings-schema changes.
