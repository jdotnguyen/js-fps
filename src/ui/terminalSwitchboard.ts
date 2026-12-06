import { GamepadNavigation, gamepadUsed, type GamepadFrame } from '../core/gamepad.ts';
import type { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import { getSwitchboard, SwitchboardState, type SwitchDef } from '../game/switchboard.ts';
import { h } from './dom.ts';
import { DEFAULT_TERMINAL_TIMINGS, type TerminalPuzzleTimings } from './terminalPuzzle.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** A world `wall_terminal` with a `switchboardId` asks to open its switchboard (terminal-switchboard spec). */
    'switchboard:open': { id: string; switchboardId: string };
    /** One override engaged on the overlay. */
    'switchboard:toggle': { id: string; switchboardId: string; switchId: string };
    /** Every required override engaged: emitted once the overlay has faded back into gameplay. */
    'switchboard:completed': { id: string; switchboardId: string };
    /** Script or restore: set a switchboard terminal's screen (`offline` | `ready` | `solved`). */
    'switchboard:state': { id: string; state: 'offline' | 'ready' | 'solved' };
  }
}

export interface TerminalSwitchboardDeps {
  parent: HTMLElement;
  events: EventBus;
  /** Play a terminal UI sound (`uiHover`, `uiSelect`, `terminalBoot`, `terminalSolved`). */
  playSound: (name: SoundName, gain?: number) => void;
  /** Resume gameplay and re-lock the pointer after the overlay closes. */
  close: () => void;
  timings?: Partial<TerminalPuzzleTimings>;
}

interface Row {
  sw: SwitchDef;
  btn: HTMLButtonElement;
  stateEl: HTMLElement;
  readoutValue: HTMLElement;
}

/**
 * Full-screen phosphor CRT command switchboard (terminal-switchboard spec, openspec ep02-keeper-and-track-escape D2).
 *
 * Shares the `.term-*` bezel, fades and audio of the circuit puzzle (`TerminalPuzzleScreen`) but has no grid: each
 * numbered override row latches on a click or its number key, updates its readout, and emits `switchboard:toggle`.
 * The last required override holds on the banner, fades back and emits `switchboard:completed`. Escape backs out and
 * keeps the engaged overrides for that terminal until `level:reset`.
 */
export class TerminalSwitchboardScreen {
  private readonly d: TerminalSwitchboardDeps;
  private readonly timings: TerminalPuzzleTimings;
  private readonly root: HTMLElement;
  private readonly sysEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly readoutsEl: HTMLElement;
  private readonly rowsEl: HTMLElement;
  private readonly bannerBox: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly unsubs: Array<() => void> = [];

  /** Engaged overrides per terminal id, kept across Escape and cleared on `level:reset`. */
  private readonly engagedByTerminal = new Map<string, string[]>();
  private activeId: string | null = null;
  private state: SwitchboardState | null = null;
  private rows: Row[] = [];
  private lastHovered: string | null = null;
  private locked = false;
  private closing = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly padNavigation = new GamepadNavigation();

