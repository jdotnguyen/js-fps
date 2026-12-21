import type { GamepadFrame } from '../../../../core/gamepad.ts';
import type { SessionServices } from '../../../episodeSession.ts';
import './panel.css';

export function controls(s: SessionServices) {
  const panel = document.createElement('section');
  panel.className = 'road-games';
  panel.role = 'dialog';
  const held = new Set<string>();
  let release: (() => void) | undefined;
  let back: () => void;
  let padX = 0, padY = 0;
  let steering = false;

  function item<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, parent: HTMLElement = panel) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }

  function clearInput() {
    held.clear();
    padX = padY = 0;
    s.input?.discardActions();
    s.resetController();
  }

  function title(name: string, detail: string, exit: () => void, arcade = false) {
    if (!release) {
      release = s.player.control.push({ move: 'locked', look: 'locked', interact: false, weapons: false }, 'road_panel');
      s.ui.append(panel);
      if (document.pointerLockElement) document.exitPointerLock();
    }
    clearInput();
    panel.replaceChildren();
    panel.scrollTop = 0;
    panel.setAttribute('aria-label', name);
    item('header', detail);
    item('h2', name);
    back = exit;
    steering = arcade;
  }

  function button(label: string, action: () => void, parent?: HTMLElement) {
    const el = item('button', label, parent);
    el.onclick = () => {
      if (release && s.game.mode === 'playing') action();
    };
    if (panel.querySelectorAll('button').length === 1) el.focus({ preventScroll: true });
    return el;
  }

  function screen(height: number) {
    const el = item('canvas', '');
    el.width = 640;
    el.height = height;
    return el.getContext('2d')!;
  }

  function focus(delta: number) {
    const list = [...panel.querySelectorAll('button')];
    const current = list.findIndex(el => el === document.activeElement);
    list[(current + list.length + delta) % list.length]?.focus();
  }
  function click() {
    (panel.querySelector<HTMLButtonElement>('button:focus') ?? panel.querySelector('button'))?.click();
  }
  function close(abort = false) {
    if (!release) return;
    panel.remove();
    panel.replaceChildren();
    clearInput();
    release();
    release = undefined;
    if (!abort) s.input?.requestLock();
  }

  function keydown(e: KeyboardEvent) {
    if (!release || s.game.mode !== 'playing') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    held.add(e.code);
    if (e.key === 'Escape') back();
    else if (e.key === 'Enter' || e.key === ' ') click();
    else if (e.key === 'Tab') focus(e.shiftKey ? -1 : 1);
    else if (!steering && e.key.startsWith('Arrow')) focus(['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1);
  }
  function keyup(e: KeyboardEvent) { held.delete(e.code); }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('keyup', keyup, true);
  window.addEventListener('blur', clearInput);
  const off = s.events.on('game:mode', () => {
    if (!release) return;
    clearInput();
    panel.hidden = s.game.mode !== 'playing';
    if (!panel.hidden && document.pointerLockElement) document.exitPointerLock();
  });

  return {
    panel, item, title, button, screen, close,
    active: () => !!release,
    axes() {
      const axis = (a: string, b: string) => Number(held.has(a) || held.has(b));
      return [padX || axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
        padY || axis('KeyS', 'ArrowDown') - axis('KeyW', 'ArrowUp')] as const;
    },
    controller({ pressed, move, down }: GamepadFrame) {
      if (!release) return false;
      if (pressed.has('B')) back();
      else if (pressed.has('A')) click();
      else if (steering) {
        padX = move.x || Number(down.has('Right')) - Number(down.has('Left'));
        padY = move.y || Number(down.has('Down')) - Number(down.has('Up'));
      } else if (pressed.has('Up') || pressed.has('Left')) focus(-1);
      else if (pressed.has('Down') || pressed.has('Right')) focus(1);
      return true;
    },
    dispose() {
      close(true);
      off();
      window.removeEventListener('keydown', keydown, true);
      window.removeEventListener('keyup', keyup, true);
      window.removeEventListener('blur', clearInput);
    },
  };
}
export type Panel = ReturnType<typeof controls>;
