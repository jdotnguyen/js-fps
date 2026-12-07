import { GamepadNavigation, gamepadUsed, type GamepadFrame } from '../core/gamepad.ts';
import type { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import { getSignalLock, SignalLockState, type SignalTuningSnapshot } from '../game/signalLock.ts';
import { h } from './dom.ts';
import { DEFAULT_TERMINAL_TIMINGS, type TerminalPuzzleTimings } from './terminalPuzzle.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** World `relay_signal_console` requests opening the oscilloscope Signal Lock overlay. */
    'signal:open': { id: string; lockId: string };
    /** One queued distress packet flushed to the surface relay. */
    'signal:packet': { id: string; lockId: string; sent: number; total: number };
    /** Carrier hold severed and all queued distress packets transmitted. */
    'signal:completed': { id: string; lockId: string };
  }
}

export interface SignalLockTimings extends TerminalPuzzleTimings {
  /** Milliseconds between each flushed distress packet LED step. */
  packetMs: number;
}

export const DEFAULT_SIGNAL_TIMINGS: SignalLockTimings = {
  ...DEFAULT_TERMINAL_TIMINGS,
  packetMs: 160,
};

export interface SignalLockDeps {
  parent: HTMLElement;
  events: EventBus;
  playSound: (name: SoundName, gain?: number) => void;
  close: () => void;
  timings?: Partial<SignalLockTimings>;
}

/**
 * Full-screen retro CRT oscilloscope Signal Lock terminal (signal-lock-terminal spec,
 * openspec ep03-skybridge-and-relay D3).
 *
 * Lets the player tune frequency & phase onto an active administrative carrier hold (`1.9 s` Tokyo uplink),
 * sever the hold, and flush all 7 queued distress packets. Preserves tuning across Escape/B cancel until `level:reset`.
 */
export class SignalLockScreen {
  private readonly d: SignalLockDeps;
  private readonly timings: SignalLockTimings;
  private readonly root: HTMLElement;
  private readonly sysEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly freqValEl: HTMLElement;
  private readonly phaseValEl: HTMLElement;
  private readonly freqInput: HTMLInputElement;
  private readonly phaseInput: HTMLInputElement;
  private readonly alignEl: HTMLElement;
  private readonly flushBtn: HTMLButtonElement;
  private readonly packetsEl: HTMLElement;
  private readonly bannerBox: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly unsubs: Array<() => void> = [];

  private readonly savedTuning = new Map<string, SignalTuningSnapshot>();
  private activeId: string | null = null;
  private state: SignalLockState | null = null;
  private packetPills: HTMLElement[] = [];
  private locked = false;
  private closing = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private rafId: number | null = null;
  private waveTime = 0;
  private readonly padNavigation = new GamepadNavigation();

