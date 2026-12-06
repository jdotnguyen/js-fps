import { GamepadNavigation, gamepadUsed, type GamepadFrame } from '../core/gamepad.ts';
import type { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import { CircuitPuzzleState, getCircuitPuzzle, type TileKind } from '../game/circuitPuzzle.ts';
import { h } from './dom.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** World `wall_terminal` requests opening the CRT terminal puzzle overlay. */
    'terminal:open': { id: string; puzzleId: string; variantIndex?: number };
    /** Terminal puzzle solved: emitted after the overlay fades back into gameplay. */
    'terminal:solved': { id: string; puzzleId: string };
  }
}

export interface TerminalPuzzleTimings {
  /** Fade-to-black veil duration in ms before revealing the CRT bezel. */
  fadeMs: number;
  /** Hold duration in ms on the `CIRCUIT ONLINE` banner before fading out. */
  solveHoldMs: number;
}

export const DEFAULT_TERMINAL_TIMINGS: TerminalPuzzleTimings = {
  fadeMs: 240,
  solveHoldMs: 700,
};

export interface TerminalPuzzleDeps {
  parent: HTMLElement;
  events: EventBus;
  /** Play a menu/terminal UI sound (`uiHover`, `uiSelect`, `terminalBoot`, `terminalSolved`). */
  playSound: (name: SoundName, gain?: number) => void;
  /** Resume gameplay and re-lock pointer after the overlay closes. */
  close: () => void;
  timings?: Partial<TerminalPuzzleTimings>;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildPipeSvg(kind: TileKind): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  if (kind === 'empty') return svg;

  const paths: string[] = [];
  if (kind === 'straight') {
    paths.push('M 50 0 L 50 100');
  } else if (kind === 'elbow') {
    paths.push('M 50 0 L 50 50 L 100 50');
  } else if (kind === 'tee') {
    paths.push('M 50 0 L 50 100', 'M 50 50 L 100 50');
  } else if (kind === 'cross') {
    paths.push('M 50 0 L 50 100', 'M 0 50 L 100 50');
  }

  for (const d of paths) {
    const bg = document.createElementNS(SVG_NS, 'path');
    bg.setAttribute('d', d);
    bg.setAttribute('class', 'term-pipe-outline');
    svg.append(bg);
  }
  for (const d of paths) {
    const fg = document.createElementNS(SVG_NS, 'path');
    fg.setAttribute('d', d);
    fg.setAttribute('class', 'term-pipe-core');
    svg.append(fg);
  }
  const hub = document.createElementNS(SVG_NS, 'circle');
  hub.setAttribute('cx', '50');
  hub.setAttribute('cy', '50');
  hub.setAttribute('r', kind === 'straight' ? '9' : '11');
  hub.setAttribute('class', 'term-pipe-hub');
  svg.append(hub);
  return svg;
}

/** External bus lead pipe SVG connecting the outside [IN] / [OUT] box flush into the corner grid edge. */
function buildExternalPipeSvg(side: 'in' | 'out'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', side === 'in' ? 'term-ext-pipe lit' : 'term-ext-pipe');
  svg.setAttribute('aria-hidden', 'true');

  const outline = document.createElementNS(SVG_NS, 'path');
  outline.setAttribute('d', 'M 0 50 L 100 50');
  outline.setAttribute('class', 'term-pipe-outline');
  svg.append(outline);

  const core = document.createElementNS(SVG_NS, 'path');
  core.setAttribute('d', 'M 0 50 L 100 50');
  core.setAttribute('class', 'term-pipe-core');
  svg.append(core);

  // Two directional flow chevrons pointing left-to-right into/out of the corner tile.
  for (const cx of [28, 64]) {
    const arrow = document.createElementNS(SVG_NS, 'polygon');
    arrow.setAttribute('points', `${cx - 8},42 ${cx + 8},50 ${cx - 8},58`);
    arrow.setAttribute('class', 'term-ext-chevron');
    svg.append(arrow);
  }
  return svg;
}

