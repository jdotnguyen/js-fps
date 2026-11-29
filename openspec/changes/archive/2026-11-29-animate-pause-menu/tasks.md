# Tasks

## 1. Paused-world look (design D4)

- [x] 1.1 Add `src/ui/pauseLook.ts` with `step()` and `snap()` as in D4 (250 ms ease-out rise with a fringe pulse under 200 ms, 150 ms fall, reduced-motion linear 150 ms, reduced-flashing zero fringe), and `src/ui/pauseLook.test.ts` covering rise, fall, the fringe window, both accessibility flags, `snap`, and a reversal mid-rise; verify with `npm test -- src/ui/pauseLook.test.ts`
- [x] 1.2 Add `uPause` and `uPauseFringe` to `GradeUniforms` and the grade shader in `src/render/post.ts` (desaturate with a cold tint, dim toward a lifted floor, fringe added to the aberration offset; both 0 by default), and extend the existing post tests to assert that the defaults leave the grade unchanged; verify with `npm test` on the touched post test file and `npm run typecheck`
- [x] 1.3 In `src/app/session.ts`, drive `pauseLook` each render from real `frameDt` with target `game.mode === 'paused'`, write the two uniforms, and `snap(0)` on quit to title and teardown; verify with `npm test -- src/game/sceneFreeze.test.ts src/game/game.test.ts` (the scene still holds) and `npm run typecheck`

## 2. Panel entrance and leave (design D2, D3, D5, D6, D8)

- [x] 2.1 Extend `Menu` in `src/ui/menus/menu.ts` with `show(screen, { entrance })`, the `entrance` getter, `hide({ leave })` (inert plus aria-hidden, empty stack at once, root emptied after `animationend` or 200 ms, cancelled by `show`), `menu-instant` when `document.hidden`, and the root `reduced-motion` / `reduced-flashing` classes; add `src/ui/menus/menu.dom.test.ts` (following `coldOpen.dom.test.ts`) asserting that `push`/`back` never get the entrance class, that `visible` is false during the leave, that a show during the leave restores a live panel, and that focus lands on the first button immediately; verify with `npm test -- src/ui/menus/menu.dom.test.ts`
- [x] 2.2 Add the decode heading (sr-only real text plus an aria-hidden scrambled span resolving on rAF over about 160 ms with a fixed-width character set; real text at once with reduced motion), with DOM tests that the accessible name is the real title throughout and that the visual span's length never changes; verify with `npm test -- src/ui/menus/menu.dom.test.ts`
- [x] 2.3 Add the `menu-enter-visor`, `menu-leave` and `menu-instant` keyframes and stagger (`--i`, opacity-only `backwards` fill) to `src/ui/styles/menu.css` per the D3 timeline, plus the reduced-motion fade and reduced-flashing removal of the tear; verify in task 4.1
- [x] 2.4 In `src/ui/menus/screens.ts`, pass `{ entrance: 'visor' }` for `pauseScreen` and `saveStationScreen` only, and use `hide({ leave: true })` when the mode goes from `paused` to `playing`; verify with `npm test` on any existing screens tests and `npm run typecheck`

- [x] 2.5 Make Esc on the open pause menu or save station resume and stay resumed (added during apply, at the player's request): in `menu.ts` keep the Escape press inside the menu (`stopPropagation`, as the map and terminal screens do) so the session's Esc-to-pause handler never sees it, and ignore a held key's repeats; cover both in `menu.dom.test.ts`; verify with `npm test -- src/ui/menus/menu.dom.test.ts` and in task 4.1

## 3. Visor sounds (design D7)

- [x] 3.1 Source or generate `ui-visor-engage` and `ui-visor-disengage` following `docs/audio-assets.md` (licence check, loudness-matched to `ui-menu-open.mp3`), add them under `public/assets/audio/ui/`, register them in `samples` in `src/audio/sounds/ui.ts`, and add their `CREDITS.md` lines; verify that the sound registry tests pass (`npm test` on `src/audio/sounds/*.test.ts` or the registry test that lists samples)
- [x] 3.2 In `src/app/shell.ts`, choose `uiVisorEngage` vs `uiMenuOpen` from `menu.entrance` (falling back to `uiMenuOpen` if the sample isn't loaded), and play `uiVisorDisengage` on `paused` -> `playing` after a visor entrance; extend `src/audio/menuMusic.test.ts` or add a shell-level test if one exists, otherwise cover in 4.1; verify with `npm run typecheck`

## 4. Integration check

- [x] 4.1 Playtest with `npm run playtest:serve` (own headless browser, `?slot=scratch`, per `docs/PLAYTEST.md`), checking every pause-transitions scenario: pause, save station, map, tutorial pop-up alone and under the pause menu, Settings and back (no replay), Esc then Enter within 100 ms, a click during the entrance, quit to title, a hidden tab, reduced motion, reduced flashing, the screen-reader name, the sounds, and a pause at low health in a dark room. Capture a short clip of the entrance and the close for the PR, then stop the server and close the browser
- [x] 4.2 Run `npm run typecheck` and `npm test`, then `openspec validate animate-pause-menu --strict`, and confirm all pass (accepted by the player on 2026-11-29 with 2717 of 2727 tests passing: the 10 failures are in the Voss death scene, blade creature poses, latched vents and Power Bay data, outside this change)

## Workflow follow-up

- Archive the change after review, which merges the `game-pause` delta and creates the `pause-transitions` spec.