  constructor(deps: SignalLockDeps) {
    this.d = deps;
    this.timings = { ...DEFAULT_SIGNAL_TIMINGS, ...deps.timings };

    this.sysEl = h('div', { class: 'term-sys' });
    this.titleEl = h('h2', { id: 'term-sig-title', class: 'term-title' });
    this.subtitleEl = h('p', { class: 'term-subtitle' });
    this.statusEl = h('span', { class: 'term-status', text: 'HOLD ACTIVE // 1.9S' });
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

    this.canvas = h('canvas', { class: 'term-sig-scope', width: '560', height: '190', 'aria-label': 'Carrier signal oscilloscope' }) as HTMLCanvasElement;
    this.alignEl = h('span', { class: 'term-sig-align', text: 'CARRIER MATCH: 0%' });

    this.freqValEl = h('span', { class: 'term-sig-val', text: '00' });
    this.phaseValEl = h('span', { class: 'term-sig-val', text: '00' });
    this.freqInput = h('input', { type: 'range', min: '0', max: '100', step: '1', class: 'term-sig-slider', 'data-control': 'freq', 'aria-label': 'Carrier frequency' }) as HTMLInputElement;
    this.phaseInput = h('input', { type: 'range', min: '0', max: '100', step: '1', class: 'term-sig-slider', 'data-control': 'phase', 'aria-label': 'Carrier phase' }) as HTMLInputElement;

    this.freqInput.addEventListener('input', () => this.setFrequency(Number(this.freqInput.value)));
    this.phaseInput.addEventListener('input', () => this.setPhase(Number(this.phaseInput.value)));

    const mkNudge = (label: string, attr: string, fn: () => void): HTMLButtonElement => {
      const btn = h('button', { type: 'button', class: 'term-sig-step', 'data-nudge': attr }, label) as HTMLButtonElement;
      btn.addEventListener('click', () => fn());
      btn.addEventListener('pointerenter', () => {
        if (!this.locked) this.d.playSound('uiHover');
      });
      return btn;
    };

    const freqRow = h(
      'div',
      { class: 'term-sig-row' },
      h('span', { class: 'term-sig-label', text: 'FREQ (A/D)' }),
      mkNudge('-', 'freq-down', () => this.nudgeFrequency(-2)),
      this.freqInput,
      mkNudge('+', 'freq-up', () => this.nudgeFrequency(2)),
      this.freqValEl,
    );
    const phaseRow = h(
      'div',
      { class: 'term-sig-row' },
      h('span', { class: 'term-sig-label', text: 'PHASE (W/S)' }),
      mkNudge('-', 'phase-down', () => this.nudgePhase(-2)),
      this.phaseInput,
      mkNudge('+', 'phase-up', () => this.nudgePhase(2)),
      this.phaseValEl,
    );

    this.flushBtn = h(
      'button',
      { type: 'button', class: 'term-sig-flush', 'data-action': 'flush' },
      '[ENTER] SEVER 1.9S HOLD & FLUSH DISTRESS PACKETS',
    ) as HTMLButtonElement;
    this.flushBtn.addEventListener('click', () => this.triggerFlush());
    this.flushBtn.addEventListener('pointerenter', () => {
      if (!this.locked && this.state?.locked) this.d.playSound('uiHover');
    });

    this.packetsEl = h('div', { class: 'term-sig-packets', role: 'status', 'aria-live': 'polite' });
    this.bannerBox = h('div', { class: 'term-banner-box' });

    const board = h(
      'div',
      { class: 'term-sig-board' },
      h('div', { class: 'term-sig-scope-wrap' }, this.canvas, this.alignEl),
      h('div', { class: 'term-sig-controls' }, freqRow, phaseRow),
      this.packetsEl,
      this.flushBtn,
    );

    const stage = h(
      'div',
      { class: 'term-stage term-sig-stage' },
      board,
      h('div', { class: 'term-banner', 'aria-live': 'polite' }, this.bannerBox),
    );

    this.countEl = h('span', { class: 'term-nodes' });
    const footer = h(
      'footer',
      { class: 'term-footer' },
      h('span', { text: 'A/D OR LEFT/RIGHT: FREQ  |  W/S OR UP/DOWN: PHASE  |  ENTER / A: FLUSH  |  ESC / B: DISCONNECT' }),
      this.countEl,
    );

    const crt = h('div', { class: 'term-crt' }, header, stage, footer);
    this.root = h(
      'div',
      {
        class: 'term-screen term-signal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'term-sig-title',
        hidden: true,
        tabindex: -1,
      },
      crt,
    );

    this.root.addEventListener('keydown', this.onKeyDown);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    deps.parent.append(this.root);

    this.unsubs.push(
      deps.events.on('game:signal', ({ id, lockId }) => this.open(id, lockId)),
      deps.events.on('level:reset' as never, () => this.savedTuning.clear()),
      deps.events.on('game:mode', ({ mode }) => {
        if (mode !== 'paused' && !this.closing) this.hideImmediate();
      }),
    );
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  get current(): SignalLockState | null {
    return this.state;
  }

  open(id: string, lockId: string): void {
    this.clearTimers();
    this.stopScopeLoop();
    const def = getSignalLock(lockId);
    this.activeId = id;
    this.state = new SignalLockState(def, this.savedTuning.get(id));
    this.locked = false;
    this.closing = false;

    this.sysEl.textContent = def.header;
    this.titleEl.textContent = def.title;
    this.subtitleEl.textContent = def.subtitle;
    this.bannerBox.textContent = def.banner;
    this.root.classList.remove('solved', 'crt-on', 'visible', 'carrier-locked');

    this.packetPills = [];
    for (let i = 0; i < def.packets; i++) {
      this.packetPills.push(h('span', { class: 'term-sig-pill', 'data-pkt': String(i + 1), text: `PKT 0${i + 1}` }));
    }
    this.packetsEl.replaceChildren(...this.packetPills);
    this.syncVisuals();

    this.root.hidden = false;
    this.root.focus({ preventScroll: true });
    void this.root.offsetWidth;
    this.root.classList.add('visible');
    this.d.playSound('terminalBoot', 1.4);

    this.after(this.timings.fadeMs, () => {
      if (this.root.hidden || this.closing) return;
      this.root.classList.add('crt-on');
      this.startScopeLoop();
    });
  }

  setFrequency(value: number): void {
    if (!this.state || !this.activeId || this.locked || this.closing) return;
    if (!this.state.setFrequency(value)) return;
    this.savedTuning.set(this.activeId, this.state.snapshot);
    this.d.playSound('uiHover', 0.45);
    this.syncVisuals();
  }

  nudgeFrequency(delta: number): void {
    if (!this.state) return;
    this.setFrequency(this.state.frequency + delta);
  }

  setPhase(value: number): void {
    if (!this.state || !this.activeId || this.locked || this.closing) return;
    if (!this.state.setPhase(value)) return;
    this.savedTuning.set(this.activeId, this.state.snapshot);
    this.d.playSound('uiHover', 0.45);
    this.syncVisuals();
  }

  nudgePhase(delta: number): void {
    if (!this.state) return;
    this.setPhase(this.state.phase + delta);
  }

  triggerFlush(): boolean {
    if (!this.state || !this.activeId || this.locked || this.closing) return false;
    if (!this.state.locked) {
      this.d.playSound('uiHover', 0.3);
      return false;
    }
    this.locked = true;
    this.d.playSound('uiSelect');
    this.stepFlush();
    return true;
  }

  cancel(): void {
    if (!this.isOpen || this.closing || this.locked) return;
    this.fadeOutAndClose(null);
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
    const dir = this.padNavigation.read(frame, true);
    if (dir === 'Left') this.nudgeFrequency(-2);
    else if (dir === 'Right') this.nudgeFrequency(2);
    else if (dir === 'Up') this.nudgePhase(2);
    else if (dir === 'Down') this.nudgePhase(-2);
    if (frame.pressed.has('A')) this.triggerFlush();
    return true;
  }

  dispose(): void {
    this.clearTimers();
    this.stopScopeLoop();
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.root.removeEventListener('keydown', this.onKeyDown);
    this.root.remove();
  }

  private stepFlush(): void {
    if (!this.state || !this.activeId) return;
    if (!this.state.flushNextPacket()) return;
    this.d.playSound('uiSelect', 0.85);
    this.syncVisuals();
    this.d.events.emit('signal:packet', {
      id: this.activeId,
      lockId: this.state.def.id,
      sent: this.state.flushedPackets,
      total: this.state.def.packets,
    });
    if (this.state.complete) {
      this.onComplete();
    } else {
      this.after(this.timings.packetMs, () => this.stepFlush());
    }
  }

  private onComplete(): void {
    if (!this.activeId || !this.state) return;
    this.statusEl.textContent = 'HOLD SEVERED // TRANSMITTED';
    this.root.classList.add('solved');
    this.d.playSound('terminalSolved', 1.5);
    const payload = { id: this.activeId, lockId: this.state.def.id };
    this.after(this.timings.solveHoldMs, () => this.fadeOutAndClose(payload));
  }

  private fadeOutAndClose(completed: { id: string; lockId: string } | null): void {
    if (this.closing) return;
    this.closing = true;
    this.locked = true;
    this.stopScopeLoop();
    this.root.classList.remove('crt-on');
    this.after(this.timings.fadeMs, () => {
      this.d.close();
      this.root.classList.remove('visible');
      if (completed) this.d.events.emit('signal:completed', completed);
      this.after(this.timings.fadeMs, () => this.hideImmediate());
    });
  }

  private hideImmediate(): void {
    this.clearTimers();
    this.stopScopeLoop();
    this.root.hidden = true;
    this.root.classList.remove('visible', 'crt-on', 'solved', 'carrier-locked');
    this.activeId = null;
    this.state = null;
    this.locked = false;
    this.closing = false;
  }

  private syncVisuals(): void {
    if (!this.state) return;
    const locked = this.state.locked;
    this.freqInput.value = String(this.state.frequency);
    this.phaseInput.value = String(this.state.phase);
    this.freqInput.disabled = this.locked;
    this.phaseInput.disabled = this.locked;
    this.freqValEl.textContent = `${String(this.state.frequency).padStart(2, '0')} kHz`;
    this.phaseValEl.textContent = `${String(Math.round((this.state.phase / 100) * 360)).padStart(3, '0')} deg`;
    this.alignEl.textContent = locked
      ? `CARRIER LOCK ENGAGED (${this.state.alignment}%)`
      : `CARRIER MATCH: ${this.state.alignment}%`;
    this.root.classList.toggle('carrier-locked', locked);
    this.flushBtn.disabled = this.locked || !locked;
    if (!this.locked) {
      this.statusEl.textContent = locked ? 'CARRIER LOCKED' : 'HOLD ACTIVE // 1.9S';
    } else if (!this.state.complete) {
      this.statusEl.textContent = 'FLUSHING QUEUE...';
    }
    for (let i = 0; i < this.packetPills.length; i++) {
      this.packetPills[i]!.classList.toggle('sent', i < this.state.flushedPackets);
    }
    this.countEl.textContent = `PACKETS SENT: ${this.state.flushedPackets} / ${this.state.def.packets}`;
    this.drawScope();
  }

  private drawScope(): void {
    if (!this.state || typeof this.canvas.getContext !== 'function') return;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#03100b';
    ctx.fillRect(0, 0, w, h);

    // Phosphor oscilloscope grid
    ctx.strokeStyle = 'rgba(57, 255, 158, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 38) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const midY = h / 2;
    const amp = h * 0.36;
    const plot = (sample: (u: number) => number, stroke: string, width: number): void => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let px = 0; px <= w; px += 4) {
        const y = midY - sample(px / w) * amp;
        if (px === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    };

    // Amber Tokyo 1.9s hold carrier
    plot((u) => this.state!.sampleTarget(u, this.waveTime), 'rgba(255, 190, 82, 0.72)', 2.4);
    // Player-tuned waveform (turns bright cyan-green when locked)
    plot(
      (u) => this.state!.samplePlayer(u, this.waveTime),
      this.state.locked ? '#5cffe0' : '#39ff9e',
      this.state.locked ? 3.2 : 2.4,
    );
  }

  private startScopeLoop(): void {
    if (typeof requestAnimationFrame !== 'function' || this.rafId !== null) return;
    const tick = (): void => {
      if (!this.isOpen || this.closing) {
        this.rafId = null;
        return;
      }
      this.waveTime += 0.04;
      this.drawScope();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopScopeLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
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
    if (this.locked) return;
    const step = e.shiftKey ? 1 : 2;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.nudgeFrequency(-step);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.nudgeFrequency(step);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      this.nudgePhase(step);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      this.nudgePhase(-step);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      this.triggerFlush();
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