/**
 * Full-screen retro CRT circuit-routing terminal overlay (terminal-puzzle spec).
 *
 * Lifecycle:
 * - Opens on `game:terminal`: fades viewport to black, plays `terminalBoot`, reveals CRT bezel.
 * - Hovering a new tile plays `uiHover`; left-click rotates CW (+90 deg) and right-click CCW (-90 deg),
 *   playing `uiSelect` and updating live powered glow.
 * - Solving locks input, flashes `CIRCUIT ONLINE // PHASE RELAY ENGAGED`, plays `terminalSolved`,
 *   fades back to gameplay, and emits `terminal:solved`.
 * - Pressing `Escape` (or clicking `[ESC] DISCONNECT`) fades back without emitting `terminal:solved`.
 */
export class TerminalPuzzleScreen {
  private readonly d: TerminalPuzzleDeps;
  private readonly timings: TerminalPuzzleTimings;
  private readonly root: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly nodesEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly inBadge: HTMLElement;
  private readonly outBadge: HTMLElement;
  private readonly inPipe: SVGSVGElement;
  private readonly outPipe: SVGSVGElement;
  private readonly bannerBox: HTMLElement;
  private readonly unsubs: Array<() => void> = [];

  private activeId: string | null = null;
  private activePuzzleId: string | null = null;
  private state: CircuitPuzzleState | null = null;
  /** Remember the chosen variant per terminal id across Escape/re-open; cleared on level:reset. */
  private readonly assignedVariant = new Map<string, string>();
  private tileBtns: HTMLButtonElement[] = [];
  private tileAngles: number[] = [];
  private lastHovered = -1;
  private locked = false;
  private closing = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly padNavigation = new GamepadNavigation();

  constructor(deps: TerminalPuzzleDeps) {
    this.d = deps;
    this.timings = { ...DEFAULT_TERMINAL_TIMINGS, ...deps.timings };

    this.titleEl = h('h2', { id: 'term-title', class: 'term-title', text: 'CIRCUIT ROUTING' });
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
      h('div', {}, h('div', { class: 'term-sys', text: 'TAG INDUSTRIES // THALASSA BUS ROUTER v2.4' }), this.titleEl, this.subtitleEl),
      h('div', { class: 'term-header-right' }, this.statusEl, exitBtn),
    );

    this.inBadge = h('div', { class: 'term-port-badge in' }, h('span', { text: 'POWER IN' }), h('span', { class: 'term-port-sub', text: 'BUS FEED' }));
    this.outBadge = h('div', { class: 'term-port-badge out' }, h('span', { text: 'RELAY OUT' }), h('span', { class: 'term-port-sub', text: 'TARGET' }));
    this.inPipe = buildExternalPipeSvg('in');
    this.outPipe = buildExternalPipeSvg('out');
    this.gridEl = h('div', { class: 'term-grid', role: 'grid', 'aria-label': 'Circuit routing grid' });
    this.bannerBox = h('div', { class: 'term-banner-box', text: 'CIRCUIT ONLINE // PHASE RELAY ENGAGED' });

    const inFeeder = h('div', { class: 'term-feeder' }, this.inBadge, this.inPipe as unknown as HTMLElement);
    const outFeeder = h('div', { class: 'term-feeder' }, this.outPipe as unknown as HTMLElement, this.outBadge);
    const boardWrap = h(
      'div',
      { class: 'term-board-wrap' },
      h('div', { class: 'term-rail term-rail-in' }, inFeeder),
      this.gridEl,
      h('div', { class: 'term-rail term-rail-out' }, outFeeder),
    );

    const stage = h(
      'div',
      { class: 'term-stage' },
      boardWrap,
      h('div', { class: 'term-banner', 'aria-live': 'polite' }, this.bannerBox),
    );

    this.nodesEl = h('span', { class: 'term-nodes', text: 'ROUTE LOCK: 0 / 0 SEGMENTS' });
    const footer = h(
      'footer',
      { class: 'term-footer' },
      h('span', { text: 'LEFT CLICK / A: CW  |  RIGHT CLICK / X: CCW  |  D-PAD: SELECT  |  ESC / B: DISCONNECT' }),
      this.nodesEl,
    );

    const crt = h('div', { class: 'term-crt' }, header, stage, footer);
    this.root = h(
      'div',
      {
        class: 'term-screen',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'term-title',
        hidden: true,
        tabindex: -1,
      },
      crt,
    );

