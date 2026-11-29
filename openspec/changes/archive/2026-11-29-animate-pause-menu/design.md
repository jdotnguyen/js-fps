# Design

## Context

See proposal.md for motivation and specs/pause-transitions for the required behaviour.

Current state that shapes the approach:

- `Menu` (`src/ui/menus/menu.ts`) rebuilds its panel on every `show`, `push`, `back` and `refresh`, and `hide()` empties the root and sets `hidden` at once. There is no difference between "opened from gameplay" and "changed screen".
- `screens.ts` shows `pauseScreen` on `game:mode` → `paused` and `saveStationScreen` on `game:saveStation`, and hides on any other mode. The map sets mode `paused` too, then hides the menu and draws its own overlay (ADR-0024).
- While frozen, the render loop in `session.ts` keeps running the full post chain every frame. `post.render(simTime)` receives the frozen sim time, but the loop also has the real `frameDt`. Menus and the HUD already run on real time.
- The final grade (`createGradeEffect` in `src/render/post.ts`) owns `uAberration`, `uVignette`, a damage desaturate and more. Its uniforms are plain `THREE.Uniform`s, so changing a value never rebuilds the shader.
- `game.resume()` sets mode `playing` and calls `input.requestLock()` inside the click or key handler. Pointer lock needs that user gesture.
- `shell.ts` plays `uiMenuOpen` from a `MutationObserver` on the menu root's `hidden` attribute, so every show (title included) gets the same sound.
- A tutorial pop-up freezes the scene without changing `game.mode` (it stays `playing`).

## Goals / Non-Goals

**Goals:**

- A single place for the panel motion (CSS plus a small amount of DOM state in `Menu`) and a single place for the world look (one grade control), each testable without a browser.
- No change to when the game pauses or resumes, or to pointer-lock timing.

**Non-Goals:**

- Snapshotting the frozen frame to stop rendering the full chain while paused. That's a performance change with its own trade-off (live settings preview) and belongs in a separate change.
- Animating sub-screen changes (Settings, Load game). They stay instant.
- Changing the map overlay's own entrance or the title screen's look.
- Moving the camera, FOV or anything else in the scene while paused.

## Decisions

### D1. Two layers: CSS panel, grade-shader world

The panel entrance is CSS keyframes on classes `Menu` adds. The world look is a new grade control. These are separate because the world look must also cover the map, which isn't part of `Menu`, and because the colour fringe needs the per-channel sampling the grade already does.

*Alternative:* animate `backdrop-filter: grayscale() brightness()` on `#menu`. That's simpler, but it can't fringe, doesn't cover the map overlay, would grey any DOM HUD under the menu, and a full-screen animated backdrop filter costs more than one uniform. Rejected.

### D2. The opening is marked by the caller, not detected

`Menu.show(screen, { entrance: 'visor' })` takes an optional entrance. `push`, `back` and `refresh` never pass one, so sub-screens can't replay it. `screens.ts` passes `'visor'` only for `pauseScreen` and `saveStationScreen`; the title screen passes nothing. `Menu` exposes the last entrance (`menu.entrance`) for the sound choice (D7).

The panel gets `menu-enter-visor` and the root gets `reduced-motion` / `reduced-flashing` classes from settings, the same pattern `coldOpen.ts` uses. The entrance class is removed on the panel's last `animationend`, or by a timeout safety net at 450 ms.

*Alternative:* detect "from gameplay" inside `Menu` by watching `root.hidden`. Rejected because the save station and pause both come from gameplay while the title also comes from hidden. Only the caller knows which.

### D3. Timeline

```
  t (ms)   0    80   160  240  320  400
  line     [====]                        left border draws top to bottom (scaleY)
  unfold     [========]                  panel mask opens left to right
  decode         [=======]               title characters resolve left to right
  buttons          [============]        each button: opacity/translateX, --i * 30 ms delay
  tear                    [=]            one visor-glitch frame (skipped with reduced flashing)
```

Reduced motion: the panel does `opacity 0 -> 1` over 150 ms and nothing else.

The unfold is a mask rather than a `clip-path`, because a clipped area takes no clicks and a button still to be revealed must be clickable. The dark shade behind the panel (`#menu::before`) fades in with the entrance and out with the close, so it doesn't pop in or out around the panel.

Buttons use `animation-fill-mode: backwards` on opacity only, so a button that hasn't faded in yet is still in place, focusable and clickable (spec: usable while it animates). Nothing animates `display`, `visibility` or `pointer-events`.

### D4. The world look: one grade control driven on real time

Add `uPause` (0..1, amount) and `uPauseFringe` (0..1, pulse) to `GradeUniforms`. In the shader, after the damage and hit passes and before the vignette:

