import type { EventBus } from '../core/events.ts';
import {
  ChemPuzzleState,
  getChemPuzzle,
  type ChemPuzzleDef,
  type VialIndex,
} from '../game/chemPuzzle.ts';
import { h } from './dom.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** World synthesizer requests opening the fullscreen 3-vial puzzle overlay. */
    'chemPuzzle:open': { id: string; puzzleId: string; variantIndex?: number };
    /** Active gameplay hands off to the fullscreen chemical synthesizer overlay. */
    'game:chemPuzzle': { id: string; puzzleId: string; variantIndex?: number };
    /** Synthesizer puzzle solved: emitted after synthesis completes and overlay fades back to gameplay. */
    'chemPuzzle:solved': { id: string; puzzleId: string; variantId: string; moves: number };
  }
}

export type ChemPuzzleSound = 'hover' | 'pour' | 'equalized' | 'synthesize' | 'complete' | 'reset';

export interface ChemPuzzleTimings {
  /** Fade-to-black veil duration in ms before revealing the synthesizer chassis. */
  fadeMs: number;
  /** Liquid pour transition duration in ms before unlocking transfer buttons. */
  pourMs: number;
  /** Brief beat in ms highlighting equalized 1:1:1 ratio before draining into the mixer. */
  equalizeHoldMs: number;
  /** Duration in ms of draining all three vials into the synthesis chamber. */
  drainMs: number;
  /** Hold duration in ms on the `SYNTHESIS COMPLETE` state before fading back out. */
  completeHoldMs: number;
}

export const DEFAULT_CHEM_TIMINGS: ChemPuzzleTimings = {
  fadeMs: 240,
  pourMs: 360,
  equalizeHoldMs: 420,
  drainMs: 1050,
  completeHoldMs: 900,
};

export interface ChemPuzzleDeps {
  parent: HTMLElement;
  events: EventBus;
  /** Optional sound callback (can bridge to menuAudio or a procedural sandbox synth). */
  playSound?: (kind: ChemPuzzleSound) => void;
  /** Resume gameplay / re-lock pointer after the overlay closes. */
  close: () => void;
  timings?: Partial<ChemPuzzleTimings>;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildDrainManifoldSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 600 44');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'chem-drain-svg');
  svg.setAttribute('aria-hidden', 'true');

  const paths = [
    'M 98 0 L 98 18 L 300 32 L 300 44',
    'M 300 0 L 300 44',
    'M 502 0 L 502 18 L 300 32 L 300 44',
  ];
  for (const d of paths) {
    const outer = document.createElementNS(SVG_NS, 'path');
    outer.setAttribute('d', d);
    outer.setAttribute('class', 'chem-drain-pipe');
    svg.append(outer);
  }
  for (const d of paths) {
    const core = document.createElementNS(SVG_NS, 'path');
    core.setAttribute('d', d);
    core.setAttribute('class', 'chem-drain-core');
    svg.append(core);
  }
  return svg;
}

interface VialView {
  col: HTMLElement;
  readout: HTMLElement;
  glass: HTMLElement;
  liquid: HTMLElement;
  ticks: HTMLElement;
}

/**
 * Full-screen TAG benchtop 3-vial chemical synthesizer overlay.
 *
 * Lifecycle:
 * - Opens on `game:chemPuzzle` (or direct `open()`): fades viewport veil, reveals benchtop rack.
 * - Left vial pours right (`0 -> 1`), middle pours left or right (`1 -> 0`, `1 -> 2`), right pours left (`2 -> 1`).
 * - Stepping back (`Escape`) preserves current liquid levels for the same machine/puzzle so the apparatus feels physical.
 * - Reaching equal volume across all three vials locks input, drains all three columns into the lower mixing chamber,
 *   synthesizes the compound, fades back to gameplay, and emits `chemPuzzle:solved`.
 */