    this.root.addEventListener('keydown', this.onKeyDown);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    deps.parent.append(this.root);

    this.unsubs.push(
      deps.events.on('game:terminal', ({ id, puzzleId }) => this.open(id, puzzleId)),
      deps.events.on('level:reset' as never, () => this.assignedVariant.clear()),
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
    let index = this.tileBtns.indexOf(document.activeElement as HTMLButtonElement);
    const hasCommand = direction || frame.pressed.has('A') || frame.pressed.has('X');
    if (index < 0 && hasCommand) {
      index = this.tileBtns.findIndex((button) => !button.disabled);
    } else if (direction && index >= 0) {
      const { cols, rows } = this.state.def;
      const dx = direction === 'Left' ? -1 : direction === 'Right' ? 1 : 0;
      const dy = direction === 'Up' ? -1 : direction === 'Down' ? 1 : 0;
      let x = index % cols + dx;
      let y = Math.floor(index / cols) + dy;
      while (x >= 0 && x < cols && y >= 0 && y < rows) {
        const next = y * cols + x;
        if (!this.tileBtns[next]?.disabled) {
          index = next;
          break;
        }
        x += dx;
        y += dy;
      }
    }
    if (index < 0 || !hasCommand) return true;
    this.tileBtns[index]?.focus({ preventScroll: true });
    if (frame.pressed.has('A')) this.rotateTile(index, 1);
    else if (frame.pressed.has('X')) this.rotateTile(index, -1);
    return true;
  }

  get currentPuzzle(): CircuitPuzzleState | null {
    return this.state;
  }

  open(id: string, puzzleId: string, variantIndex?: number): void {
    this.clearTimers();
    const cached = variantIndex === undefined ? this.assignedVariant.get(id) : undefined;
    const def = cached ? getCircuitPuzzle(cached) : getCircuitPuzzle(puzzleId, variantIndex);
    this.assignedVariant.set(id, def.id);
    this.activeId = id;
    this.activePuzzleId = def.id;
    this.state = new CircuitPuzzleState(def);
    this.locked = false;
    this.closing = false;
    this.lastHovered = -1;

    this.titleEl.textContent = def.title;
    this.subtitleEl.textContent = def.subtitle;
    this.statusEl.textContent = 'LOCKOUT ACTIVE';
    this.root.classList.remove('solved', 'crt-on', 'visible');
    this.buildGrid();
    this.syncVisuals();

    this.root.hidden = false;
    this.root.focus({ preventScroll: true });
    // Trigger CSS fade-to-black veil immediately, then reveal the CRT bezel and play boot SFX.
    void this.root.offsetWidth;
    this.root.classList.add('visible');
    this.d.playSound('terminalBoot', 1.4);

    this.after(this.timings.fadeMs, () => {
      if (this.root.hidden || this.closing) return;
      this.root.classList.add('crt-on');
    });
  }

  /** Rotate a tile programmatically or from pointer input (1 = CW, -1 = CCW). */
  rotateTile(index: number, delta: 1 | -1 = 1): void {
    if (!this.state || this.locked || this.closing) return;
    if (!this.state.rotate(index, delta)) return;
    this.tileAngles[index] = (this.tileAngles[index] ?? 0) + delta * 90;
    this.d.playSound('uiSelect');
    this.syncVisuals();
    if (this.state.solved) {
      this.onSolved();
    }
  }

  /** Hover a tile programmatically or from pointer input; plays `uiHover` once per cell change. */
  hoverTile(index: number): void {
    if (!this.state || this.locked || this.closing) return;
    if (index === this.lastHovered) return;
    const tile = this.state.def.tiles[index];
    if (!tile || tile.kind === 'empty') return;
    this.lastHovered = index;
    this.d.playSound('uiHover');
  }

  /** Cancel and fade back to gameplay without emitting `terminal:solved`. */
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

  private onSolved(): void {
    if (!this.activeId || !this.activePuzzleId) return;
    this.locked = true;
    this.statusEl.textContent = 'CIRCUIT ONLINE';
    this.root.classList.add('solved');
    this.d.playSound('terminalSolved', 1.5);
    const solvedPayload = { id: this.activeId, puzzleId: this.activePuzzleId };
    this.after(this.timings.solveHoldMs, () => {
      this.fadeOutAndClose(solvedPayload);
    });
  }