  constructor(deps: TerminalSwitchboardDeps) {
    this.d = deps;
    this.timings = { ...DEFAULT_TERMINAL_TIMINGS, ...deps.timings };

    this.sysEl = h('div', { class: 'term-sys' });
    this.titleEl = h('h2', { id: 'term-sb-title', class: 'term-title' });
    this.subtitleEl = h('p', { class: 'term-subtitle' });
    this.statusEl = h('span', { class: 'term-status', text: 'LOCKOUT ACTIVE' });
    const exitBtn = h('button', { type: 'button', class: 'term-exit' }, '[ESC] DISCONNECT');
    exitBtn.addEventListener('click', () => {
      if (!this.locked) {
        this.d.playSound('uiSelect');
        this.cancel();
      }
    });
    exitBtn.addEventListener('pointerenter', () => {
      if (!this.locked) this.d.playSound('uiHover');
    });

    const header = h(
      'header',
      { class: 'term-header' },
      h('div', {}, this.sysEl, this.titleEl, this.subtitleEl),
      h('div', { class: 'term-header-right' }, this.statusEl, exitBtn),
    );

    this.readoutsEl = h('div', { class: 'term-sb-readouts', 'aria-live': 'polite' });
    this.rowsEl = h('div', { class: 'term-sb-rows', role: 'group', 'aria-label': 'Override switches' });
    this.bannerBox = h('div', { class: 'term-banner-box' });
    const stage = h(
      'div',
      { class: 'term-stage term-sb-stage' },
      h('div', { class: 'term-sb-board' }, this.readoutsEl, this.rowsEl),
      h('div', { class: 'term-banner', 'aria-live': 'polite' }, this.bannerBox),
    );

    this.countEl = h('span', { class: 'term-nodes' });
    const footer = h(
      'footer',
      { class: 'term-footer' },
      h('span', { text: 'CLICK / [1]-[9] / A: ENGAGE  |  D-PAD: SELECT  |  ESC / B: DISCONNECT' }),
      this.countEl,
    );

    const crt = h('div', { class: 'term-crt' }, header, stage, footer);
    this.root = h(
      'div',
      {
        class: 'term-screen term-switchboard',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'term-sb-title',
        hidden: true,
        tabindex: -1,
      },
      crt,
    );
    this.root.addEventListener('keydown', this.onKeyDown);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    deps.parent.append(this.root);

    this.unsubs.push(
      deps.events.on('game:switchboard', ({ id, switchboardId }) => this.open(id, switchboardId)),
      deps.events.on('level:reset' as never, () => this.engagedByTerminal.clear()),
      deps.events.on('game:mode', ({ mode }) => {
        if (mode !== 'paused' && !this.closing) this.hideImmediate();
      }),
    );
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  controller(frame: GamepadFrame): boolean {
    if (!this.state || this.closing) return false;
    if (this.locked) return true;
    if (frame.pressed.has('B')) {
      this.d.playSound('uiSelect');
      this.cancel();
      return true;
    }
    if (gamepadUsed(frame)) this.root.classList.add('controller-focus');
    const direction = this.padNavigation.read(frame, false);
    const confirm = frame.pressed.has('A');
    if (!direction && !confirm) return true;
    const available = this.rows.filter((row) => !row.btn.disabled);
    if (!available.length) return true;
    const index = available.findIndex((row) => row.btn === document.activeElement);
    const step = direction === 'Up' || direction === 'Left' ? -1 : 1;
    const nextIndex = index < 0 ? 0 : direction ? (index + step + available.length) % available.length : index;
    const next = available[nextIndex];
    if (!next) return true;
    next.btn.focus({ preventScroll: true });
    if (confirm) {
      this.engage(next.sw.id);
      if (next.btn.disabled) available[(nextIndex + 1) % available.length]?.btn.focus({ preventScroll: true });
    }
    return true;
  }

  get current(): SwitchboardState | null {
    return this.state;
  }

  open(id: string, switchboardId: string): void {
    this.clearTimers();
    const def = getSwitchboard(switchboardId);
    this.activeId = id;
    this.state = new SwitchboardState(def, this.engagedByTerminal.get(id) ?? []);
    this.locked = false;
    this.closing = false;
    this.lastHovered = null;

    this.sysEl.textContent = def.header;
    this.titleEl.textContent = def.title;
    this.subtitleEl.textContent = def.subtitle;
    this.bannerBox.textContent = def.banner;
    this.statusEl.textContent = 'LOCKOUT ACTIVE';
    this.root.classList.remove('solved', 'crt-on', 'visible');
    this.buildBoard();
    this.syncVisuals();

    this.root.hidden = false;
    this.root.focus({ preventScroll: true });
    void this.root.offsetWidth;
    this.root.classList.add('visible');
    this.d.playSound('terminalBoot', 1.4);
    this.after(this.timings.fadeMs, () => {
      if (this.root.hidden || this.closing) return;
      this.root.classList.add('crt-on');
    });
  }

  /** Hover an override row; plays `uiHover` once per row change, and never for an engaged row. */
  hoverSwitch(switchId: string): void {
    if (!this.state || this.locked || this.closing) return;
    if (switchId === this.lastHovered || this.state.isEngaged(switchId)) return;
    this.lastHovered = switchId;
    this.d.playSound('uiHover');
  }

  /** Engage an override row from a click, its number key, or a test. */
  engage(switchId: string): void {
    if (!this.state || !this.activeId || this.locked || this.closing) return;
    if (!this.state.engage(switchId)) return;
    this.engagedByTerminal.set(this.activeId, [...this.state.engaged]);
    this.d.playSound('uiSelect');
    this.syncVisuals();
    this.d.events.emit('switchboard:toggle', { id: this.activeId, switchboardId: this.state.def.id, switchId });
    if (this.state.complete) this.onComplete();
  }

  /** Back out to gameplay without completing; engaged overrides stay engaged. */
  cancel(): void {
    if (!this.isOpen || this.closing || this.locked) return;
    this.fadeOutAndClose(null);
  }

  dispose(): void {
    this.clearTimers();
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.root.removeEventListener('keydown', this.onKeyDown);
    this.root.remove();
  }

  private onComplete(): void {
    if (!this.activeId || !this.state) return;
    this.locked = true;
    this.statusEl.textContent = 'OVERRIDE COMPLETE';
    this.root.classList.add('solved');
    this.d.playSound('terminalSolved', 1.5);
    const payload = { id: this.activeId, switchboardId: this.state.def.id };
    this.after(this.timings.solveHoldMs, () => this.fadeOutAndClose(payload));
  }

  private fadeOutAndClose(completed: { id: string; switchboardId: string } | null): void {
    if (this.closing) return;
    this.closing = true;
    this.locked = true;
    this.root.classList.remove('crt-on');
    this.after(this.timings.fadeMs, () => {
      this.d.close();
      this.root.classList.remove('visible');
      if (completed) this.d.events.emit('switchboard:completed', completed);
      this.after(this.timings.fadeMs, () => this.hideImmediate());
    });
  }

  private hideImmediate(): void {
    this.clearTimers();
    this.root.hidden = true;
    this.root.classList.remove('visible', 'crt-on', 'solved');
    this.activeId = null;
    this.state = null;
    this.locked = false;
    this.closing = false;
    this.lastHovered = null;
  }

  private buildBoard(): void {
    if (!this.state) return;
    const readouts: HTMLElement[] = [];
    this.rows = [];
    this.state.def.switches.forEach((sw, i) => {
      const readoutValue = h('span', { class: 'term-sb-value' });
      readouts.push(h('div', { class: 'term-sb-readout', 'data-switch': sw.id }, h('span', { class: 'term-sb-key', text: `${sw.readout}:` }), readoutValue));
      const stateEl = h('span', { class: 'term-sb-state' });
      const btn = h(
        'button',
        { type: 'button', class: 'term-sb-row', 'data-switch': sw.id },
        h('span', { class: 'term-sb-num', text: `[${i + 1}]` }),
        h('span', { class: 'term-sb-label', text: sw.label }),
        stateEl,
      );
      btn.addEventListener('pointerenter', () => this.hoverSwitch(sw.id));
      btn.addEventListener('focus', () => this.hoverSwitch(sw.id));
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.engage(sw.id);
      });
      this.rows.push({ sw, btn, stateEl, readoutValue });
    });
    this.readoutsEl.replaceChildren(...readouts);
    this.rowsEl.replaceChildren(...this.rows.map((r) => r.btn));
  }

  private syncVisuals(): void {
    if (!this.state) return;
    let required = 0;
    let done = 0;
    for (const row of this.rows) {
      const on = this.state.isEngaged(row.sw.id);
      row.btn.classList.toggle('engaged', on);
      row.btn.disabled = on;
      row.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      row.stateEl.textContent = on ? 'ENGAGED' : 'STANDBY';
      row.readoutValue.textContent = this.state.readoutText(row.sw);
      row.readoutValue.classList.toggle('live', on);
      if (row.sw.required !== false) {
        required++;
        if (on) done++;
      }
    }
    this.countEl.textContent = `OVERRIDES: ${done} / ${required}`;
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!this.locked) {
        this.d.playSound('uiSelect');
        this.cancel();
      }
      return;
    }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m && this.state) {
      const sw = this.state.def.switches[Number(m[1]) - 1];
      if (sw) {
        e.preventDefault();
        this.engage(sw.id);
      }
    }
  };

  private after(ms: number, fn: () => void): void {
    if (ms <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
  }

  private clearTimers(): void {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
  }
}