export class ChemPuzzleScreen {
  private readonly d: ChemPuzzleDeps;
  private readonly timings: ChemPuzzleTimings;
  private readonly root: HTMLElement;
  private readonly sysEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly exitBtn: HTMLButtonElement;
  private readonly rackMetaEl: HTMLElement;
  private readonly targetPillEl: HTMLElement;
  private readonly benchEl: HTMLElement;
  private readonly targetLineEl: HTMLElement;
  private readonly targetLineTagEl: HTMLElement;
  private readonly controlsRowEl: HTMLElement;
  private readonly mixerLabelEl: HTMLElement;
  private readonly movesEl: HTMLElement;

  private vialViews: VialView[] = [];
  private bridges: [HTMLElement, HTMLElement] | null = null;
  private pourButtons: Array<{ from: VialIndex; to: VialIndex; el: HTMLButtonElement }> = [];

  private activeId = '';
  private activePuzzleId = '';
  private state: ChemPuzzleState | null = null;
  /** Remembered in-progress states keyed by `<machineId>::<variantId>` so stepping back preserves liquid levels. */
  private savedStates = new Map<string, ChemPuzzleState>();

  private openFlag = false;
  private busy = false;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private unsub: () => void;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.openFlag) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!this.busy) this.cancel();
    } else if (e.code === 'KeyR' && !this.busy) {
      e.preventDefault();
      this.resetVials();
    }
  };

  constructor(deps: ChemPuzzleDeps) {
    this.d = deps;
    this.timings = { ...DEFAULT_CHEM_TIMINGS, ...deps.timings };

    this.sysEl = h('div', { class: 'chem-sys', text: 'TAG LAB INSTRUMENT // BENCHTOP SYNTHESIZER' });
    this.titleEl = h('h2', { class: 'chem-title', text: 'PRECURSOR CALIBRATION' });
    this.subtitleEl = h('p', { class: 'chem-subtitle', text: 'EQUALIZE ALL THREE CHAMBERS' });
    this.statusEl = h('div', { class: 'chem-status', text: 'UNBALANCED' });

    this.resetBtn = h('button', { class: 'chem-btn-top', type: 'button', text: '[R] RESET' }) as HTMLButtonElement;
    this.resetBtn.addEventListener('click', () => {
      if (!this.busy) this.resetVials();
    });

    this.exitBtn = h('button', { class: 'chem-btn-top', type: 'button', text: '[ESC] STEP BACK' }) as HTMLButtonElement;
    this.exitBtn.addEventListener('click', () => {
      if (!this.busy) this.cancel();
    });

    const header = h(
      'header',
      { class: 'chem-header' },
      h('div', {}, this.sysEl, this.titleEl, this.subtitleEl),
      h('div', { class: 'chem-header-right' }, this.statusEl, this.resetBtn, this.exitBtn),
    );

    this.rackMetaEl = h('div', { class: 'chem-rack-meta', text: 'ADJACENT MANIFOLD TRANSFER' });
    this.targetPillEl = h('div', { class: 'chem-target-pill', text: 'TARGET: EQUAL VOLUME' });
    const topbar = h('div', { class: 'chem-rack-topbar' }, this.rackMetaEl, this.targetPillEl);

    this.targetLineTagEl = h('span', { class: 'chem-target-line-tag', text: 'TARGET 30 mL' });
    this.targetLineEl = h('div', { class: 'chem-target-line' }, this.targetLineTagEl);
    this.benchEl = h('div', { class: 'chem-bench' });
    this.controlsRowEl = h('div', { class: 'chem-controls-row' });

    const rackWrap = h('div', { class: 'chem-rack-wrap' }, topbar, this.benchEl, this.controlsRowEl);

    const drainSvg = buildDrainManifoldSvg();
    const mixerFill = h('div', { class: 'chem-mixer-fill' });
    this.mixerLabelEl = h('div', { class: 'chem-mixer-label', text: 'SYNTHESIS CHAMBER // STANDBY' });
    const mixer = h('div', { class: 'chem-mixer' }, mixerFill, this.mixerLabelEl);
    const synthUnit = h('div', { class: 'chem-synth-unit' }, drainSvg, mixer);

    const stage = h('div', { class: 'chem-stage' }, rackWrap, synthUnit);

    this.movesEl = h('span', { class: 'chem-footer-moves', text: 'TRANSFERS: 0' });
    const footer = h(
      'footer',
      { class: 'chem-footer' },
      h('span', { text: 'VALVES POUR UNTIL SOURCE EMPTIES OR NEIGHBOR FILLS' }),
      this.movesEl,
    );

    const chassis = h('div', { class: 'chem-chassis' }, header, stage, footer);

    this.root = h(
      'section',
      {
        class: 'chem-screen',
        hidden: '',
        tabindex: '-1',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Chemical synthesizer calibration',
      },
      chassis,
    );
    this.root.addEventListener('keydown', this.onKeyDown);
    deps.parent.append(this.root);

    this.unsub = deps.events.on('game:chemPuzzle', ({ id, puzzleId, variantIndex }) => {
      this.open(id, puzzleId, variantIndex);
    });
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  /** Clear any saved partial state for a machine (e.g. on level reset or sandbox variant switch). */
  clearSaved(id?: string): void {
    if (!id) {
      this.savedStates.clear();
      return;
    }
    const prefix = `${id}::`;
    for (const k of [...this.savedStates.keys()]) {
      if (k.startsWith(prefix)) this.savedStates.delete(k);
    }
  }

  open(id: string, puzzleId: string, variantIndex?: number): void {
    this.clearTimers();
    const def = getChemPuzzle(puzzleId, variantIndex);
    const saveKey = `${id}::${def.id}`;
    let st = this.savedStates.get(saveKey);
    if (!st || st.isSolved()) {
      st = new ChemPuzzleState(def);
      this.savedStates.set(saveKey, st);
    }

    this.activeId = id;
    this.activePuzzleId = puzzleId;
    this.state = st;
    this.openFlag = true;
    this.busy = false;

    this.sysEl.textContent = `TAG LAB INSTRUMENT // ${def.variantLabel}`;
    this.titleEl.textContent = def.title;
    this.subtitleEl.textContent = def.subtitle;
    const targetText = st.formatVolume(st.target);
    this.targetPillEl.textContent = `EQUALIZE ALL CHAMBERS // TARGET: ${targetText}`;
    this.targetLineTagEl.textContent = `TARGET ${targetText}`;
    this.mixerLabelEl.textContent = 'SYNTHESIS CHAMBER // STANDBY';

    this.root.classList.remove('synthesizing', 'solved', 'panel-on', 'visible');
    this.buildBench(def, st);
    this.syncUi();

    this.root.hidden = false;
    void this.root.offsetWidth;
    this.root.classList.add('visible');
    this.root.focus();

    this.after(this.timings.fadeMs, () => {
      if (!this.openFlag) return;
      this.root.classList.add('panel-on');
    });
  }

  /** Build the 3 proportionally scaled glass vials, overhead bridges, and adjacent pour buttons. */
  private buildBench(def: ChemPuzzleDef, st: ChemPuzzleState): void {
    const maxCap = Math.max(...def.capacities);
    const maxGlassPx = 216;
    const pxPerTick = maxGlassPx / maxCap;

    this.vialViews = [];
    this.pourButtons = [];

    const makeBridge = (): HTMLElement =>
      h('div', { class: 'chem-bridge' }, h('div', { class: 'chem-pipe-bar' }, h('div', { class: 'chem-pipe-flow' })));

    const bridge01 = makeBridge();
    const bridge12 = makeBridge();
    this.bridges = [bridge01, bridge12];

    const benchNodes: HTMLElement[] = [this.targetLineEl];
    const controlNodes: HTMLElement[] = [];

    for (let i = 0; i < 3; i++) {
      const idx = i as VialIndex;
      const cap = def.capacities[idx];
      const glassHeightPx = Math.round(cap * pxPerTick);

      const nameEl = h('div', { class: 'chem-vial-name', text: def.vialLabels[idx] });
      const readoutEl = h('div', { class: 'chem-vial-readout', text: '' });
      const headEl = h('div', { class: 'chem-vial-head' }, nameEl, readoutEl);

      const liquidEl = h('div', { class: 'chem-liquid' });
      const ticksEl = h('div', { class: 'chem-ticks' });
      for (let t = 1; t <= cap; t++) {
        const pct = (t / cap) * 100;
        const isMajor = t === cap || t === st.target || t % 2 === 0;
        const tick = h('div', { class: isMajor ? 'chem-tick major' : 'chem-tick' });
        tick.style.bottom = `${pct}%`;
        ticksEl.append(tick);
        if (t === cap || t === st.target) {
          const lbl = h('span', { class: 'chem-tick-label', text: `${t * def.stepUnit}` });
          lbl.style.bottom = `${pct}%`;
          ticksEl.append(lbl);
        }
      }

      const glassEl = h('div', { class: 'chem-glass' }, liquidEl, ticksEl);
      glassEl.style.height = `${glassHeightPx}px`;

      const colEl = h('div', { class: 'chem-vial-col' }, headEl, glassEl);
      this.vialViews.push({
        col: colEl,
        readout: readoutEl,
        glass: glassEl,
        liquid: liquidEl,
        ticks: ticksEl,
      });

      benchNodes.push(colEl);
      if (i === 0) benchNodes.push(bridge01);
      if (i === 1) benchNodes.push(bridge12);

      // Adjacent valve buttons: left vial -> right only; middle -> left & right; right vial -> left only
      const btnGroup = h('div', { class: 'chem-btn-group' });
      const targets: Array<{ to: VialIndex; label: string }> =
        idx === 0
          ? [{ to: 1, label: 'POUR →' }]
          : idx === 1
            ? [
                { to: 0, label: '← POUR' },
                { to: 2, label: 'POUR →' },
              ]
            : [{ to: 1, label: '← POUR' }];

      for (const { to, label } of targets) {
        const btn = h('button', {
          class: 'chem-pour-btn',
          type: 'button',
          text: label,
          'data-from': String(idx),
          'data-to': String(to),
        }) as HTMLButtonElement;
        btn.addEventListener('pointerenter', () => {
          if (!btn.disabled && !this.busy) this.d.playSound?.('hover');
        });
        btn.addEventListener('click', () => this.handlePour(idx, to));
        btnGroup.append(btn);
        this.pourButtons.push({ from: idx, to, el: btn });
      }
      controlNodes.push(btnGroup);
      if (i === 0 || i === 1) controlNodes.push(h('div', {}));
    }

    // Align the global target calibration line with `target` ticks from the shared bottom baseline.
    // Glass bottom border is 4px, so place line cleanly at `target * pxPerTick + 4`.
    this.targetLineEl.style.bottom = `${Math.round(st.target * pxPerTick) + 4}px`;

    this.benchEl.replaceChildren(...benchNodes);
    this.controlsRowEl.replaceChildren(...controlNodes);
  }

  private handlePour(from: VialIndex, to: VialIndex): void {
    if (!this.openFlag || this.busy || !this.state) return;
    if (!this.state.canPour(from, to)) return;

    const result = this.state.pour(from, to);
    if (result.moved <= 0) return;

    this.busy = true;
    this.d.playSound?.('pour');

    // Light the connecting transfer bridge and highlight source/dest glass
    const bridgeIdx = (from === 0 || to === 0) ? 0 : 1;
    const bridge = this.bridges?.[bridgeIdx];
    const dirClass = to > from ? 'flow-right' : 'flow-left';
    bridge?.classList.add(dirClass);
    this.vialViews[from]?.col.classList.add('pouring-out');
    this.vialViews[to]?.col.classList.add('pouring-in');

    this.syncUi();

    this.after(this.timings.pourMs, () => {
      bridge?.classList.remove(dirClass);
      this.vialViews[from]?.col.classList.remove('pouring-out');
      this.vialViews[to]?.col.classList.remove('pouring-in');
      if (!this.openFlag || !this.state) return;

      if (result.solved) {
        this.startSynthesis();
      } else {
        this.busy = false;
        this.syncUi();
      }
    });
  }

  private resetVials(): void {
    if (!this.state || this.busy) return;
    this.state.reset();
    this.d.playSound?.('reset');
    this.syncUi();
  }

  private startSynthesis(): void {
    const st = this.state;
    if (!st) return;

    this.busy = true;
    this.statusEl.textContent = 'EQUALIZED // 1:1:1 LOCK';
    this.mixerLabelEl.textContent = 'MANIFOLD VALVES OPENING...';
    this.d.playSound?.('equalized');
    this.syncUi();

    // Drain all 3 vials simultaneously into the lower mixing chamber
    this.after(this.timings.equalizeHoldMs, () => {
      if (!this.openFlag) return;
      this.root.classList.add('synthesizing');
      this.statusEl.textContent = 'SYNTHESIZING COMPOUND...';
      this.mixerLabelEl.textContent = 'MIXING EQUALIZED VOLUMES...';
      this.d.playSound?.('synthesize');

      for (const view of this.vialViews) {
        view.liquid.style.height = '0%';
        view.readout.textContent = `0 / ${st.formatVolume(st.def.capacities[this.vialViews.indexOf(view) as VialIndex])}`;
      }

      this.after(this.timings.drainMs, () => {
        if (!this.openFlag) return;
        this.root.classList.remove('synthesizing');
        this.root.classList.add('solved');
        this.statusEl.textContent = 'SYNTHESIS COMPLETE';
        this.mixerLabelEl.textContent = `READY // ${st.def.compoundName}`;
        this.d.playSound?.('complete');

        this.after(this.timings.completeHoldMs, () => {
          this.finishClose(true);
        });
      });
    });
  }

  private syncUi(): void {
    const st = this.state;
    if (!st) return;
    const levels = st.getLevels();
    const caps = st.def.capacities;
    const synthesizing = this.root.classList.contains('synthesizing') || this.root.classList.contains('solved');

    for (let i = 0; i < 3; i++) {
      const idx = i as VialIndex;
      const view = this.vialViews[idx];
      if (!view) continue;
      const lvl = levels[idx];
      const cap = caps[idx];
      if (!synthesizing) {
        view.liquid.style.height = `${(lvl / cap) * 100}%`;
        view.readout.textContent = `${lvl * st.def.stepUnit} / ${cap * st.def.stepUnit} ${st.def.unit}`;
      }
      view.col.classList.toggle('at-target', lvl === st.target);
    }

    if (!synthesizing && !st.isSolved()) {
      const matched = levels.filter((v) => v === st.target).length;
      this.statusEl.textContent = matched > 0 ? `CALIBRATING (${matched}/3 AT TARGET)` : 'UNBALANCED';
    }

    this.movesEl.textContent = `TRANSFERS: ${st.getMoves()}`;
    this.resetBtn.disabled = this.busy || st.getMoves() === 0;
    this.exitBtn.disabled = this.busy;

    for (const b of this.pourButtons) {
      b.el.disabled = this.busy || !st.canPour(b.from, b.to);
    }
  }

  private cancel(): void {
    if (!this.openFlag || this.busy) return;
    this.finishClose(false);
  }

  private finishClose(solved: boolean): void {
    if (!this.openFlag) return;
    this.openFlag = false;
    this.clearTimers();

    const id = this.activeId;
    const puzzleId = this.activePuzzleId;
    const variantId = this.state?.def.id ?? puzzleId;
    const moves = this.state?.getMoves() ?? 0;

    this.root.classList.remove('panel-on', 'visible');
    this.after(this.timings.fadeMs, () => {
      this.root.hidden = true;
      this.root.classList.remove('synthesizing', 'solved');
      this.busy = false;
      this.d.close();
      if (solved) {
        this.d.events.emit('chemPuzzle:solved', { id, puzzleId, variantId, moves });
      }
    });
  }

  private after(ms: number, fn: () => void): void {
    if (ms <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      const idx = this.timers.indexOf(id);
      if (idx >= 0) this.timers.splice(idx, 1);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private clearTimers(): void {
    for (const id of this.timers) clearTimeout(id);
    this.timers.length = 0;
  }

  dispose(): void {
    this.clearTimers();
    this.unsub();
    this.root.removeEventListener('keydown', this.onKeyDown);
    this.root.remove();
  }
}
