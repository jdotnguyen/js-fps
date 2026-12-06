/**
 * The DOM the opening cinematic's run needs beside the scene (openingCinematic.ts): the black layer that covers the
 * session until it has drawn its first frame and then fades off, and the hold-to-skip prompt (the same one the cold open
 * and the intro use). Both are removed once they are done.
 */
import { SkipHold } from '../script/skipHold.ts';
import { XBOX_ACTIONS, type GamepadInput } from '../core/gamepad.ts';
import { CutsceneUi } from '../ui/hud/cutsceneUi.ts';
import type { OpeningRunDeps, OpeningSkip } from './openingCinematic.ts';

/** Under the scene's own layers (55, 60) and over the canvas and the HUD. */
const BLACK_Z = 50;
/** Over the scene, so the prompt shows during it. */
const PROMPT_Z = 70;

export function createOpeningBlack(parent: HTMLElement): OpeningRunDeps['black'] {
  let layer: HTMLElement | null = null;
  return {
    raise() {
      if (layer) return;
      layer = parent.ownerDocument.createElement('div');
      layer.setAttribute('aria-hidden', 'true');
      layer.style.cssText = `position:fixed;inset:0;background:#000;z-index:${BLACK_Z};pointer-events:none;opacity:1`;
      parent.append(layer);
    },
    fadeOut(seconds) {
      const el = layer;
      layer = null;
      if (!el) return Promise.resolve();
      el.style.transition = `opacity ${seconds}s ease`;
      return new Promise((resolve) => {
        // One frame at full black first, so the transition has something to run from.
        requestAnimationFrame(() => {
          el.style.opacity = '0';
          setTimeout(() => {
            el.remove();
            resolve();
          }, seconds * 1000);
        });
      });
    },
  };
}

export interface OpeningSkipOptions {
  parent: HTMLElement;
  settings(): { skipHoldSeconds: number; skipAssist: boolean };
  keys(): readonly string[];
  label(): string;
  gamepad?: GamepadInput;
}

/** Hold the skip key for the skip hold time (or, with assist on, press it once) to skip. */
export function createOpeningSkip(o: OpeningSkipOptions): OpeningSkip {
  let off: (() => void) | null = null;
  return {
    arm(skip) {
      if (off) return;
      const host = o.parent.ownerDocument.createElement('div');
      host.style.cssText = `position:fixed;inset:0;z-index:${PROMPT_Z};pointer-events:none`;
      o.parent.append(host);
      const ui = new CutsceneUi(host);
      const hold = new SkipHold();
      let held = false;
      let padHeld = false;
      let pressed = false;
      let hint = 0;
      let raf = 0;
      let last = 0;
      let done = false;
      const HINT = 2.5;
      const frame = (now: number): void => {
        raf = 0;
        const dt = Math.min(1, Math.max(0, (now - last) / 1000));
        last = now;
        const { skipHoldSeconds: seconds, skipAssist: assist } = o.settings();
        const fired = hold.update(dt, { held: held || padHeld, pressed }, { seconds, assist });
        pressed = false;
        hint = Math.max(0, hint - dt);
        if (fired) {
          done = true;
          ui.setSkip(true, 'Skipping…', 1);
          skip();
          return;
        }
        const label = o.label();
        const text = hold.armed ? `Skipping… press [${label}] again to cancel` : assist ? `Press [${label}] to skip` : `Hold [${label}] to skip`;
        ui.setSkip(hint > 0 || hold.progress > 0 || hold.armed, text, hold.progress);
        if (hint > 0 || hold.progress > 0 || hold.armed || held || padHeld) raf = requestAnimationFrame(frame);
      };
      const wake = (): void => {
        if (done || raf !== 0) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      };
      const onKey = (e: KeyboardEvent): void => {
        if (done || !o.keys().includes(e.code)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'keydown') {
          if (!e.repeat) pressed = true;
          held = true;
        } else held = false;
        hint = HINT;
        wake();
      };
      addEventListener('keydown', onKey, true);
      addEventListener('keyup', onKey, true);
      o.gamepad?.quarantine();
      const offPad = o.gamepad?.onFrame((state) => {
        const button = XBOX_ACTIONS.skipCutscene!;
        const down = state.down.has(button);
        const edge = state.pressed.has(button);
        if (done || (down === padHeld && !edge)) return;
        padHeld = down;
        pressed ||= edge;
        hint = HINT;
        wake();
      });
      const offActivity = ui.onActivity(() => {
        hint = HINT;
        wake();
      });
      off = () => {
        done = true;
        cancelAnimationFrame(raf);
        removeEventListener('keydown', onKey, true);
        removeEventListener('keyup', onKey, true);
        offActivity();
        offPad?.();
        o.gamepad?.quarantine();
        host.remove();
        off = null;
      };
    },
    disarm() {
      off?.();
    },
  };
}
