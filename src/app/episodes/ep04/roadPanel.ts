import type { SessionServices } from '../../episodeSession.ts';
import type { GamepadFrame } from '../../../core/gamepad.ts';
import './roadPanel.css';

export type Choices = Record<string, () => void>;
export function roadPanel(s: SessionServices) {
  const panel = document.createElement('section');
  panel.className = 'road-panel';
  panel.setAttribute('role', 'dialog');
  let release: (() => void) | undefined;
  let onClose: (() => void) | undefined;
  const buttons = () => [...panel.querySelectorAll('button')];
  function close(reset = false) {
    if (!release) return;
    panel.remove();
    panel.replaceChildren();
    release();
    release = undefined;
    s.resetController();
    s.input?.discardMovement();
    const exit = onClose;
    onClose = undefined;
    if (!reset) {
      s.input?.requestLock();
      exit?.();
    }
  }
  function show(title: string, copy: string, choices: Choices = {}, art?: HTMLElement, exit?: () => void) {
    if (!release) {
      release = s.player.control.push(
        { move: 'locked', look: 'locked', interact: false, weapons: false },
        'road_focus'
      );
      s.resetController();
      panel.hidden = false;
      s.ui.append(panel);
      if (document.pointerLockElement) document.exitPointerLock();
    }
    onClose = exit;
    const h = document.createElement('h2'),
      p = document.createElement('p'),
      nav = document.createElement('div');
    h.textContent = title;
    p.textContent = copy;
    panel.setAttribute('aria-label', title);
    panel.replaceChildren(h, ...(art ? [art] : []), p, nav);
    for (const [label, action] of Object.entries({ ...choices, Back: () => close() })) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => {
        if (release && s.game.mode === 'playing') action();
      };
      nav.append(b);
    }
    panel.scrollTop = 0;
    buttons()[0]?.focus({ preventScroll: true });
  }
  function navigate(n: number) {
    const all = buttons();
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + n + all.length) % all.length]?.focus();
  }
  function key(e: KeyboardEvent) {
    if (!release || s.game.mode !== 'playing') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') close();
    else if (['Enter', ' '].includes(e.key) && !e.repeat)
      buttons()
        .find((b) => b === document.activeElement)
        ?.click();
    else if (e.key.startsWith('Arrow') || e.key === 'Tab')
      navigate(e.shiftKey || ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1);
  }
  const off = s.events.on('game:mode', () => {
    if (!release) return;
    panel.hidden = s.game.mode !== 'playing';
    if (!panel.hidden && document.pointerLockElement) document.exitPointerLock();
  });
  window.addEventListener('keydown', key, true);
  return {
    show,
    close,
    active: () => !!release,
    controller({ pressed }: GamepadFrame) {
      if (!release) return false;
      if (pressed.has('B')) close();
      else if (pressed.has('A'))
        buttons()
          .find((b) => b === document.activeElement)
          ?.click();
      else if (pressed.has('Left') || pressed.has('Up')) navigate(-1);
      else if (pressed.has('Right') || pressed.has('Down')) navigate(1);
      return true;
    },
    dispose() {
      close(true);
      off();
      window.removeEventListener('keydown', key, true);
    },
  };
}