- desaturate toward luma by about `0.75 * uPause`, with a slight cold tint (the visor's cyan) so it reads as the visor rather than grey
- dim by about `0.35 * uPause`
- add `uPauseFringe * k` to the existing aberration offset

A pure module, `src/ui/pauseLook.ts`, owns the curve:

```
step(state, { target, dt, reducedMotion, reducedFlashing }) -> { amount, fringe }
```

- `target` is 1 while `game.mode === 'paused'` (pause menu, save station, map, and the pause menu over a tutorial pop-up) and 0 otherwise. A tutorial pop-up alone leaves mode `playing`, so it gets no look, and no extra condition is needed.
- Rising: ease-out to 1 over 250 ms; the fringe is a single pulse peaking around 60 ms and gone by 200 ms. Falling: linear to 0 over 150 ms with no fringe.
- Reduced motion: linear fade (rise 150 ms, fall 150 ms). Reduced flashing: fringe is always 0.
- `snap(target)` jumps straight to the end state.

`session.ts` calls it each render with the real `frameDt` and writes the two uniforms. `quitToTitle` and session teardown call `snap(0)`, so the title never shows a half-faded grade (spec: quit to title).

*Alternative:* tween inside `post.ts`. Rejected: post shouldn't know about game modes, and a pure module is unit-testable.

### D5. Closing over the resumed game

`Menu.hide({ leave: true })` (used when mode goes `paused` -> `playing`) keeps the current panel but:

- marks the root `inert` and `aria-hidden`, and blurs focus, so it takes no input and isn't announced
- adds `menu-leave` (collapse back to the line, about 120 ms; a plain fade with reduced motion)
- clears the stack at once, so `menu.visible` is false straight away
- after `animationend` or a 200 ms timeout, empties the root and sets `hidden`

A `show()` during the leave cancels it and renders normally. `game.resume()` is untouched, so the lock request stays inside the gesture and the scene unfreezes on the same frame.

The `hidden`-attribute observer in `shell.ts` therefore fires later than today on close. It only acts when the root becomes visible, so nothing changes for it.

Esc on the menu stops at the menu (`stopPropagation`, as the map and terminal screens do). Otherwise the press that resumes carries on to the session's Esc-to-pause handler, which sees a playing game with a free mouse and pauses again at once. A held key's repeats are ignored. The browser may refuse to capture the mouse on an Esc press, and the "click to continue" prompt covers that.

### D6. Decode: real text stays in the page

The heading follows the existing `titleArt` pattern: an `sr-only` span with the real title, plus an `aria-hidden` visual span. For the visor entrance, the visual span's characters start scrambled and resolve left to right on `requestAnimationFrame` over about 160 ms. Characters come from a set the menu's monospace font has (`#/\\<>=+01_`), so each cell is the same width and nothing shifts. With reduced motion, the visual span shows the real text from the start.

The rAF stops when the entrance ends, the panel re-renders or the menu hides.

### D7. Sounds

`shell.ts` keeps one observer but chooses the sample: `menu.entrance === 'visor'` plays `uiVisorEngage`, otherwise `uiMenuOpen` as now. A `game:mode` listener plays `uiVisorDisengage` when the mode goes from `paused` to `playing` and the last entrance was `'visor'`. Leaving the map is excluded, because the map hides the menu, which resets the entrance. Both go on the `ui` bus, so they're heard over the held scene (game-pause: only the menu is heard).

The files are sourced by `docs/audio-assets.md` (CC0 or royalty-free first, ElevenLabs only if nothing fits), registered under `samples` in `src/audio/sounds/ui.ts`, and credited in `CREDITS.md`. If a sample hasn't loaded, fall back to `uiMenuOpen` for engage and silence for disengage. No procedural fallback.

### D8. Hidden tab

When the pause comes from `visibilitychange` (`document.hidden` is true at the time of `show`), `Menu` adds `menu-instant` (no animation) and session calls `pauseLook.snap(1)`. The player comes back to a finished paused look. CSS animations in a background tab otherwise finish or stall depending on the browser, so don't rely on either.

## Risks / Trade-offs

- [Desaturation stacks with the low-health desaturate and could crush a near-dead frame to black] → Apply the pause dim as a mix toward a lifted floor rather than a multiply, and test with `uDamage = 1`.
- [The Eye adaptation toggle's effect is harder to judge under a desaturated, dimmed world] → Accepted. Quality and other changes stay visible, and the look is gone the moment the player resumes. If playtesting finds it a problem, the Settings sub-screen can ease the look to half, which would be a follow-up spec change.
- [The panel's leave keeps DOM in the root for up to 200 ms] → `inert` plus `aria-hidden` plus an empty stack, and `show()` cancels it, so neither input nor a quick re-pause sees stale state.
- [The fringe pulse could read as a hit or damage effect] → Keep it cool-toned (no red), small, and under 200 ms. Check it in a playtest next to a real hit flash.
- [A rapid Esc, Resume, Esc sequence] → Chrome won't relock within about 1 s of Esc. The existing "click to continue" prompt handles that, and both the tween and the CSS restart cleanly from any state.

## Migration Plan

None. No save-data, settings-schema or asset-format changes. Rollback means reverting the change. The grade defaults (`uPause = 0`) leave the image as it is today.

## Open Questions

- Exact source or generation route for the two visor sounds. `docs/audio-assets.md` has no UI generation script, so the implementer picks a CC0 or royalty-free clip first, or adds a manifest entry if generating. This doesn't affect the spec or tasks.
- Final tuning of the desaturate, dim and tint amounts, decided in a playtest against dark rooms (R06, the flooded tunnel) and bright ones.