  private fadeOutAndClose(solved: { id: string; puzzleId: string } | null): void {
    if (this.closing) return;
    this.closing = true;
    this.locked = true;
    // Drop CRT bezel to pure black first, then fade the black veil out as gameplay resumes.
    this.root.classList.remove('crt-on');
    this.after(this.timings.fadeMs, () => {
      this.d.close();
      this.root.classList.remove('visible');
      if (solved) {
        this.d.events.emit('terminal:solved', solved);
      }
      this.after(this.timings.fadeMs, () => {
        this.hideImmediate();
      });
    });
  }

  private hideImmediate(): void {
    this.clearTimers();
    this.root.hidden = true;
    this.root.classList.remove('visible', 'crt-on', 'solved');
    this.activeId = null;
    this.activePuzzleId = null;
    this.state = null;
    this.locked = false;
    this.closing = false;
    this.lastHovered = -1;
  }

  private buildGrid(): void {
    if (!this.state) return;
    const { rows, cols, tiles, input, output } = this.state.def;
    const inIdx = input.row * cols + input.col;
    const outIdx = output.row * cols + output.col;
    this.gridEl.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    this.gridEl.style.gridTemplateRows = `repeat(${rows}, auto)`;
    this.tileBtns = [];
    this.tileAngles = [];
    const nodes: HTMLElement[] = [];

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i]!;
      const r = Math.floor(i / cols);
      const c = i % cols;
      const cls = ['term-tile'];
      if (tile.kind === 'empty') cls.push('empty');
      if (i === inIdx) cls.push('endpoint-in');
      if (i === outIdx) cls.push('endpoint-out');
      const btn = h('button', {
        type: 'button',
        class: cls.join(' '),
        'data-index': String(i),
        'data-row': String(r),
        'data-col': String(c),
        'aria-label': `Tile ${r + 1},${c + 1} (${tile.kind})`,
      });
      if (tile.kind === 'empty') btn.disabled = true;
      btn.append(buildPipeSvg(tile.kind));
      if (i === inIdx) btn.append(h('span', { class: 'term-tile-tag in', text: 'IN' }));
      if (i === outIdx) btn.append(h('span', { class: 'term-tile-tag out', text: 'OUT' }));
      btn.addEventListener('pointerenter', () => this.hoverTile(i));
      btn.addEventListener('focus', () => this.hoverTile(i));
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.rotateTile(i, 1);
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.rotateTile(i, -1);
      });
      this.tileBtns.push(btn);
      this.tileAngles.push(this.state.rotAt(i) * 90);
      nodes.push(btn);
    }
    this.gridEl.replaceChildren(...nodes);
  }

  private syncVisuals(): void {
    if (!this.state) return;
    const ev = this.state.evaluation;
    for (let i = 0; i < this.tileBtns.length; i++) {
      const btn = this.tileBtns[i]!;
      const svg = btn.firstElementChild as SVGSVGElement | null;
      if (svg) svg.style.transform = `rotate(${this.tileAngles[i] ?? 0}deg)`;
      btn.classList.toggle('energized', ev.energized[i] === true);
    }
    this.inBadge.classList.toggle('lit', ev.inputConnected);
    this.inPipe.classList.toggle('lit', true);
    this.outBadge.classList.toggle('lit', ev.solved);
    this.outPipe.classList.toggle('lit', ev.solved);
    if (ev.solved) {
      this.nodesEl.textContent = `BUS CLOSED // ${ev.energizedCount} NODES LOCKED`;
    } else if (ev.outputReached && ev.hasLeak) {
      this.statusEl.textContent = 'OPEN BRANCH';
      this.nodesEl.textContent = 'OPEN BRANCH — SEAL UNUSED PORTS';
    } else {
      if (!this.locked) this.statusEl.textContent = 'LOCKOUT ACTIVE';
      this.nodesEl.textContent = `LIVE NODES: ${ev.energizedCount}`;
    }
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!this.locked) {
        this.d.playSound('uiSelect');
        this.cancel();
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
